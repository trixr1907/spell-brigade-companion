import { invoke } from '@tauri-apps/api/core';
import { sanitizeRunRecord, sanitizeSnapshotRecord } from './history';
import type { HistoryRepository, NewRankSnapshot, NewRunRecord, RankSnapshotRecord, RunRecord } from './history';

/** Übernimmt nur gültige Einträge einer Liste aus dem Desktop-Programm. */
function sanitizeList<T>(raw: unknown, sanitize: (value: unknown) => T | null): T[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    const record = sanitize(item);
    return record ? [record] : [];
  });
}

function requireSnapshot(raw: unknown): RankSnapshotRecord {
  const record = sanitizeSnapshotRecord(raw);
  if (!record) throw new Error('Die Verlauf-Datenbank hat einen ungültigen Rang-Stand geliefert.');
  return record;
}

function requireRun(raw: unknown): RunRecord {
  const record = sanitizeRunRecord(raw);
  if (!record) throw new Error('Die Verlauf-Datenbank hat einen ungültigen Run geliefert.');
  return record;
}

/** Verlauf im Desktop-Programm: SQLite in `src-tauri/src/history.rs`. */
export async function openTauriRepository(): Promise<HistoryRepository> {
  const repo: HistoryRepository = {
    async latestSnapshot() {
      const raw = await invoke<unknown>('history_latest_snapshot');
      return raw === null ? null : requireSnapshot(raw);
    },
    async addSnapshot(snapshot: NewRankSnapshot) {
      return requireSnapshot(await invoke<unknown>('history_add_snapshot', { snapshot }));
    },
    async addRun(run: NewRunRecord) {
      return requireRun(await invoke<unknown>('history_add_run', { run }));
    },
    async listSnapshots() {
      return sanitizeList(await invoke<unknown>('history_list_snapshots'), sanitizeSnapshotRecord);
    },
    async listRuns() {
      return sanitizeList(await invoke<unknown>('history_list_runs'), sanitizeRunRecord);
    },
    async clear() {
      await invoke('history_clear');
    },
  };
  // Schlägt fehl, wenn die Datenbank nicht geöffnet werden konnte; dann greift der Rückfall.
  await repo.latestSnapshot();
  return repo;
}