import { test } from 'node:test';
import assert from 'node:assert/strict';
import fixture from './fixtures/1.0.2.16727/session.log';
import { ProgressTracker, parsePlayerLog } from '../src/lib/playerLog';
import { createMemoryRepository } from '../src/store/history';
import type { HistoryRepository } from '../src/store/history';
import { HistoryRecorder, isAhead, migrateLegacySnapshot } from '../src/store/recorder';

const VERSION = '1.0.2.16727';

async function record(repo: HistoryRepository, text: string, at: number): Promise<unknown[]> {
  const errors: unknown[] = [];
  const tracker = new ProgressTracker();
  const recorder = new HistoryRecorder(repo, VERSION, (e) => {
    errors.push(e);
  });
  for (const line of text.split(/\r?\n/)) recorder.handle(tracker.feed(line), at);
  recorder.handle(tracker.flush(), at);
  await recorder.idle();
  return errors;
}

test('Recorder speichert Rang-Stände und den abgeschlossenen Run', async () => {
  const repo = createMemoryRepository();
  assert.deepEqual(await record(repo, fixture, 1000), []);

  const snapshots = await repo.listSnapshots();
  assert.equal(snapshots.length, 2);
  assert.deepEqual(snapshots[1], {
    id: 2,
    at: 1000,
    gameVersion: VERSION,
    entries: [
      { wizardId: 'reginald', rank: 3, progress: 40 },
      { wizardId: 'sun-mage', rank: 1, progress: 0 },
      { wizardId: 'kavin', rank: 5, progress: 2.25 },
    ],
  });

  assert.deepEqual(await repo.listRuns(), [
    {
      id: 1,
      endedAt: 1000,
      gameVersion: VERSION,
      stores: { LevelUp: 1, NewSpell: 2, Infusion: 1 },
      snapshotId: 2,
      gains: [{ wizardId: 'kavin', gain: 11.75 }],
    },
  ]);
});

test('Erneutes Einlesen desselben Logs erzeugt keine Duplikate', async () => {
  const repo = createMemoryRepository();
  await record(repo, fixture, 1000);
  await record(repo, fixture, 2000);
  assert.equal((await repo.listSnapshots()).length, 2);
  assert.equal((await repo.listRuns()).length, 1);
});

test('Gleichzeitige Recorder auf demselben Repository erzeugen keine Duplikate', async () => {
  const repo = createMemoryRepository();
  await Promise.all([record(repo, fixture, 1000), record(repo, fixture, 1000)]);
  assert.equal((await repo.listSnapshots()).length, 2);
  assert.equal((await repo.listRuns()).length, 1);
});

test('Spätere Sitzung mit Fortschritt wird angehängt', async () => {
  const repo = createMemoryRepository();
  await record(repo, fixture, 1000);
  const next = [
    '[PlayerRespawners] Initialized with 1 spawn points',
    '[StoreManager] Entering a LevelUp Store',
    'Reginald | Rank: 3 | Progress to next rank: 40%',
    'SunMage | Rank: 1 | Progress to next rank: 0%',
    'KeyMage | Rank: 5 | Progress to next rank: 30%',
    '[PlayerRespawners] Initialized with 1 spawn points',
  ].join('\n');
  await record(repo, next, 2000);

  const runs = await repo.listRuns();
  assert.equal((await repo.listSnapshots()).length, 3);
  assert.equal(runs.length, 2);
  assert.deepEqual(runs[1], {
    id: 2,
    endedAt: 2000,
    gameVersion: VERSION,
    stores: { LevelUp: 1 },
    snapshotId: 3,
    gains: [{ wizardId: 'kavin', gain: 27.75 }],
  });
});

test('Speicherfehler gehen an onError, spätere Events werden weiter verarbeitet', async () => {
  const inner = createMemoryRepository();
  let failNext = true;
  const repo: HistoryRepository = {
    ...inner,
    addSnapshot: async (snapshot) => {
      if (failNext) {
        failNext = false;
        throw new Error('voll');
      }
      return inner.addSnapshot(snapshot);
    },
  };
  const errors = await record(repo, fixture, 1000);
  assert.equal(errors.length, 1);
  assert.equal((await inner.listSnapshots()).length, 1);
});

test('isAhead erkennt Fortschritt und neue Zauberer', () => {
  const base = [{ wizardId: 'reginald' as const, rank: 3, progress: 40 }];
  assert.equal(isAhead(base, base), false);
  assert.equal(isAhead([{ wizardId: 'reginald', rank: 3, progress: 39 }], base), false);
  assert.equal(isAhead([{ wizardId: 'reginald', rank: 3, progress: 41 }], base), true);
  assert.equal(isAhead([{ wizardId: 'kavin', rank: 1, progress: 0 }], base), true);
  assert.equal(isAhead([], base), false);
});

test('Bisheriger Stand aus localStorage wird einmalig übernommen', async () => {
  const repo = createMemoryRepository();
  const legacy = parsePlayerLog(fixture, 'Player.log', 1);
  assert.equal(await migrateLegacySnapshot(repo, legacy, VERSION), true);
  assert.equal(await migrateLegacySnapshot(repo, legacy, VERSION), false);

  const snapshots = await repo.listSnapshots();
  assert.equal(snapshots.length, 1);
  assert.equal(snapshots[0]?.at, legacy.importedAt);
  assert.deepEqual(snapshots[0]?.entries, [
    { wizardId: 'reginald', rank: 3, progress: 40 },
    { wizardId: 'sun-mage', rank: 1, progress: 0 },
    { wizardId: 'kavin', rank: 5, progress: 2.25 },
  ]);

  assert.equal(await migrateLegacySnapshot(createMemoryRepository(), null, VERSION), false);
});