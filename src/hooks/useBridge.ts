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
import type { ConnectionStatus, LiveState } from '../lib/liveStore';
import { saveRun } from '../lib/debriefStore';
import { EMPTY_RUN_AGGREGATE } from '../lib/runTelemetry';
import type { RunAggregate } from '../lib/runTelemetry';
import { EMPTY_TRACKER, buildNewLiveRun, trackMessage } from '../lib/runRecorder';
import type { FinishedRun, RunTracker } from '../lib/runRecorder';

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

/**
 * React-Hook, der die WebSocket-Bridge-Events vom Rust-Backend empfängt.
 * Nachrichten im Protokoll v1 (protocol/schema.json) laufen durch den Reducer in
 * `lib/liveStore`. Alle anderen Nachrichten gelten weiterhin als Legacy-`PluginGameState`.
 *
 * Bei `run_lifecycle` mit `event === "run_end"` wird der abgeschlossene Run automatisch
 * in SQLite gespeichert (via `live_run_save`). Die Erfassung steckt in `lib/runRecorder`.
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
            const step = trackMessage(trackerRef.current, prev, msg, now);
            trackerRef.current = step.tracker;

            if (step.finished) {
              // persistRunEnd fängt eigene Fehler ab und lehnt nie ab.
              void persistRunEnd(next, step.finished).then(() => {
                if (!cancelled) setHistoryVersion((v) => v + 1);
              });
            }

            commit(next);
            setRun(step.tracker.agg);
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

/**
 * Speichert einen abgeschlossenen Run. Fehler werden nur geloggt; der Run fehlt dann in
 * der Historie, die UI bleibt unberührt.
 */
async function persistRunEnd(state: LiveState, finished: FinishedRun): Promise<void> {
  try {
    const run = buildNewLiveRun(state, finished);
    const id = await saveRun(run);
    if (id !== null) {
      console.info(`[useBridge] Run #${id} gespeichert (${run.gameVersion})`);
    }
  } catch (err) {
    console.warn('[useBridge] persistRunEnd fehlgeschlagen:', err);
  }
}