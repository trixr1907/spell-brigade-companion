/**
 * Run-Recorder: reine Logik, die aus Protokollnachrichten die Daten für die Run-Historie
 * sammelt (Startzeit, Draft-Wahlen, Kampf-Aggregation) und am run_end den NewLiveRun baut.
 * Ohne React und ohne Tauri, damit sich der komplette Pfad mit dem TAP-Runner testen lässt.
 */

import type { LiveState, RunLifecycleData } from './liveStore';
import type { parseProtocolMessage } from './liveStore';
import { toRunPlayer } from './debriefStore';
import type { DraftChoice, NewLiveRun } from './debriefStore';
import {
  EMPTY_RUN_AGGREGATE,
  addCombatEvent,
  beginRun,
  friendlyFireEntries,
  markTime,
  partyDps,
  playerDamage,
  playerDps,
} from './runTelemetry';
import type { RunAggregate } from './runTelemetry';

type Message = NonNullable<ReturnType<typeof parseProtocolMessage>>;

/** Laufzeit-Tracking, das nicht Teil des Protokoll-Zustands ist (nur für die Run-Historie). */
export interface RunTracker {
  /** Lokale Wanduhr (Unix-Sekunden) beim run_start; null, wenn kein Start gesehen wurde. */
  startedAt: number | null;
  draftChoices: DraftChoice[];
  /** Aggregation aller combat_event-Nachrichten des laufenden Runs (Sensorzeit). */
  agg: RunAggregate;
}

export const EMPTY_TRACKER: RunTracker = {
  startedAt: null,
  draftChoices: [],
  agg: EMPTY_RUN_AGGREGATE,
};

/** Ein abgeschlossener Run, bereit zum Speichern. */
export interface FinishedRun {
  tracker: RunTracker;
  lifecycle: RunLifecycleData;
  /** Lokale Wanduhr (Unix-Sekunden) beim run_end. */
  endedAt: number;
}

export interface TrackStep {
  tracker: RunTracker;
  /** Gesetzt, wenn diese Nachricht ein run_end war. */
  finished: FinishedRun | null;
}

/**
 * Schreibt den Tracker für eine Nachricht fort.
 * `prev` ist der Live-Zustand VOR dieser Nachricht, `now` die lokale Wanduhr in ms.
 */
export function trackMessage(
  tracker: RunTracker,
  prev: LiveState,
  msg: Message,
  now: number,
): TrackStep {
  if (msg.type === 'run_lifecycle') {
    if (msg.data.event === 'run_start') {
      return {
        tracker: { startedAt: now / 1000, draftChoices: [], agg: beginRun(msg.t) },
        finished: null,
      };
    }
    if (msg.data.event === 'run_end') {
      return {
        tracker: EMPTY_TRACKER,
        finished: {
          tracker: { ...tracker, agg: markTime(tracker.agg, msg.t) },
          lifecycle: msg.data,
          endedAt: now / 1000,
        },
      };
    }
    return { tracker, finished: null };
  }

  if (msg.type === 'combat_event') {
    return {
      tracker: { ...tracker, agg: addCombatEvent(tracker.agg, msg.t, msg.data) },
      finished: null,
    };
  }

  if (msg.type === 'draft_state') {
    // Wahl erfassen, sobald der Draft von "offen" auf "gewählt" wechselt.
    const wasOpen = prev.draft === null || prev.draft.chosenIndex === null;
    const choice = pickedChoice(msg.data);
    if (wasOpen && choice) {
      return {
        tracker: { ...tracker, draftChoices: [...tracker.draftChoices, choice] },
        finished: null,
      };
    }
  }

  return { tracker, finished: null };
}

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
 * Baut aus dem Live-Zustand nach dem run_end und dem abgeschlossenen Run einen NewLiveRun.
 * Schaden, DPS und Friendly Fire stammen aus `tracker.agg`; ohne Kampfereignisse bleiben sie 0.
 */
export function buildNewLiveRun(state: LiveState, finished: FinishedRun): NewLiveRun {
  const { tracker, lifecycle: lc, endedAt } = finished;
  const startedAt = tracker.startedAt ?? endedAt;
  const gameVersion =
    typeof state.hello?.gameVersion === 'string' ? state.hello.gameVersion : 'unknown';

  const agg = tracker.agg;
  const players = Object.values(state.players).map((p) =>
    toRunPlayer(p, playerDamage(agg, p.id), playerDps(agg, p.id)),
  );
  const map = plain(lc.map);
  const wizard = plain(lc.wizard);

  return {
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
}