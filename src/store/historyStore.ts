import { GAME_VERSION, PROGRESS_STORAGE_KEY, sanitizeSnapshot } from '../lib/playerLog';
import type { ProgressSnapshot } from '../lib/playerLog';
import { createMemoryRepository } from './history';
import type { HistoryRepository } from './history';
import { isDesktop } from '../platform/tauriLogSource';
import { openIndexedDbRepository } from './indexedDbHistory';
import { migrateLegacySnapshot } from './recorder';
import { openTauriRepository } from './tauriHistory';

function readLegacySnapshot(): ProgressSnapshot | null {
  try {
    const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
    return raw === null ? null : sanitizeSnapshot(JSON.parse(raw));
  } catch {
    return null;
  }
}

async function openWithFallback(): Promise<HistoryRepository> {
  let repo: HistoryRepository;
  try {
    if (isDesktop()) {
      repo = await openTauriRepository();
    } else {
      if (typeof indexedDB === 'undefined') throw new Error('IndexedDB ist nicht verfügbar.');
      repo = await openIndexedDbRepository(indexedDB);
    }
  } catch (e) {
    console.warn('Verlauf wird nur für diese Sitzung im Arbeitsspeicher gehalten:', e);
    repo = createMemoryRepository();
  }
  try {
    await migrateLegacySnapshot(repo, readLegacySnapshot(), GAME_VERSION);
  } catch (e) {
    console.warn('Bisheriger Stand konnte nicht in den Verlauf übernommen werden:', e);
  }
  return repo;
}

/** Öffnet die Datenbank erst beim ersten Zugriff; alle Aufrufer teilen dieselbe Verbindung. */
function createLazyRepository(open: () => Promise<HistoryRepository>): HistoryRepository {
  let opened: Promise<HistoryRepository> | null = null;
  const get = (): Promise<HistoryRepository> => {
    if (!opened) opened = open();
    return opened;
  };
  return {
    latestSnapshot: async () => (await get()).latestSnapshot(),
    addSnapshot: async (snapshot) => (await get()).addSnapshot(snapshot),
    addRun: async (run) => (await get()).addRun(run),
    listSnapshots: async () => (await get()).listSnapshots(),
    listRuns: async () => (await get()).listRuns(),
    clear: async () => (await get()).clear(),
  };
}

let instance: HistoryRepository | null = null;

/** Gemeinsames Verlaufs-Repository der App (SQLite im Desktop-Programm, IndexedDB im Browser, ersatzweise Arbeitsspeicher). */
export function getHistoryRepository(): HistoryRepository {
  if (!instance) instance = createLazyRepository(openWithFallback);
  return instance;
}