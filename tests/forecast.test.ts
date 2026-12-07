import { test } from 'node:test';
import assert from 'node:assert/strict';
import { forecastRanks, recentRuns } from '../src/lib/forecast';
import type { RunRecord } from '../src/store/history';
import type { WizardId } from '../src/types';

let nextId = 1;
function run(endedAt: number, gains: { wizardId: WizardId; gain: number }[]): RunRecord {
  return { id: nextId++, endedAt, gameVersion: '1.0.2.16727', stores: { LevelUp: 1 }, snapshotId: 1, gains };
}

test('Prognose aus dem Durchschnitt der Runs mit Zuwachs', () => {
  const runs = [run(1, [{ wizardId: 'kavin', gain: 10 }]), run(2, [{ wizardId: 'kavin', gain: 30 }])];
  const result = forecastRanks(runs, [{ wizardId: 'kavin', rank: 5, progress: 30 }]);
  assert.deepEqual(result.get('kavin'), { wizardId: 'kavin', runs: 2, avgGain: 20, runsToNextRank: 4 });
});

test('Exakte Teilung wird nicht aufgerundet', () => {
  const result = forecastRanks([run(1, [{ wizardId: 'reginald', gain: 20 }])], [{ wizardId: 'reginald', rank: 3, progress: 40 }]);
  assert.equal(result.get('reginald')?.runsToNextRank, 3);
});

test('Nur die letzten Runs im Fenster zählen', () => {
  const runs = [
    run(1, [{ wizardId: 'kavin', gain: 90 }]),
    run(2, [{ wizardId: 'kavin', gain: 10 }]),
    run(3, [{ wizardId: 'kavin', gain: 10 }]),
  ];
  const result = forecastRanks(runs, [{ wizardId: 'kavin', rank: 1, progress: 50 }], 2);
  assert.deepEqual(result.get('kavin'), { wizardId: 'kavin', runs: 2, avgGain: 10, runsToNextRank: 5 });
});

test('Ohne Runs oder bei voller Leiste', () => {
  const result = forecastRanks([run(1, [{ wizardId: 'kavin', gain: 25 }])], [
    { wizardId: 'reginald', rank: 1, progress: 0 },
    { wizardId: 'kavin', rank: 2, progress: 100 },
  ]);
  assert.equal(result.has('reginald'), false);
  assert.equal(result.get('kavin')?.runsToNextRank, 1);
  assert.equal(forecastRanks([], []).size, 0);
});

test('recentRuns liefert die neuesten zuerst', () => {
  const a = run(1, []);
  const b = run(3, []);
  const c = run(2, []);
  assert.deepEqual(
    recentRuns([a, b, c], 2).map((r) => r.id),
    [b.id, c.id],
  );
  assert.deepEqual(recentRuns([a], 0), []);
});