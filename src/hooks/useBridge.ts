import { useEffect, useRef, useState } from 'react';
import { subscribeBridgeEvents } from '../platform/bridgeSource';
import type { PluginGameState } from '../types/bridge';
import {
  INITIAL_LIVE_STATE,
  applyMessage,
  deriveStatus,
  onConnected,
  onDisconnected,
  parseProtocolMessage,
} from '../lib/liveStore';
import type { ConnectionStatus, LiveState, RunLifecycleData } from '../lib/liveStore';
import { saveRun, toRunPlayer } from '../lib/debriefStore';
import type { NewLiveRun, DraftChoice } from '../lib/debriefStore';
import {
  EMPTY_RUN_AGGREGATE,
  addCombatEvent,
  beginRun,
  friendlyFireEntries,
  markTime,
  partyDps,
  playerDamage,
  playerDps,
} from '../lib/runTelemetry';
import type { RunAggregate } from '../lib/runTelemetry';

export interface BridgeState {
  /** Plugin ist über WebSocket verbunden */
  connected: boolean;
  /** Letzter vom Plugin gemeldeter Spielstatus (Legacy-Format ohne Protokoll-Umschlag) */
  gameState: PluginGameState | null;
  /** Zeitstempel (ms) des letzten empfangenen Status */
  lastUpdate: number | null;
  /** Zustand aus dem Live-Protokoll v1 (protocol/schema.json) */
  live: LiveState;
  /** Verbindungsstatus für die Anzeige: LIVE / REPLAY / MANUAL / WAITING FOR GAME */
  status: ConnectionStatus;
  /** Laufende Aggregation aller combat_event-Nachrichten des aktuellen Runs. */
  run: RunAggregate;
  /** Wird nach jedem abgeschlossenen Speichern eines Runs erhöht (Signal zum Neuladen der Historie). */
  historyVersion: number;
}

/** Laufzeit-Tracking, das nicht Teil des Protokoll-Zustands ist (nur für die Run-Historie). */
interface RunTracker {
  /** Lokale Wanduhr (Unix-Sekunden) beim run_start; null, wenn kein Start gesehen wurde. */
  startedAt: number | null;
  draftChoices: DraftChoice[];
  /** Aggregation aller combat_event-Nachrichten des laufenden Runs (Sensorzeit). */
  agg: RunAggregate;
}

const EMPTY_TRACKER: RunTracker = { startedAt: null, draftChoices: [], agg: EMPTY_RUN_AGGREGATE };

/**
 * React-Hook, der die WebSocket-Bridge-Events vom Rust-Backend empfängt.
 * Nachrichten im Protokoll v1 (protocol/schema.json) laufen durch den Reducer in
 * `lib/liveStore`. Alle anderen Nachrichten gelten weiterhin als Legacy-`PluginGameState`.
 *
 * Bei `run_lifecycle` mit `event === "run_end"` wird der abgeschlossene Run automatisch
 * in SQLite gespeichert (via `live_run_save`).
 */
