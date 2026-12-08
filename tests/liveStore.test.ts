import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_LIVE_STATE,
  MAX_RECENT_COMBAT,
  applyMessage,
  deriveStatus,
  onConnected,
  onDisconnected,
  parseProtocolMessage,
} from '../src/lib/liveStore';
import type {
  CombatEventMessage,
  DraftStateMessage,
  HelloMessage,
  PlayerState,
  RunLifecycleMessage,
  StateSnapshotMessage,
  TickDeltaMessage,
} from '../src/types/protocol';

const NOW = 1_000;

function hello(seq: number, source: 'game' | 'mock' | 'replay' = 'game'): HelloMessage {
  return {
    v: 1,
    type: 'hello',
    seq,
    t: 0,
    data: {
      protocolVersion: 1,
      pluginVersion: '0.0.0-test',
      gameVersion: 'test',
      source,
      isHost: true,
      map: 'test-map',
      wizard: 'test-wizard',
      capabilities: {},
    },
  };
}

function player(id: string, name: string): PlayerState {
  return { id, name, status: 'Alive', pos: { x: 1, y: 2 } };
}

function snapshot(seq: number, players: PlayerState[]): StateSnapshotMessage {
  return {
    v: 1,
    type: 'state_snapshot',
    seq,
    t: seq,
    data: {
      runActive: true,
      wave: 3,
      partyLevel: 7,
      players,
      entities: [{ id: 'scroll-1', kind: 'scroll', pos: { x: 10, y: 20 } }],
    },
  };
}

function delta(seq: number, data: TickDeltaMessage['data']): TickDeltaMessage {
  return { v: 1, type: 'tick_delta', seq, t: seq, data };
}

function combat(seq: number): CombatEventMessage {
  return {
    v: 1,
    type: 'combat_event',
    seq,
    t: seq,
    data: { kind: 'damage', sourceId: '1', amount: 5, isCrit: false },
  };
}

function lifecycle(seq: number, event: RunLifecycleMessage['data']['event'], wave?: number): RunLifecycleMessage {
  return { v: 1, type: 'run_lifecycle', seq, t: seq, data: wave === undefined ? { event } : { event, wave } };
}

function draft(seq: number, open: boolean): DraftStateMessage {
  return {
    v: 1,
    type: 'draft_state',
    seq,
    t: seq,
    data: { open, storeType: 'Improvement', offers: [], rerollsLeft: 1, playersLeftToChoose: 1, chosenIndex: null },
  };
}

test('parseProtocolMessage lehnt ungültige Umschläge ab', () => {
  assert.equal(parseProtocolMessage(null), null);
  assert.equal(parseProtocolMessage('text'), null);
  assert.equal(parseProtocolMessage({ v: 2, type: 'hello', seq: 0, t: 0, data: {} }), null);
  assert.equal(parseProtocolMessage({ v: 1, type: 'unbekannt', seq: 0, t: 0, data: {} }), null);
  assert.equal(parseProtocolMessage({ v: 1, type: 'hello', seq: '0', t: 0, data: {} }), null);
  assert.equal(parseProtocolMessage({ v: 1, type: 'hello', seq: 0, t: 0, data: null }), null);
});

test('parseProtocolMessage akzeptiert gültige Umschläge', () => {
  const msg = hello(0);
  assert.deepEqual(parseProtocolMessage(JSON.parse(JSON.stringify(msg))), msg);
});

test('hello setzt den Zustand zurück und merkt sich die Quelle', () => {
  const dirty = applyMessage(
    applyMessage(onConnected(), snapshot(0, [player('1', 'A')]), NOW),
    combat(1),
    NOW,
  );
  const next = applyMessage(dirty, hello(0), NOW + 5);
  assert.equal(next.connected, true);
  assert.equal(next.hello?.source, 'game');
  assert.deepEqual(next.players, {});
  assert.deepEqual(next.recentCombat, []);
  assert.equal(next.seqGaps, 0);
  assert.equal(next.receivedAt, NOW + 5);
});

test('state_snapshot ersetzt Spieler und Entities vollständig', () => {
  let s = applyMessage(onConnected(), hello(0), NOW);
  s = applyMessage(s, snapshot(1, [player('1', 'A'), player('2', 'B')]), NOW);
  assert.deepEqual(Object.keys(s.players).sort(), ['1', '2']);
  assert.equal(s.entities['scroll-1']?.kind, 'scroll');
  assert.equal(s.wave, 3);
  assert.equal(s.partyLevel, 7);
  assert.equal(s.runActive, true);
  assert.equal(s.experience, null);

  s = applyMessage(s, snapshot(2, [player('2', 'B')]), NOW);
  assert.deepEqual(Object.keys(s.players), ['2']);
});

test('tick_delta ändert nur die gemeldeten Felder', () => {
  let s = applyMessage(onConnected(), hello(0), NOW);
  s = applyMessage(s, snapshot(1, [player('1', 'A')]), NOW);
  s = applyMessage(
    s,
    delta(2, { players: [{ id: '1', status: 'Down' }], wave: 4, entitiesUpserted: [{ id: 'potion-1', kind: 'potion', pos: { x: 5, y: 5 } }] }),
    NOW,
  );
  assert.equal(s.players['1']?.status, 'Down');
  assert.equal(s.players['1']?.name, 'A');
  assert.deepEqual(s.players['1']?.pos, { x: 1, y: 2 });
  assert.equal(s.wave, 4);
  assert.equal(s.partyLevel, 7);
  assert.ok(s.entities['scroll-1']);
  assert.ok(s.entities['potion-1']);
});

