import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WIZARDS } from '../src/data/wizards';
import { historySummary, rankHistory, wizardStats } from '../src/insights/stats';
import type { RankSnapshotRecord, RankValueRecord, RunRecord } from '../src/store/history';
import type { WizardId } from '../src/types';

let nextId = 1;
function run(endedAt: number, gains: { wizardId: WizardId; gain: number }[]): RunRecord {
  return { id: nextId++, endedAt, gameVersion: '1.0.2.16727', stores: { LevelUp: 1 }, snapshotId: 1, gains };
}

function snap(id: number, at: number, entries: RankValueRecord[]): RankSnapshotRecord {
  return { id, at, gameVersion: '1.0.2.16727', entries };
}

test('wizardStats: Werte pro Zauberer und Sortierung nach Runs', () => {
  const runs = [
    run(10, [{ wizardId: 'kavin', gain: 20 }, { wizardId: 'reginald', gain: 50 }]),
    run(20, [{ wizardId: 'kavin', gain: 40 }]),
    run(30, []),
    run(40, [{ wizardId: 'kavin', gain: 0 }]),
  ];
  const stats = wizardStats(runs, [{ wizardId: 'kavin', rank: 3, progress: 60 }]);
  assert.equal(stats.length, WIZARDS.length);

  const [first, second] = stats;
  if (!first || !second) throw new Error('Zu wenige Einträge');
  assert.deepEqual(first, {
    wizardId: 'kavin',
    runs: 2,
    share: 0.5,
    totalGain: 60,
    avgGain: 30,
    bestGain: 40,
    lastGainAt: 20,
    rank: 3,
    progress: 60,
  });
  assert.equal(second.wizardId, 'reginald');
  assert.equal(second.rank, null);
  assert.equal(second.lastGainAt, 10);
});

test('wizardStats: leerer Verlauf liefert alle Zauberer ohne Werte', () => {
  const stats = wizardStats([], []);
  assert.equal(stats.length, WIZARDS.length);
  assert.ok(stats.every((s) => s.runs === 0 && s.share === 0 && s.avgGain === 0 && s.lastGainAt === null));
  assert.deepEqual(
    stats.map((s) => s.wizardId),
    WIZARDS.map((w) => w.id),
  );
});

test('historySummary: Zeitraum, Zuwachs und gespielte Zauberer', () => {
  const runs = [
    run(30, [{ wizardId: 'kavin', gain: 10 }]),
    run(10, [{ wizardId: 'reginald', gain: 25 }]),
    run(20, []),
  ];
  assert.deepEqual(historySummary(runs), { runs: 3, firstAt: 10, lastAt: 30, totalGain: 35, wizardsPlayed: 2 });
  assert.deepEqual(historySummary([]), { runs: 0, firstAt: null, lastAt: null, totalGain: 0, wizardsPlayed: 0 });
});

test('rankHistory: chronologisch, ohne doppelte Stände', () => {
  const snapshots = [
    snap(3, 300, [{ wizardId: 'kavin', rank: 2, progress: 10 }]),
    snap(1, 100, [{ wizardId: 'kavin', rank: 1, progress: 80 }]),
    snap(2, 200, [{ wizardId: 'kavin', rank: 1, progress: 80 }]),
    snap(4, 400, [{ wizardId: 'reginald', rank: 1, progress: 5 }]),
  ];
  assert.deepEqual(rankHistory(snapshots, 'kavin'), [
    { at: 100, rank: 1, progress: 80 },
    { at: 300, rank: 2, progress: 10 },
  ]);
  assert.deepEqual(rankHistory([], 'kavin'), []);
});