export function useBridge(): BridgeState {
  const [connected, setConnected] = useState(false);
  const [gameState, setGameState] = useState<PluginGameState | null>(null);
  const [lastUpdate, setLastUpdate] = useState<number | null>(null);
  const [live, setLive] = useState<LiveState>(INITIAL_LIVE_STATE);
  const [run, setRun] = useState<RunAggregate>(EMPTY_RUN_AGGREGATE);
  const [historyVersion, setHistoryVersion] = useState(0);

  // Der Live-Zustand wird synchron in der Ref fortgeschrieben. So sieht jede Nachricht
  // den Stand der vorherigen, auch wenn React mehrere Events in einem Render bündelt,
  // und Seiteneffekte (Speichern) laufen nicht innerhalb eines State-Updaters.
  const liveRef = useRef<LiveState>(INITIAL_LIVE_STATE);
  const trackerRef = useRef<RunTracker>(EMPTY_TRACKER);

  useEffect(() => {
    let cancelled = false;
    let unlisten: (() => void) | null = null;

    function commit(next: LiveState): void {
      liveRef.current = next;
      setLive(next);
    }

    subscribeBridgeEvents((payload) => {
      if (cancelled) return;

      switch (payload.type) {
        case 'connected':
          setConnected(true);
          trackerRef.current = EMPTY_TRACKER;
          setRun(EMPTY_RUN_AGGREGATE);
          commit(onConnected());
          break;

        case 'disconnected':
          setConnected(false);
          setGameState(null);
          setLastUpdate(null);
          trackerRef.current = EMPTY_TRACKER;
          setRun(EMPTY_RUN_AGGREGATE);
          commit(onDisconnected());
          break;

        case 'state': {
          const now = Date.now();
          const msg = parseProtocolMessage(payload.data);
          if (msg) {
            const prev = liveRef.current;
            const next = applyMessage(prev, msg, now);

            if (msg.type === 'run_lifecycle') {
              if (msg.data.event === 'run_start') {
                trackerRef.current = {
                  startedAt: now / 1000,
                  draftChoices: [],
                  agg: beginRun(msg.t),
                };
              } else if (msg.data.event === 'run_end') {
                const tracker: RunTracker = {
                  ...trackerRef.current,
                  agg: markTime(trackerRef.current.agg, msg.t),
                };
                // persistRunEnd fängt eigene Fehler ab und lehnt nie ab.
                void persistRunEnd(next, msg.data, tracker, now / 1000).then(() => {
                  if (!cancelled) setHistoryVersion((v) => v + 1);
                });
                trackerRef.current = EMPTY_TRACKER;
              }
            } else if (msg.type === 'combat_event') {
              trackerRef.current = {
                ...trackerRef.current,
                agg: addCombatEvent(trackerRef.current.agg, msg.t, msg.data),
              };
            } else if (msg.type === 'draft_state') {
              // Wahl erfassen, sobald der Draft von "offen" auf "gewählt" wechselt.
              const wasOpen = prev.draft === null || prev.draft.chosenIndex === null;
              const choice = pickedChoice(msg.data);
              if (wasOpen && choice) {
                trackerRef.current = {
                  ...trackerRef.current,
                  draftChoices: [...trackerRef.current.draftChoices, choice],
                };
              }
            }

            commit(next);
            setRun(trackerRef.current.agg);
          } else {
            setGameState(payload.data as PluginGameState);
          }
          setLastUpdate(now);
          break;
        }
      }
    }).then((fn) => {
      if (cancelled) {
        fn();
      } else {
        unlisten = fn;
      }
    });

    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, []);

  return {
    connected,
    gameState,
    lastUpdate,
    live,
    status: deriveStatus(live, false),
    run,
    historyVersion,
  };
}

/* ------------------------------------------------------------------ */
/* Interne Helfer                                                      */
/* ------------------------------------------------------------------ */

/** Liest einen Wert aus einem `Maybe<T>`: Unavailable-Marker (Objekt mit `status`) wird zu null. */
function plain<T>(value: T | { status: string } | null | undefined): T | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'object' && 'status' in (value as object)) return null;
  return value as T;
}

/** Baut aus einem `draft_state` mit gewähltem Index den Verlaufseintrag. */
function pickedChoice(draft: NonNullable<LiveState['draft']>): DraftChoice | null {
  if (draft.chosenIndex === null || draft.chosenIndex === undefined) return null;
  const offer = (draft.offers ?? []).find((o) => o.index === draft.chosenIndex);
  if (!offer) return null;
  const storeType = plain(draft.storeType);
  const element = plain(offer.element);
  return {
    storeType: typeof storeType === 'string' ? storeType : null,
    chosenTitle: offer.titleEntry ?? '',
    chosenElement: typeof element === 'string' && element !== 'None' ? element : null,
  };
}

/**
 * Baut aus dem Live-Zustand, dem run_end-Payload und der Run-Aggregation einen NewLiveRun
 * und speichert ihn. Fehler werden nur geloggt; der Run fehlt dann in der Historie,
 * die UI bleibt unberührt.
 *
 * Schaden, DPS und Friendly Fire stammen aus `tracker.agg` (alle combat_event-Nachrichten
 * des Runs, Zeitfenster in Sensorzeit). Ohne Kampfereignisse bleiben sie 0.
 */
async function persistRunEnd(
  state: LiveState,
  lc: RunLifecycleData,
  tracker: RunTracker,
  endedAt: number,
): Promise<void> {
  try {
    const startedAt = tracker.startedAt ?? endedAt;
    const gameVersion =
      typeof state.hello?.gameVersion === 'string' ? state.hello.gameVersion : 'unknown';

    const agg = tracker.agg;
    const players = Object.values(state.players).map((p) =>
      toRunPlayer(p, playerDamage(agg, p.id), playerDps(agg, p.id)),
    );
    const map = plain(lc.map);
    const wizard = plain(lc.wizard);

    const run: NewLiveRun = {
      startedAt,
      endedAt,
      gameVersion,
      map: typeof map === 'string' ? map : null,
      wizard: typeof wizard === 'string' ? wizard : null,
      wavesReached: typeof lc.wave === 'number' ? lc.wave : plain<number>(state.wave),
      endReason: lc.endReason ?? null,
      runState: lc.runState ?? null,
      partyDps: partyDps(agg),
      totalDamage: agg.totalDamage,
      players,
      friendlyFire: friendlyFireEntries(agg),
      draftHistory: tracker.draftChoices,
    };

    const id = await saveRun(run);
    if (id !== null) {
      console.info(`[useBridge] Run #${id} gespeichert (${gameVersion})`);
    }
  } catch (err) {
    console.warn('[useBridge] persistRunEnd fehlgeschlagen:', err);
  }
}