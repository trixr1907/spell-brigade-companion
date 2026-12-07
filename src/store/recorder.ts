import type { ProgressSnapshot } from '../lib/playerLog';
import type { LogEvent, RankValue } from '../parser/lineParser';
import type { HistoryRepository, RankValueRecord, RunGain } from './history';

/** Gesamtfortschritt in Prozentpunkten: Rang 3 mit 40 % ergibt 340. */
export function totalProgress(value: { rank: number; progress: number }): number {
  return value.rank * 100 + value.progress;
}

/**
 * true, wenn next bei mindestens einem Zauberer weiter ist als base (oder einen neuen Zauberer enthält).
 * Rang-Fortschritt sinkt im Spiel nicht. Ein Block, der nirgends weiter ist, stammt deshalb aus einem
 * bereits gespeicherten Abschnitt des Logs, etwa nach „Neu einlesen“ oder einem zweiten Import.
 */
export function isAhead(next: readonly RankValueRecord[], base: readonly RankValueRecord[]): boolean {
  const before = new Map(base.map((e) => [e.wizardId, totalProgress(e)] as const));
  return next.some((e) => {
    const b = before.get(e.wizardId);
    return b === undefined || totalProgress(e) > b;
  });
}

function gainsBetween(base: readonly RankValueRecord[], next: readonly RankValueRecord[]): RunGain[] {
  const before = new Map(base.map((e) => [e.wizardId, totalProgress(e)] as const));
  const gains: RunGain[] = [];
  for (const entry of next) {
    const b = before.get(entry.wizardId);
    if (b === undefined) continue;
    const gain = totalProgress(entry) - b;
    if (gain > 0) gains.push({ wizardId: entry.wizardId, gain });
  }
  return gains;
}

function toRecords(entries: readonly RankValue[]): RankValueRecord[] {
  return entries.map(({ wizardId, rank, progress }) => ({ wizardId, rank, progress }));
}

/**
 * Alle Schreibvorgänge auf dasselbe Repository laufen nacheinander.
 * So können zwei Recorder (Live-Mitlesen und Datei-Import) nicht beide denselben Stand speichern.
 */
const queues = new WeakMap<HistoryRepository, Promise<void>>();

function enqueue<T>(repo: HistoryRepository, task: () => Promise<T>): Promise<T> {
  const next = (queues.get(repo) ?? Promise.resolve()).then(task);
  queues.set(
    repo,
    next.then(
      () => undefined,
      () => undefined,
    ),
  );
  return next;
}

/**
 * Speichert Parser-Events im Verlauf: jeden neuen Rang-Stand und jeden Run, auf den ein neuer Rang-Stand folgt.
 * Runs ohne Rang-Zuwachs werden nicht gespeichert, weil sie sich nicht von schon gespeicherten Abschnitten
 * unterscheiden lassen.
 */
export class HistoryRecorder {
  private readonly repo: HistoryRepository;
  private readonly gameVersion: string;
  private readonly onError: (error: unknown) => void;
  private stores: Record<string, number> | null = null;
  private last: Promise<void> = Promise.resolve();

  constructor(repo: HistoryRepository, gameVersion: string, onError: (error: unknown) => void) {
    this.repo = repo;
    this.gameVersion = gameVersion;
    this.onError = onError;
  }

  handle(events: readonly LogEvent[], at: number): void {
    if (events.length === 0) return;
    const batch = [...events];
    this.schedule(async () => {
      for (const event of batch) await this.apply(event, at);
    });
  }

  /** Verwirft den laufenden Run, z. B. wenn das Spiel neu gestartet wurde. */
  reset(): void {
    this.schedule(async () => {
      this.stores = null;
    });
  }

  /** Wartet, bis alle bisher übergebenen Events verarbeitet sind. */
  idle(): Promise<void> {
    return this.last;
  }

  private schedule(task: () => Promise<void>): void {
    this.last = enqueue(this.repo, task).catch((e: unknown) => {
      this.onError(e);
    });
  }

  private async apply(event: LogEvent, at: number): Promise<void> {
    switch (event.type) {
      case 'runStart':
        this.stores = {};
        break;
      case 'store': {
        const stores = this.stores ?? {};
        stores[event.kind] = (stores[event.kind] ?? 0) + 1;
        this.stores = stores;
        break;
      }
      case 'rankBlock':
        await this.rankBlock(event.entries, at);
        break;
      default:
        break;
    }
  }

  private async rankBlock(block: readonly RankValue[], at: number): Promise<void> {
    const run = this.stores;
    this.stores = null;
    const entries = toRecords(block);
    const base = await this.repo.latestSnapshot();
    if (!isAhead(entries, base?.entries ?? [])) return;

    const saved = await this.repo.addSnapshot({ at, gameVersion: this.gameVersion, entries });
    if (!base || !run || Object.keys(run).length === 0) return;
    await this.repo.addRun({
      endedAt: at,
      gameVersion: this.gameVersion,
      stores: run,
      snapshotId: saved.id,
      gains: gainsBetween(base.entries, entries),
    });
  }
}

/**
 * Übernimmt den bisherigen Stand aus localStorage (sbc.progress.v1) als ersten Rang-Stand,
 * aber nur, solange der Verlauf leer ist. Gibt true zurück, wenn etwas übernommen wurde.
 */
export function migrateLegacySnapshot(
  repo: HistoryRepository,
  legacy: ProgressSnapshot | null,
  gameVersion: string,
): Promise<boolean> {
  if (!legacy || legacy.ranks.length === 0) return Promise.resolve(false);
  return enqueue(repo, async () => {
    if (await repo.latestSnapshot()) return false;
    await repo.addSnapshot({
      at: legacy.importedAt || legacy.fileModified || Date.now(),
      gameVersion,
      entries: legacy.ranks.map(({ wizardId, rank, progress }) => ({ wizardId, rank, progress })),
    });
    return true;
  });
}