/**
 * Erkennung von Audio-Cues aus zwei aufeinanderfolgenden LiveStates.
 * Rein funktional, kein React, kein Web Audio, deterministisch testbar.
 *
 * Cues:
 * - draft_open:   Draft wechselt von geschlossen auf offen.
 * - player_down:  Ein bereits bekannter Spieler wechselt auf Status 'Down'.
 *                 (Ein Low-HP-Cue ist nicht möglich: Das Protokoll enthält keine Spieler-HP.)
 * - scroll_spawn: Eine neue Entity vom Typ 'scroll' taucht auf.
 */

import type { DraftData, LiveState } from './liveStore';

export type AudioCue = 'draft_open' | 'player_down' | 'scroll_spawn';

/** Mindestabstand zwischen zwei gleichen Cues in ms. */
export const CUE_COOLDOWN_MS: Readonly<Record<AudioCue, number>> = {
  draft_open: 1000,
  player_down: 3000,
  scroll_spawn: 1500,
};

/** Nach einem neuen `hello` bleiben Cues so lange stumm (Snapshot-Burst beim Verbinden). */
export const CONNECT_GRACE_MS = 2000;

export interface CueTracker {
  /** Zuletzt gesehenes `hello` (Objektidentität markiert eine neue Verbindung). */
  hello: LiveState['hello'];
  /** Zeitpunkt in ms, ab dem die aktuelle Verbindung beobachtet wird. */
  connectedAt: number | null;
  lastPlayed: Partial<Record<AudioCue, number>>;
}

export const INITIAL_CUE_TRACKER: CueTracker = {
  hello: null,
  connectedAt: null,
  lastPlayed: {},
};

export interface CueResult {
  cues: AudioCue[];
  tracker: CueTracker;
}

function isDraftOpen(draft: DraftData | null): boolean {
  return draft !== null && draft.open === true;
}

function hasNewScroll(prev: LiveState, next: LiveState): boolean {
  return Object.values(next.entities).some(
    (entity) => entity.kind === 'scroll' && !(entity.id in prev.entities),
  );
}

function hasNewDown(prev: LiveState, next: LiveState): boolean {
  return Object.values(next.players).some((player) => {
    const before = prev.players[player.id];
    return player.status === 'Down' && before !== undefined && before.status !== 'Down';
  });
}

export function detectCues(
  prev: LiveState,
  next: LiveState,
  tracker: CueTracker,
  nowMs: number,
): CueResult {
  if (!next.connected) {
    return { cues: [], tracker: { ...tracker, hello: null, connectedAt: null } };
  }
  if (next.hello !== tracker.hello || tracker.connectedAt === null) {
    return { cues: [], tracker: { ...tracker, hello: next.hello, connectedAt: nowMs } };
  }
  if (nowMs - tracker.connectedAt < CONNECT_GRACE_MS) {
    return { cues: [], tracker };
  }

  const candidates: AudioCue[] = [];
  if (!isDraftOpen(prev.draft) && isDraftOpen(next.draft)) candidates.push('draft_open');
  if (hasNewDown(prev, next)) candidates.push('player_down');
  if (hasNewScroll(prev, next)) candidates.push('scroll_spawn');

  const lastPlayed = { ...tracker.lastPlayed };
  const cues = candidates.filter((cue) => {
    const last = lastPlayed[cue];
    if (last !== undefined && nowMs - last < CUE_COOLDOWN_MS[cue]) return false;
    lastPlayed[cue] = nowMs;
    return true;
  });

  return { cues, tracker: { ...tracker, lastPlayed } };
}