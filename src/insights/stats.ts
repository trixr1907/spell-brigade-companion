import { WIZARDS } from '../data/wizards';
import type { CurrentRank } from '../lib/forecast';
import type { RankSnapshotRecord, RunRecord } from '../store/history';
import type { WizardId } from '../types';

export interface WizardStats {
  wizardId: WizardId;
  /** Runs, in denen dieser Zauberer Rang-Zuwachs hatte. */
  runs: number;
  /** Anteil dieser Runs an allen gespeicherten Runs (0-1). */
  share: number;
  /** Summe des Zuwachses in Prozentpunkten (1 Rang = 100). */
  totalGain: number;
  /** Durchschnittlicher Zuwachs pro Run mit Zuwachs; 0 ohne Runs. */
  avgGain: number;
  /** Größter Zuwachs in einem einzelnen Run. */
  bestGain: number;
  /** Ende des letzten Runs mit Zuwachs in ms; null, wenn nie gespielt. */
  lastGainAt: number | null;
  /** Aktueller Rang aus dem letzten Rang-Stand; null, wenn unbekannt. */
  rank: number | null;
  /** Aktueller Fortschritt zum nächsten Rang in Prozent; null, wenn unbekannt. */
  progress: number | null;
}

export interface HistorySummary {
  runs: number;
  firstAt: number | null;
  lastAt: number | null;
  /** Summe aller Zuwächse in Prozentpunkten. */
  totalGain: number;
  /** Zauberer mit mindestens einem Zuwachs. */
  wizardsPlayed: number;
}

export interface RankPoint {
  at: number;
  rank: number;
  progress: number;
}

/**
 * Statistik pro Zauberer, für alle bekannten Zauberer (auch nie gespielte).
 * Sortierung: meiste Runs, dann größter Gesamtzuwachs, dann Reihenfolge der Spieldaten.
 */
export function wizardStats(runs: readonly RunRecord[], current: readonly CurrentRank[]): WizardStats[] {
  const order = new Map(WIZARDS.map((w, i) => [w.id, i] as const));
  const acc = new Map<WizardId, { runs: number; total: number; best: number; last: number | null }>();
  for (const w of WIZARDS) acc.set(w.id, { runs: 0, total: 0, best: 0, last: null });

  for (const run of runs) {
    for (const { wizardId, gain } of run.gains) {
      if (!(gain > 0)) continue;
      const a = acc.get(wizardId);
      if (!a) continue;
      a.runs += 1;
      a.total += gain;
      if (gain > a.best) a.best = gain;
      if (a.last === null || run.endedAt > a.last) a.last = run.endedAt;
    }
  }

  const cur = new Map(current.map((c) => [c.wizardId, c] as const));
  const out: WizardStats[] = [...acc].map(([wizardId, a]) => {
    const c = cur.get(wizardId);
    return {
      wizardId,
      runs: a.runs,
      share: runs.length > 0 ? a.runs / runs.length : 0,
      totalGain: a.total,
      avgGain: a.runs > 0 ? a.total / a.runs : 0,
      bestGain: a.best,
      lastGainAt: a.last,
      rank: c ? c.rank : null,
      progress: c ? c.progress : null,
    };
  });

  out.sort(
    (x, y) =>
      y.runs - x.runs ||
      y.totalGain - x.totalGain ||
      (order.get(x.wizardId) ?? 0) - (order.get(y.wizardId) ?? 0),
  );
  return out;
}

/** Überblick über den gesamten gespeicherten Verlauf. */
export function historySummary(runs: readonly RunRecord[]): HistorySummary {
  let firstAt: number | null = null;
  let lastAt: number | null = null;
  let totalGain = 0;
  const played = new Set<WizardId>();
  for (const run of runs) {
    if (firstAt === null || run.endedAt < firstAt) firstAt = run.endedAt;
    if (lastAt === null || run.endedAt > lastAt) lastAt = run.endedAt;
    for (const { wizardId, gain } of run.gains) {
      if (!(gain > 0)) continue;
      totalGain += gain;
      played.add(wizardId);
    }
  }
  return { runs: runs.length, firstAt, lastAt, totalGain, wizardsPlayed: played.size };
}

/**
 * Rang-Verlauf eines Zauberers aus den gespeicherten Rang-Ständen, älteste zuerst.
 * Aufeinanderfolgende Stände ohne Änderung werden zusammengefasst.
 */
export function rankHistory(snapshots: readonly RankSnapshotRecord[], wizardId: WizardId): RankPoint[] {
  const sorted = [...snapshots].sort((a, b) => a.at - b.at || a.id - b.id);
  const out: RankPoint[] = [];
  for (const snap of sorted) {
    const entry = snap.entries.find((e) => e.wizardId === wizardId);
    if (!entry) continue;
    const prev = out[out.length - 1];
    if (prev && prev.rank === entry.rank && prev.progress === entry.progress) continue;
    out.push({ at: snap.at, rank: entry.rank, progress: entry.progress });
  }
  return out;
}