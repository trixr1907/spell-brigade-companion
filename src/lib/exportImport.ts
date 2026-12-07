import { getHistoryRepository } from '../store/historyStore';
import type { RankSnapshotRecord, RunRecord } from '../store/history';

/* ------------------------------------------------------------------ */
/* Export-Format                                                        */
/* ------------------------------------------------------------------ */

interface ExportPayload {
  /** Schema-Version für Vorwärtskompatibilität. */
  version: 1;
  exportedAt: number;
  snapshots: RankSnapshotRecord[];
  runs: RunRecord[];
}

/* ------------------------------------------------------------------ */
/* Export                                                               */
/* ------------------------------------------------------------------ */

/**
 * Liest den gesamten Verlauf aus dem Repository und löst einen JSON-Download aus.
 * Gibt die Anzahl exportierter Einträge zurück.
 */
export async function exportHistory(): Promise<{ snapshots: number; runs: number }> {
  const repo = getHistoryRepository();
  const [snapshots, runs] = await Promise.all([repo.listSnapshots(), repo.listRuns()]);

  const payload: ExportPayload = {
    version: 1,
    exportedAt: Date.now(),
    snapshots,
    runs,
  };

  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  const dateStr = new Date().toISOString().slice(0, 10);
  a.download = `spellsight-history-${dateStr}.json`;
  document.body.appendChild(a);
  a.click();

  // Aufräumen
  setTimeout(() => {
    URL.revokeObjectURL(url);
    a.remove();
  }, 100);

  return { snapshots: snapshots.length, runs: runs.length };
}

/* ------------------------------------------------------------------ */
/* Import                                                              */
/* ------------------------------------------------------------------ */

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function validatePayload(raw: unknown): ExportPayload {
  if (!isRecord(raw)) throw new Error('Payload is not an object');
  if (raw.version !== 1) throw new Error(`Unsupported version: ${String(raw.version)}`);
  if (!Array.isArray(raw.snapshots)) throw new Error('Missing snapshots array');
  if (!Array.isArray(raw.runs)) throw new Error('Missing runs array');

  // Leichte Strukturprüfung der Einträge
  for (const s of raw.snapshots) {
    if (!isRecord(s) || typeof s.id !== 'number' || typeof s.at !== 'number' || !Array.isArray(s.entries)) {
      throw new Error('Invalid snapshot record');
    }
  }
  for (const r of raw.runs) {
    if (!isRecord(r) || typeof r.id !== 'number' || typeof r.endedAt !== 'number') {
      throw new Error('Invalid run record');
    }
  }

  return raw as unknown as ExportPayload;
}

/**
 * Liest eine JSON-Datei, validiert sie und ersetzt den bestehenden Verlauf.
 * Gibt die Anzahl importierter Einträge zurück.
 */
export async function importHistory(file: File): Promise<{ snapshots: number; runs: number }> {
  const text = await file.text();
  const payload = validatePayload(JSON.parse(text));

  const repo = getHistoryRepository();

  // Bestehenden Verlauf löschen
  await repo.clear();

  // Rang-Stände importieren und alte → neue ID-Zuordnung aufbauen
  const idMap = new Map<number, number>();
  for (const snap of payload.snapshots) {
    const { id: oldId, ...data } = snap;
    const created = await repo.addSnapshot(data);
    idMap.set(oldId, created.id);
  }

  // Runs importieren, snapshotId ummappen
  for (const run of payload.runs) {
    const { id: _oldId, snapshotId: oldSnapId, ...data } = run;
    const mappedSnapId = idMap.get(oldSnapId) ?? oldSnapId;
    await repo.addRun({ ...data, snapshotId: mappedSnapId });
  }

  return { snapshots: payload.snapshots.length, runs: payload.runs.length };
}

/**
 * Öffnet einen unsichtbaren Datei-Dialog und gibt die gewählte Datei zurück.
 * Gibt `null` zurück, wenn der Nutzer abbricht.
 */
export function pickJsonFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.style.display = 'none';

    input.addEventListener('change', () => {
      const file = input.files?.[0] ?? null;
      input.remove();
      resolve(file);
    });

    // Erkennt Abbruch (Fokus kehrt zurück, ohne dass sich der Input ändert)
    input.addEventListener('cancel', () => {
      input.remove();
      resolve(null);
    });

    document.body.appendChild(input);
    input.click();
  });
}