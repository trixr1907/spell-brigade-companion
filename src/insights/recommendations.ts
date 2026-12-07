import { WIZARDS } from '../data/wizards';
import { forecastRanks } from '../lib/forecast';
import type { CurrentRank } from '../lib/forecast';
import type { RunRecord } from '../store/history';
import type { WizardId } from '../types';

export const DAY_MS = 24 * 60 * 60 * 1000;

export interface InsightOptions {
  /** Höchstens so viele prognostizierte Runs bis zum nächsten Rang gelten als „kurz davor“. */
  nearRuns: number;
  /** Ab so vielen Tagen ohne Rang-Zuwachs gilt ein Zauberer als lange nicht gespielt. */
  staleDays: number;
  /** Erst ab so vielen gespeicherten Runs wird „noch nicht gespielt“ empfohlen. */
  minRunsForNever: number;
}

export const DEFAULT_INSIGHT_OPTIONS: InsightOptions = { nearRuns: 2, staleDays: 14, minRunsForNever: 5 };

export type RecommendationKind = 'near-rank' | 'stale' | 'never-played';

export interface Recommendation {
  kind: RecommendationKind;
  wizardId: WizardId;
  title: string;
  /** Begründung aus den gespeicherten Daten. */
  reason: string;
}

const num = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });

function runsWord(n: number): string {
  return n === 1 ? 'Run' : 'Runs';
}

/**
 * Regelbasierte Empfehlungen aus Verlauf und aktuellem Rang-Stand.
 * Reihenfolge: kurz vor dem nächsten Rang, lange nicht gespielt, noch nicht gespielt.
 * Pro Zauberer erscheint höchstens eine Empfehlung.
 */
export function recommend(
  runs: readonly RunRecord[],
  current: readonly CurrentRank[],
  now: number,
  options: Partial<InsightOptions> = {},
): Recommendation[] {
  const opts: InsightOptions = { ...DEFAULT_INSIGHT_OPTIONS, ...options };
  const names = new Map(WIZARDS.map((w) => [w.id, w.name] as const));
  const nameOf = (id: WizardId) => names.get(id) ?? id;

  const lastGainAt = new Map<WizardId, number>();
  for (const run of runs) {
    for (const { wizardId, gain } of run.gains) {
      if (!(gain > 0)) continue;
      const prev = lastGainAt.get(wizardId);
      if (prev === undefined || run.endedAt > prev) lastGainAt.set(wizardId, run.endedAt);
    }
  }

  const used = new Set<WizardId>();
  const out: Recommendation[] = [];

  const forecasts = forecastRanks(runs, current);
  const near = current
    .map((entry) => ({ entry, forecast: forecasts.get(entry.wizardId) }))
    .filter(
      (x): x is { entry: CurrentRank; forecast: NonNullable<typeof x.forecast> } =>
        x.forecast !== undefined && x.forecast.runsToNextRank <= opts.nearRuns,
    )
    .sort(
      (a, b) =>
        a.forecast.runsToNextRank - b.forecast.runsToNextRank || b.entry.progress - a.entry.progress,
    );
  for (const { entry, forecast } of near) {
    if (used.has(entry.wizardId)) continue;
    used.add(entry.wizardId);
    const name = nameOf(entry.wizardId);
    const remaining = Math.max(0, 100 - entry.progress);
    const n = forecast.runsToNextRank;
    out.push({
      kind: 'near-rank',
      wizardId: entry.wizardId,
      title: `${name} steht kurz vor Rang ${entry.rank + 1}`,
      reason:
        `Noch ${num.format(remaining)} % bis zum nächsten Rang. Im Schnitt +${num.format(forecast.avgGain)} ` +
        `Prozentpunkte pro Run (letzte ${forecast.runs} ${runsWord(forecast.runs)} mit Zuwachs), ` +
        `also etwa ${n} ${runsWord(n)}.`,
    });
  }

  const stale: { wizardId: WizardId; days: number }[] = [];
  for (const [wizardId, at] of lastGainAt) {
    if (used.has(wizardId) || now < at) continue;
    const days = Math.floor((now - at) / DAY_MS);
    if (days >= opts.staleDays) stale.push({ wizardId, days });
  }
  stale.sort((a, b) => b.days - a.days);
  for (const { wizardId, days } of stale) {
    used.add(wizardId);
    out.push({
      kind: 'stale',
      wizardId,
      title: `${nameOf(wizardId)} lange nicht gespielt`,
      reason: `Letzter Rang-Zuwachs vor ${days} ${days === 1 ? 'Tag' : 'Tagen'}.`,
    });
  }

  if (runs.length >= opts.minRunsForNever) {
    for (const wizard of WIZARDS) {
      if (used.has(wizard.id) || lastGainAt.has(wizard.id)) continue;
      used.add(wizard.id);
      out.push({
        kind: 'never-played',
        wizardId: wizard.id,
        title: `${wizard.name} noch nicht gespielt`,
        reason: `In ${runs.length} gespeicherten Runs gab es für ${wizard.name} keinen Rang-Zuwachs.`,
      });
    }
  }

  return out;
}