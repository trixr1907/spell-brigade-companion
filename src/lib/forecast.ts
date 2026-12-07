import type { RunRecord } from '../store/history';
import type { WizardId } from '../types';

/** Anzahl der letzten Runs pro Zauberer, über die der Durchschnitt gebildet wird. */
export const FORECAST_WINDOW = 10;

export interface CurrentRank {
  wizardId: WizardId;
  rank: number;
  /** Fortschritt zum nächsten Rang in Prozent (0–100). */
  progress: number;
}

export interface WizardForecast {
  wizardId: WizardId;
  /** Runs mit Zuwachs, die in den Durchschnitt eingehen (höchstens FORECAST_WINDOW). */
  runs: number;
  /** Durchschnittlicher Zuwachs pro Run in Prozentpunkten (1 Rang = 100). */
  avgGain: number;
  /** Geschätzte Runs bis zum nächsten Rang, mindestens 1. */
  runsToNextRank: number;
}

/**
 * Schätzt pro Zauberer, wie viele Runs bis zum nächsten Rang nötig sind.
 * Grundlage ist der durchschnittliche Zuwachs der letzten Runs, in denen der Zauberer vorangekommen ist.
 * Zauberer ohne gespeicherten Run mit Zuwachs bekommen keine Prognose.
 */
export function forecastRanks(
  runs: readonly RunRecord[],
  current: readonly CurrentRank[],
  window: number = FORECAST_WINDOW,
): Map<WizardId, WizardForecast> {
  const size = Math.max(1, Math.floor(window));
  const gains = new Map<WizardId, number[]>();
  const ordered = [...runs].sort((a, b) => a.endedAt - b.endedAt || a.id - b.id);
  for (const run of ordered) {
    for (const { wizardId, gain } of run.gains) {
      if (!(gain > 0)) continue;
      const list = gains.get(wizardId) ?? [];
      list.push(gain);
      if (list.length > size) list.shift();
      gains.set(wizardId, list);
    }
  }

  const out = new Map<WizardId, WizardForecast>();
  for (const entry of current) {
    const list = gains.get(entry.wizardId);
    if (!list || list.length === 0) continue;
    const avgGain = list.reduce((sum, g) => sum + g, 0) / list.length;
    const remaining = Math.max(0, 100 - entry.progress);
    // Kleiner Abzug gegen Rundungsfehler, z. B. 60 / 20 = 3.0000000000000004.
    const runsToNextRank = Math.max(1, Math.ceil(remaining / avgGain - 1e-9));
    out.set(entry.wizardId, { wizardId: entry.wizardId, runs: list.length, avgGain, runsToNextRank });
  }
  return out;
}

/** Die neuesten Runs zuerst, höchstens limit Stück. */
export function recentRuns(runs: readonly RunRecord[], limit: number): RunRecord[] {
  return [...runs].sort((a, b) => b.endedAt - a.endedAt || b.id - a.id).slice(0, Math.max(0, limit));
}