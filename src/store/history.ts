import { WIZARDS } from '../data/wizards';
import type { WizardId } from '../types';

/**
 * Verlauf über mehrere Spielsitzungen: Rang-Stände mit Zeitstempel und abgeschlossene Runs.
 * Die Schnittstelle trennt die Speicherung (IndexedDB im Browser, In-Memory in Tests) von der Logik.
 */

export interface RankValueRecord {
  wizardId: WizardId;
  rank: number;
  /** Fortschritt zum nächsten Rang in Prozent (0–100). */
  progress: number;
}

export interface RankSnapshotRecord {
  id: number;
  /** Zeitpunkt in ms. Live: Lesezeitpunkt. Datei-Import: Änderungszeit der Datei. */
  at: number;
  gameVersion: string;
  entries: RankValueRecord[];
}

export interface RunGain {
  wizardId: WizardId;
  /** Zuwachs in Prozentpunkten (1 Rang = 100). */
  gain: number;
}

export interface RunRecord {
  id: number;
  endedAt: number;
  gameVersion: string;
  /** Shops des Runs nach Art (z. B. LevelUp, NewSpell). */
  stores: Record<string, number>;
  /** Rang-Stand, der nach dem Run geschrieben wurde. */
  snapshotId: number;
  /** Nur Zauberer mit Zuwachs gegenüber dem vorigen Rang-Stand. */
  gains: RunGain[];
}

export type NewRankSnapshot = Omit<RankSnapshotRecord, 'id'>;
export type NewRunRecord = Omit<RunRecord, 'id'>;

export interface HistoryRepository {
  latestSnapshot(): Promise<RankSnapshotRecord | null>;
  addSnapshot(snapshot: NewRankSnapshot): Promise<RankSnapshotRecord>;
  addRun(run: NewRunRecord): Promise<RunRecord>;
  /** Alle Rang-Stände, älteste zuerst. */
  listSnapshots(): Promise<RankSnapshotRecord[]>;
  /** Alle Runs, älteste zuerst. */
  listRuns(): Promise<RunRecord[]>;
  clear(): Promise<void>;
}

/** Umsetzung im Arbeitsspeicher, für Tests und als Rückfall ohne IndexedDB. */
export function createMemoryRepository(): HistoryRepository {
  const snapshots: RankSnapshotRecord[] = [];
  const runs: RunRecord[] = [];
  let nextSnapshotId = 1;
  let nextRunId = 1;

  return {
    async latestSnapshot() {
      const last = snapshots[snapshots.length - 1];
      return last ? structuredClone(last) : null;
    },
    async addSnapshot(snapshot) {
      const record: RankSnapshotRecord = { ...structuredClone(snapshot), id: nextSnapshotId++ };
      snapshots.push(record);
      return structuredClone(record);
    },
    async addRun(run) {
      const record: RunRecord = { ...structuredClone(run), id: nextRunId++ };
      runs.push(record);
      return structuredClone(record);
    },
    async listSnapshots() {
      return structuredClone(snapshots);
    },
    async listRuns() {
      return structuredClone(runs);
    },
    async clear() {
      snapshots.length = 0;
      runs.length = 0;
    },
  };
}

const WIZARD_IDS: ReadonlySet<string> = new Set(WIZARDS.map((w) => w.id));

function isWizardId(value: unknown): value is WizardId {
  return typeof value === 'string' && WIZARD_IDS.has(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finite(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function sanitizeEntries(raw: unknown): RankValueRecord[] {
  if (!Array.isArray(raw)) return [];
  const out: RankValueRecord[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const wizardId = item.wizardId;
    const rank = finite(item.rank);
    const progress = finite(item.progress);
    if (!isWizardId(wizardId) || rank === null || progress === null) continue;
    out.push({ wizardId, rank, progress });
  }
  return out;
}

function sanitizeGains(raw: unknown): RunGain[] {
  if (!Array.isArray(raw)) return [];
  const out: RunGain[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const wizardId = item.wizardId;
    const gain = finite(item.gain);
    if (!isWizardId(wizardId) || gain === null) continue;
    out.push({ wizardId, gain });
  }
  return out;
}

function sanitizeStores(raw: unknown): Record<string, number> {
  const stores: Record<string, number> = {};
  if (!isRecord(raw)) return stores;
  for (const [kind, value] of Object.entries(raw)) {
    const n = finite(value);
    if (n !== null && n >= 0 && kind !== '__proto__' && /^\w+$/.test(kind)) stores[kind] = Math.floor(n);
  }
  return stores;
}

/** Prüft einen gelesenen Rang-Stand; null bei ungültigem Inhalt. */
export function sanitizeSnapshotRecord(raw: unknown): RankSnapshotRecord | null {
  if (!isRecord(raw)) return null;
  const id = finite(raw.id);
  const at = finite(raw.at);
  if (id === null || at === null || typeof raw.gameVersion !== 'string') return null;
  return { id, at, gameVersion: raw.gameVersion, entries: sanitizeEntries(raw.entries) };
}

/** Prüft einen gelesenen Run; null bei ungültigem Inhalt. */
export function sanitizeRunRecord(raw: unknown): RunRecord | null {
  if (!isRecord(raw)) return null;
  const id = finite(raw.id);
  const endedAt = finite(raw.endedAt);
  const snapshotId = finite(raw.snapshotId);
  if (id === null || endedAt === null || snapshotId === null || typeof raw.gameVersion !== 'string') return null;
  return {
    id,
    endedAt,
    gameVersion: raw.gameVersion,
    stores: sanitizeStores(raw.stores),
    snapshotId,
    gains: sanitizeGains(raw.gains),
  };
}