import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  EMPTY_RUN_AGGREGATE,
  UNKNOWN_SPELL,
  addCombatEvent,
  beginRun,
  friendlyFireEntries,
  markTime,
  partyDps,
  playerDamage,
  playerDps,
  runDurationSec,
} from '../src/lib/runTelemetry';
import type { CombatEventData } from '../src/lib/liveStore';

function ev(over: Partial<CombatEventData> = {}): CombatEventData {
  return {
    kind: 'damage',
    sourceId: '1',
    amount: 100,
    isCrit: false,
    isDot: false,
    isBoss: false,
    isFriendlyFire: false,
    ...over,
  };
}

test('runTelemetry: leere Aggregation hat Dauer 0 und DPS 0', () => {
  assert.equal(runDurationSec(EMPTY_RUN_AGGREGATE), 0);
  assert.equal(partyDps(EMPTY_RUN_AGGREGATE), 0);
  assert.equal(playerDps(EMPTY_RUN_AGGREGATE, '1'), 0);
  assert.deepEqual(friendlyFireEntries(EMPTY_RUN_AGGREGATE), []);
});

test('runTelemetry: summiert Gegnerschaden je Quelle und Spell', () => {
  let a = beginRun(10);
  a = addCombatEvent(a, 11, ev({ sourceId: '1', spell: 'Orb', amount: 100 }));
  a = addCombatEvent(a, 12, ev({ sourceId: '2', spell: 'Laser', amount: 50 }));
  a = addCombatEvent(a, 13, ev({ sourceId: '1', spell: 'Orb', amount: 25 }));
  a = addCombatEvent(a, 14, ev({ sourceId: '2', spell: { status: 'unavailable' }, amount: 5 }));
  assert.equal(a.totalDamage, 180);
  assert.equal(playerDamage(a, '1'), 125);
  assert.equal(playerDamage(a, '2'), 55);
  assert.equal(a.damageBySpell['Orb'], 125);
  assert.equal(a.damageBySpell['Laser'], 50);
  assert.equal(a.damageBySpell[UNKNOWN_SPELL], 5);
  assert.equal(a.events, 4);
});

test('runTelemetry: Friendly Fire zählt nicht als Gegnerschaden', () => {
  let a = beginRun(0);
  a = addCombatEvent(a, 1, ev({ kind: 'friendly_fire', sourceId: '1', targetId: '2', element: 'Fire', amount: 30 }));
  a = addCombatEvent(a, 2, ev({ kind: 'damage', isFriendlyFire: true, sourceId: '1', targetId: '2', element: 'Fire', amount: 20 }));
  a = addCombatEvent(a, 3, ev({ kind: 'friendly_fire', sourceId: '2', targetId: '1', amount: 70 }));
  a = addCombatEvent(a, 4, ev({ kind: 'friendly_fire', sourceId: '2', amount: 9 }));
  assert.equal(a.totalDamage, 0);
  assert.equal(a.friendlyFireTotal, 129);
  const entries = friendlyFireEntries(a);
  assert.equal(entries.length, 2);
  assert.deepEqual(entries[0], { sourceId: '2', targetId: '1', amount: 70 });
  assert.deepEqual(entries[1], { sourceId: '1', targetId: '2', amount: 50, spellElement: 'Fire' });
});

test('runTelemetry: DoT- und Boss-Anteil nur bei true, Unavailable wird gezählt', () => {
  let a = beginRun(0);
  a = addCombatEvent(a, 1, ev({ amount: 40, isDot: true, isBoss: false }));
  a = addCombatEvent(a, 2, ev({ amount: 60, isDot: false, isBoss: true }));
  a = addCombatEvent(a, 3, ev({ amount: 10, isDot: { status: 'unavailable' }, isBoss: { status: 'host-only' } }));
  assert.equal(a.totalDamage, 110);
  assert.equal(a.dotDamage, 40);
  assert.equal(a.bossDamage, 60);
  assert.equal(a.dotUnavailable, 1);
  assert.equal(a.bossUnavailable, 1);
});

test('runTelemetry: DPS über das Zeitfenster vom Start bis markTime', () => {
  let a = beginRun(100);
  a = addCombatEvent(a, 105, ev({ sourceId: '1', amount: 300 }));
  a = addCombatEvent(a, 110, ev({ sourceId: '2', amount: 100 }));
  a = markTime(a, 120);
  assert.equal(runDurationSec(a), 20);
  assert.equal(partyDps(a), 20);
  assert.equal(playerDps(a, '1'), 15);
  assert.equal(playerDps(a, '2'), 5);
  // Ältere Zeitstempel verkürzen das Fenster nicht.
  assert.equal(runDurationSec(markTime(a, 90)), 20);
});

test('runTelemetry: ohne beginRun beginnt das Fenster beim ersten Ereignis', () => {
  let a = addCombatEvent(EMPTY_RUN_AGGREGATE, 50, ev({ amount: 10 }));
  a = addCombatEvent(a, 60, ev({ amount: 10 }));
  assert.equal(a.startT, 50);
  assert.equal(runDurationSec(a), 10);
  assert.equal(partyDps(a), 2);
});

test('runTelemetry: ungültige Beträge werden ignoriert, Eingabe bleibt unverändert', () => {
  const start = beginRun(0);
  let a = addCombatEvent(start, 1, ev({ amount: Number.NaN }));
  a = addCombatEvent(a, 2, ev({ amount: -5 }));
  a = addCombatEvent(a, 3, ev({ amount: Number.POSITIVE_INFINITY }));
  assert.equal(a.totalDamage, 0);
  assert.deepEqual(a.damageBySource, {});
  assert.equal(start.events, 0);
  assert.equal(start.totalDamage, 0);
  assert.deepEqual(EMPTY_RUN_AGGREGATE.damageBySource, {});
});

test('runTelemetry: zählt Kills, Tode und Revives', () => {
  let a = beginRun(0);
  a = addCombatEvent(a, 1, ev({ kind: 'kill', amount: 0 }));
  a = addCombatEvent(a, 2, ev({ kind: 'kill', amount: 0 }));
  a = addCombatEvent(a, 3, ev({ kind: 'death', amount: 0 }));
  a = addCombatEvent(a, 4, ev({ kind: 'revive', amount: 0 }));
  a = addCombatEvent(a, 5, ev({ kind: 'heal', amount: 50 }));
  assert.equal(a.kills, 2);
  assert.equal(a.deaths, 1);
  assert.equal(a.revives, 1);
  assert.equal(a.totalDamage, 0);
  assert.equal(a.events, 5);
});