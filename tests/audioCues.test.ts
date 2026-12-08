import { test } from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_LIVE_STATE } from '../src/lib/liveStore';
import type { DraftData, LiveState } from '../src/lib/liveStore';
import {
  CONNECT_GRACE_MS,
  CUE_COOLDOWN_MS,
  INITIAL_CUE_TRACKER,
  detectCues,
} from '../src/lib/audioCues';
import type { CueTracker } from '../src/lib/audioCues';
import type { Entity, PlayerState } from '../src/types/protocol';

// Ein beliebiges, aber stabiles hello-Objekt. Für die Cue-Erkennung zählt nur die Objektidentität.
const HELLO = {} as unknown as NonNullable<LiveState['hello']>;

function state(patch: Partial<LiveState> = {}): LiveState {
  return { ...INITIAL_LIVE_STATE, connected: true, hello: HELLO, ...patch };
}

function draft(open: boolean): DraftData {
  return {
    open,
    storeType: 'Improvement',
    offers: [],
    rerollsLeft: 0,
    playersLeftToChoose: 1,
    chosenIndex: null,
  };
}

function scroll(id: string): Entity {
  return { id, kind: 'scroll', pos: { x: 0, y: 0 } };
}

function player(id: string, status: PlayerState['status']): PlayerState {
  return { id, name: id, status };
}

/** Tracker nach Ablauf der Schonfrist für die Verbindung HELLO. */
function armed(t0 = 0): CueTracker {
  return { ...INITIAL_CUE_TRACKER, hello: HELLO, connectedAt: t0 };
}

const AFTER_GRACE = CONNECT_GRACE_MS + 1;

test('detectCues: erstes hello startet nur die Schonfrist, ohne Cue', () => {
  const prev = state({ connected: false, hello: null });
  const next = state({ draft: draft(true) });
  const res = detectCues(prev, next, INITIAL_CUE_TRACKER, 1000);
  assert.deepEqual(res.cues, []);
  assert.equal(res.tracker.hello, HELLO);
  assert.equal(res.tracker.connectedAt, 1000);
});

test('detectCues: innerhalb der Schonfrist bleibt alles stumm', () => {
  const res = detectCues(state(), state({ draft: draft(true) }), armed(0), CONNECT_GRACE_MS - 1);
  assert.deepEqual(res.cues, []);
});

test('detectCues: Draft geschlossen -> offen ergibt draft_open', () => {
  const res = detectCues(state({ draft: draft(false) }), state({ draft: draft(true) }), armed(), AFTER_GRACE);
  assert.deepEqual(res.cues, ['draft_open']);
});

test('detectCues: Draft bleibt offen ergibt keinen weiteren Cue', () => {
  const res = detectCues(state({ draft: draft(true) }), state({ draft: draft(true) }), armed(), AFTER_GRACE);
  assert.deepEqual(res.cues, []);
});

test('detectCues: neue Scroll-Entity ergibt scroll_spawn, bekannte nicht', () => {
  const prev = state({ entities: { a: scroll('a') } });
  const next = state({ entities: { a: scroll('a'), b: scroll('b') } });
  assert.deepEqual(detectCues(prev, next, armed(), AFTER_GRACE).cues, ['scroll_spawn']);
  assert.deepEqual(detectCues(next, next, armed(), AFTER_GRACE).cues, []);
});

test('detectCues: neue Entity anderer Art ergibt keinen scroll_spawn', () => {
  const next = state({ entities: { p: { id: 'p', kind: 'potion', pos: { x: 1, y: 1 } } } });
  assert.deepEqual(detectCues(state(), next, armed(), AFTER_GRACE).cues, []);
});

test('detectCues: Respawning vor dem Spawn und Wechsel nach Alive ergeben keinen player_down', () => {
  // Laut Runtime-Dump meldet das Plugin bei run_start status: Respawning ohne HP-Werte.
  const prev = state({ players: { p1: player('p1', 'Respawning') } });
  const next = state({ players: { p1: player('p1', 'Alive') } });
  assert.deepEqual(detectCues(prev, next, armed(), AFTER_GRACE).cues, []);
});

test('detectCues: neu erscheinender Spieler mit Respawning ergibt keinen player_down', () => {
  const prev = state({ players: {} });
  const next = state({ players: { p1: player('p1', 'Respawning') } });
  assert.deepEqual(detectCues(prev, next, armed(), AFTER_GRACE).cues, []);
});

test('detectCues: bekannter Spieler wechselt auf Down ergibt player_down', () => {
  const prev = state({ players: { p1: player('p1', 'Alive') } });
  const next = state({ players: { p1: player('p1', 'Down') } });
  assert.deepEqual(detectCues(prev, next, armed(), AFTER_GRACE).cues, ['player_down']);
});

test('detectCues: Spieler, der schon Down auftaucht, löst keinen Cue aus', () => {
  const next = state({ players: { p2: player('p2', 'Down') } });
  assert.deepEqual(detectCues(state(), next, armed(), AFTER_GRACE).cues, []);
});

test('detectCues: Cooldown unterdrückt Wiederholung, danach wieder erlaubt', () => {
  const closed = state({ draft: draft(false) });
  const open = state({ draft: draft(true) });
  const first = detectCues(closed, open, armed(), AFTER_GRACE);
  assert.deepEqual(first.cues, ['draft_open']);
  const tooSoon = detectCues(closed, open, first.tracker, AFTER_GRACE + CUE_COOLDOWN_MS.draft_open - 1);
  assert.deepEqual(tooSoon.cues, []);
  const later = detectCues(closed, open, first.tracker, AFTER_GRACE + CUE_COOLDOWN_MS.draft_open);
  assert.deepEqual(later.cues, ['draft_open']);
});

test('detectCues: Verbindungsabbruch setzt den Tracker zurück', () => {
  const res = detectCues(state(), state({ connected: false }), armed(), AFTER_GRACE);
  assert.deepEqual(res.cues, []);
  assert.equal(res.tracker.hello, null);
  assert.equal(res.tracker.connectedAt, null);
});

test('detectCues: neues hello-Objekt startet die Schonfrist neu', () => {
  const otherHello = {} as unknown as NonNullable<LiveState['hello']>;
  const next = state({ hello: otherHello, draft: draft(true) });
  const res = detectCues(state({ draft: draft(false) }), next, armed(), AFTER_GRACE);
  assert.deepEqual(res.cues, []);
  assert.equal(res.tracker.hello, otherHello);
  assert.equal(res.tracker.connectedAt, AFTER_GRACE);
});