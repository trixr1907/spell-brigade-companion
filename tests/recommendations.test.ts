import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getWizard } from '../src/data/wizards';
import { DAY_MS, recommend } from '../src/insights/recommendations';
import type { RunRecord } from '../src/store/history';
import type { WizardId } from '../src/types';

let nextId = 1;
function run(endedAt: number, gains: { wizardId: WizardId; gain: number }[]): RunRecord {
  return { id: nextId++, endedAt, gameVersion: '1.0.2.16727', stores: { LevelUp: 1 }, snapshotId: 1, gains };
}

const KAVIN = getWizard('kavin').name;

test('Kurz vor dem nächsten Rang, mit Begründung', () => {
  const runs = [run(1, [{ wizardId: 'kavin', gain: 30 }]), run(2, [{ wizardId: 'kavin', gain: 30 }])];
  const result = recommend(runs, [{ wizardId: 'kavin', rank: 5, progress: 70 }], 3);
  assert.equal(result.length, 1);
  const [first] = result;
  if (!first) throw new Error('Keine Empfehlung erhalten');
  assert.equal(first.kind, 'near-rank');
  assert.equal(first.title, `${KAVIN} steht kurz vor Rang 6`);
  assert.ok(first.reason.includes('+30 Prozentpunkte'));
  assert.ok(first.reason.endsWith('also etwa 1 Run.'));
});

test('Weit vom Rang entfernt: keine Empfehlung', () => {
  const runs = [run(1, [{ wizardId: 'kavin', gain: 10 }])];
  assert.deepEqual(recommend(runs, [{ wizardId: 'kavin', rank: 2, progress: 10 }], 2), []);
});

test('Lange nicht gespielt ab 14 Tagen, älteste zuerst', () => {
  const runs = [run(0, [{ wizardId: 'kavin', gain: 10 }]), run(5 * DAY_MS, [{ wizardId: 'reginald', gain: 10 }])];
  const result = recommend(runs, [], 20 * DAY_MS);
  assert.deepEqual(
    result.map((r) => [r.kind, r.wizardId, r.reason]),
    [
      ['stale', 'kavin', 'Letzter Rang-Zuwachs vor 20 Tagen.'],
      ['stale', 'reginald', 'Letzter Rang-Zuwachs vor 15 Tagen.'],
    ],
  );
  assert.equal(recommend(runs, [], 13 * DAY_MS).filter((r) => r.kind === 'stale').length, 0);
});

test('Kurz vor dem Rang hat Vorrang vor „lange nicht gespielt“', () => {
  const runs = [run(0, [{ wizardId: 'kavin', gain: 50 }])];
  const result = recommend(runs, [{ wizardId: 'kavin', rank: 1, progress: 60 }], 30 * DAY_MS);
  assert.deepEqual(result.map((r) => r.kind), ['near-rank']);
});

test('Noch nicht gespielt erst ab 5 gespeicherten Runs', () => {
  const four = [1, 2, 3, 4].map((t) => run(t, [{ wizardId: 'kavin', gain: 5 }]));
  assert.equal(recommend(four, [], 5).filter((r) => r.kind === 'never-played').length, 0);

  const five = [...four, run(5, [{ wizardId: 'kavin', gain: 5 }])];
  const never = recommend(five, [], 6).filter((r) => r.kind === 'never-played');
  assert.ok(never.some((r) => r.wizardId === 'reginald'));
  assert.ok(!never.some((r) => r.wizardId === 'kavin'));
  assert.ok(never.every((r) => r.reason.startsWith('In 5 gespeicherten Runs')));
});

test('Leerer Verlauf: keine Empfehlungen', () => {
  assert.deepEqual(recommend([], [], Date.now()), []);
});