test('tick_delta entfernt Spieler und Entities', () => {
  let s = applyMessage(onConnected(), hello(0), NOW);
  s = applyMessage(s, snapshot(1, [player('1', 'A'), player('2', 'B')]), NOW);
  s = applyMessage(s, delta(2, { playersRemoved: ['1'], entitiesRemoved: ['scroll-1'] }), NOW);
  assert.deepEqual(Object.keys(s.players), ['2']);
  assert.deepEqual(s.entities, {});
});

test('tick_delta legt unbekannte Spieler nur mit Name und Status an', () => {
  let s = applyMessage(onConnected(), hello(0), NOW);
  s = applyMessage(s, delta(1, { players: [{ id: '9', pos: { x: 0, y: 0 } }] }), NOW);
  assert.equal(s.players['9'], undefined);
  s = applyMessage(s, delta(2, { players: [{ id: '9', name: 'Neu', status: 'Alive', pos: { x: 3, y: 4 } }] }), NOW);
  assert.equal(s.players['9']?.name, 'Neu');
  assert.deepEqual(s.players['9']?.pos, { x: 3, y: 4 });
});

test('Lücken in der seq-Folge werden gezählt', () => {
  let s = applyMessage(onConnected(), hello(0), NOW);
  s = applyMessage(s, delta(1, {}), NOW);
  assert.equal(s.seqGaps, 0);
  s = applyMessage(s, delta(3, {}), NOW);
  assert.equal(s.seqGaps, 1);
  assert.equal(s.lastSeq, 3);
});

test('recentCombat bleibt auf MAX_RECENT_COMBAT begrenzt und behält die jüngsten Ereignisse', () => {
  let s = applyMessage(onConnected(), hello(0), NOW);
  const extra = 50;
  const firstSeq = 1;
  for (let i = 0; i < MAX_RECENT_COMBAT + extra; i++) {
    s = applyMessage(s, combat(firstSeq + i), NOW);
  }
  assert.equal(s.recentCombat.length, MAX_RECENT_COMBAT);
  assert.equal(s.recentCombat[0]?.seq, firstSeq + extra);
  assert.equal(s.recentCombat[MAX_RECENT_COMBAT - 1]?.seq, firstSeq + MAX_RECENT_COMBAT + extra - 1);
  assert.equal(s.seqGaps, 0);
});

test('run_lifecycle: run_start leert Draft und Kampfereignisse, run_end schließt den Draft und behält sie', () => {
  let s = applyMessage(onConnected(), hello(0), NOW);
  s = applyMessage(s, combat(1), NOW);
  s = applyMessage(s, draft(2, true), NOW);
  assert.equal(s.draft?.open, true);

  s = applyMessage(s, lifecycle(3, 'run_end'), NOW);
  assert.equal(s.runActive, false);
  assert.equal(s.recentCombat.length, 1);
  assert.equal(s.lastLifecycle?.data.event, 'run_end');
  // Ein offener Store wird bei Run-Ende geschlossen, die Angebotsdaten bleiben erhalten.
  assert.equal(s.draft?.open, false);

  s = applyMessage(s, lifecycle(4, 'run_start'), NOW);
  assert.equal(s.runActive, true);
  assert.equal(s.draft, null);
  assert.deepEqual(s.recentCombat, []);
});

test('run_lifecycle: wave_start setzt die Welle', () => {
  let s = applyMessage(onConnected(), hello(0), NOW);
  s = applyMessage(s, lifecycle(1, 'wave_start', 6), NOW);
  assert.equal(s.wave, 6);
  s = applyMessage(s, lifecycle(2, 'boss_spawn'), NOW);
  assert.equal(s.wave, 6);
  assert.equal(s.lastLifecycle?.data.event, 'boss_spawn');
});

test('applyMessage verändert den Eingabezustand nicht', () => {
  const before = applyMessage(applyMessage(onConnected(), hello(0), NOW), snapshot(1, [player('1', 'A')]), NOW);
  const playersRef = before.players;
  const playerRef = before.players['1'];
  const copy = JSON.parse(JSON.stringify(before));
  applyMessage(before, delta(2, { players: [{ id: '1', status: 'Down' }], playersRemoved: [] }), NOW);
  applyMessage(before, combat(2), NOW);
  assert.equal(before.players, playersRef);
  assert.equal(before.players['1'], playerRef);
  assert.deepEqual(JSON.parse(JSON.stringify(before)), copy);
});

test('onDisconnected verwirft veraltete Daten', () => {
  const s = applyMessage(applyMessage(onConnected(), hello(0), NOW), snapshot(1, [player('1', 'A')]), NOW);
  assert.equal(s.connected, true);
  assert.equal(onDisconnected(), INITIAL_LIVE_STATE);
  assert.equal(onDisconnected().connected, false);
});

test('deriveStatus trennt LIVE, REPLAY, MANUAL und WAITING FOR GAME', () => {
  assert.equal(deriveStatus(INITIAL_LIVE_STATE, false), 'WAITING FOR GAME');
  assert.equal(deriveStatus(onConnected(), false), 'WAITING FOR GAME');
  assert.equal(deriveStatus(applyMessage(onConnected(), hello(0, 'game'), NOW), false), 'LIVE');
  assert.equal(deriveStatus(applyMessage(onConnected(), hello(0, 'mock'), NOW), false), 'REPLAY');
  assert.equal(deriveStatus(applyMessage(onConnected(), hello(0, 'replay'), NOW), false), 'REPLAY');
  assert.equal(deriveStatus(applyMessage(onConnected(), hello(0, 'game'), NOW), true), 'MANUAL');
  assert.equal(deriveStatus(INITIAL_LIVE_STATE, true), 'MANUAL');
});