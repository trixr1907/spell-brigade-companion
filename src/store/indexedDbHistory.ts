import { sanitizeRunRecord, sanitizeSnapshotRecord } from './history';
import type { HistoryRepository, RankSnapshotRecord, RunRecord } from './history';

const DB_NAME = 'sbc.history';
const DB_VERSION = 1;
const SNAPSHOTS = 'rank_snapshots';
const RUNS = 'runs';

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB-Anfrage fehlgeschlagen.'));
  });
}

function completion(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB-Transaktion fehlgeschlagen.'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB-Transaktion abgebrochen.'));
  });
}

function keyToId(key: IDBValidKey): number {
  if (typeof key !== 'number') throw new Error('IndexedDB: unerwarteter Schlüssel.');
  return key;
}

/** Öffnet die Verlaufs-Datenbank im Browser und legt die Tabellen bei Bedarf an. */
export async function openIndexedDbRepository(factory: IDBFactory): Promise<HistoryRepository> {
  const open = factory.open(DB_NAME, DB_VERSION);
  open.onupgradeneeded = () => {
    const db = open.result;
    if (!db.objectStoreNames.contains(SNAPSHOTS)) db.createObjectStore(SNAPSHOTS, { keyPath: 'id', autoIncrement: true });
    if (!db.objectStoreNames.contains(RUNS)) db.createObjectStore(RUNS, { keyPath: 'id', autoIncrement: true });
  };
  const db = await request(open);
  // Ein anderer Tab mit neuerer Schema-Version soll nicht blockiert werden.
  db.onversionchange = () => db.close();

  async function add(storeName: string, value: object): Promise<number> {
    const tx = db.transaction(storeName, 'readwrite');
    const [key] = await Promise.all([request(tx.objectStore(storeName).add(value)), completion(tx)]);
    return keyToId(key);
  }

  async function getAll(storeName: string): Promise<unknown[]> {
    const tx = db.transaction(storeName, 'readonly');
    const rows: unknown[] = await request(tx.objectStore(storeName).getAll());
    return rows;
  }

  return {
    async latestSnapshot() {
      const tx = db.transaction(SNAPSHOTS, 'readonly');
      const cursor = await request(tx.objectStore(SNAPSHOTS).openCursor(null, 'prev'));
      return cursor ? sanitizeSnapshotRecord(cursor.value) : null;
    },
    async addSnapshot(snapshot) {
      const id = await add(SNAPSHOTS, snapshot);
      return { ...snapshot, id };
    },
    async addRun(run) {
      const id = await add(RUNS, run);
      return { ...run, id };
    },
    async listSnapshots() {
      const out: RankSnapshotRecord[] = [];
      for (const row of await getAll(SNAPSHOTS)) {
        const record = sanitizeSnapshotRecord(row);
        if (record) out.push(record);
      }
      return out;
    },
    async listRuns() {
      const out: RunRecord[] = [];
      for (const row of await getAll(RUNS)) {
        const record = sanitizeRunRecord(row);
        if (record) out.push(record);
      }
      return out;
    },
    async clear() {
      const tx = db.transaction([SNAPSHOTS, RUNS], 'readwrite');
      await Promise.all([
        request(tx.objectStore(SNAPSHOTS).clear()),
        request(tx.objectStore(RUNS).clear()),
        completion(tx),
      ]);
    },
  };
}