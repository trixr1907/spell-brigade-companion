import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatDuration,
  runStateLabel,
  runStateColor,
  toRunPlayer,
} from '../src/lib/debriefStore';
import type { PlayerState } from '../src/types/protocol';

test('formatDuration: Null-Sekunden', () => {
  assert.equal(formatDuration(0), '0:00');
});

test('formatDuration: 90 Sekunden → 1:30', () => {
  assert.equal(formatDuration(90), '1:30');
});

test('formatDuration: 599 Sekunden → 9:59', () => {
  assert.equal(formatDuration(599), '9:59');
});

test('formatDuration: 3661 Sekunden → 61:01', () => {
  assert.equal(formatDuration(3661), '61:01');
});

test('formatDuration: NaN → 0:00', () => {
  assert.equal(formatDuration(NaN), '0:00');
});

test('formatDuration: negativ → 0:00', () => {
  assert.equal(formatDuration(-5), '0:00');
});

test('runStateLabel: IsSuccessful → Sieg', () => {
  assert.equal(runStateLabel('IsSuccessful'), 'Sieg');
});

test('runStateLabel: IsFailure → Niederlage', () => {
  assert.equal(runStateLabel('IsFailure'), 'Niederlage');
});

test('runStateLabel: IsAbandoned → Abbruch', () => {
  assert.equal(runStateLabel('IsAbandoned'), 'Abbruch');
});

test('runStateLabel: null → —', () => {
  assert.equal(runStateLabel(null), '—');
});

test('runStateColor: IsSuccessful ist grün', () => {
  assert.equal(runStateColor('IsSuccessful'), '#4ADE80');
});

test('runStateColor: IsFailure ist rot', () => {
  assert.equal(runStateColor('IsFailure'), '#F87171');
});

test('runStateColor: null ist grau', () => {
  const c = runStateColor(null);
  assert.match(c, /^#[0-9A-Fa-f]{6}$/);
});

test('toRunPlayer: fehlende Felder werden mit Defaults gefüllt', () => {
  const p: PlayerState = { id: 'p1', name: 'Alice', status: 'Alive' };
  const rp = toRunPlayer(p, 12345, 150.5);
  assert.equal(rp.id, 'p1');
  assert.equal(rp.name, 'Alice');
  assert.equal(rp.status, 'Alive');
  assert.equal(rp.revivesPerformed, 0);
  assert.deepEqual(rp.spells, []);
  assert.equal(rp.totalDamage, 12345);
  assert.equal(rp.dps, 150.5);
});

test('toRunPlayer: vorhandene Felder werden übernommen', () => {
  const p: PlayerState = {
    id: 'p2',
    name: 'Bob',
    status: 'Down',
    color: '#FF0000',
    revivesPerformed: 3,
    spells: [
      {
        spell: 'Orb',
        element: 'Fire',
        level: 1,
        infusions: 0,
        totalDamage: 0,
        dps: 0,
      },
    ],
  };
  const rp = toRunPlayer(p, 500, 25);
  assert.equal(rp.color, '#FF0000');
  assert.equal(rp.revivesPerformed, 3);
  assert.equal(rp.spells.length, 1);
});