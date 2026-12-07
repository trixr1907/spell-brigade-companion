import { useEffect, useMemo, useRef, useState } from 'react';
import { TrendingUp, X } from 'lucide-react';
import { WIZARDS } from '../data/wizards';
import { historySummary, rankHistory, wizardStats } from '../insights/stats';
import type { RankPoint, WizardStats } from '../insights/stats';
import { getHistoryRepository } from '../store/historyStore';
import type { RankSnapshotRecord, RankValueRecord, RunRecord } from '../store/history';
import type { WizardId } from '../types';
import { SectionTitle } from './ui';

interface Props {
  onClose: () => void;
}

interface HistoryData {
  runs: RunRecord[];
  snapshots: RankSnapshotRecord[];
  current: RankValueRecord[];
}

type LoadState = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; data: HistoryData };

/** Höchstens so viele Rang-Stände zeigt die Detailliste eines Zauberers. */
const HISTORY_ROWS = 8;

const num = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
const day = new Intl.DateTimeFormat('de-DE', { dateStyle: 'short' });
const when = new Intl.DateTimeFormat('de-DE', { dateStyle: 'short', timeStyle: 'short' });

const CELL = 'px-1.5 py-1 text-right tabular-nums';
const HEAD = 'px-1.5 py-1 text-right font-medium';

function rankText(rank: number | null, progress: number | null): string {
  if (rank === null) return '–';
  return progress === null ? `Rang ${rank}` : `Rang ${rank} · ${num.format(progress)} %`;
}

function RankChart({ points, color, label }: { points: readonly RankPoint[]; color: string; label: string }) {
  if (points.length < 2) return null;
  const values = points.map((p) => p.rank + p.progress / 100);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const width = 240;
  const height = 48;
  const pad = 4;
  const step = (width - 2 * pad) / (values.length - 1);
  const d = values
    .map((v, i) => {
      const x = pad + i * step;
      const y = height - pad - ((v - min) / span) * (height - 2 * pad);
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-12 w-full max-w-xs"
      role="img"
      aria-label={label}
      preserveAspectRatio="none"
    >
      <path d={d} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

interface RowProps {
  stats: WizardStats;
  name: string;
  color: string;
  selected: boolean;
  onSelect: () => void;
}

function StatsRow({ stats, name, color, selected, onSelect }: RowProps) {
  const played = stats.runs > 0;
  return (
    <tr className={`border-t border-slate-line ${selected ? 'bg-slate-800/60' : ''}`}>
      <td className="px-1.5 py-1 text-left">
        <button
          type="button"
          onClick={onSelect}
          aria-pressed={selected}
          className="inline-flex min-w-0 items-center gap-1.5 rounded text-left text-slate-100 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400"
        >
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} aria-hidden />
          <span className="break-words">{name}</span>
        </button>
      </td>
      <td className={CELL}>{rankText(stats.rank, stats.progress)}</td>
      <td className={CELL}>{played ? `${stats.runs} (${Math.round(stats.share * 100)} %)` : '–'}</td>
      <td className={CELL}>{played ? `+${num.format(stats.avgGain)}` : '–'}</td>
      <td className={CELL}>{played ? `+${num.format(stats.bestGain)}` : '–'}</td>
      <td className={CELL}>{stats.lastGainAt === null ? '–' : day.format(stats.lastGainAt)}</td>
    </tr>
  );
}

export function StatsDialog({ onClose }: Props) {
  const [state, setState] = useState<LoadState>({ kind: 'loading' });
  const [selected, setSelected] = useState<WizardId | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const wizards = useMemo(() => new Map(WIZARDS.map((w) => [w.id, w] as const)), []);

  useEffect(() => {
    let cancelled = false;
    const repo = getHistoryRepository();
    Promise.all([repo.listRuns(), repo.listSnapshots(), repo.latestSnapshot()]).then(
      ([runs, snapshots, latest]) => {
        if (!cancelled) setState({ kind: 'ready', data: { runs, snapshots, current: latest?.entries ?? [] } });
      },
      (e: unknown) => {
        console.error('Verlauf für die Statistik konnte nicht geladen werden:', e);
        if (!cancelled) setState({ kind: 'error' });
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const data = state.kind === 'ready' ? state.data : null;
  const stats = useMemo(() => (data ? wizardStats(data.runs, data.current) : []), [data]);
  const summary = useMemo(() => (data ? historySummary(data.runs) : null), [data]);
  const history = useMemo(
    () => (data && selected ? rankHistory(data.snapshots, selected) : []),
    [data, selected],
  );

  const selectedWizard = selected ? wizards.get(selected) : undefined;
  const selectedName = selectedWizard?.name ?? selected ?? '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 px-3 py-[6vh]"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="stats-title"
        className="w-full max-w-3xl rounded-md border border-slate-line bg-slate-hud shadow-2xl shadow-black/70"
      >
        <header className="flex items-center justify-between gap-2 border-b border-slate-line px-4 py-3">
          <h2
            id="stats-title"
            ref={headingRef}
            tabIndex={-1}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-white focus:outline-none"
          >
            <TrendingUp className="h-4 w-4" aria-hidden />
            Statistik
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Statistik schließen"
            className="text-slate-500 hover:text-slate-200"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </header>

        <div className="space-y-4 p-4 text-sm text-slate-300">
          {state.kind === 'loading' ? <p className="text-slate-400">Verlauf wird geladen …</p> : null}
          {state.kind === 'error' ? (
            <p className="text-rose-300">Der Verlauf konnte nicht geladen werden. Details stehen in der Konsole.</p>
          ) : null}

          {summary && summary.runs === 0 ? (
            <p className="text-slate-400">
              Noch keine Runs gespeichert. Die Statistik füllt sich, sobald das Fortschritts-Panel einen Run mit
              Rang-Zuwachs erkannt hat.
            </p>
          ) : null}

          {summary && summary.runs > 0 ? (
            <>
              <dl className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                <div className="rounded border border-slate-line px-2 py-1.5">
                  <dt className="text-slate-500">Runs</dt>
                  <dd className="text-base font-semibold text-white tabular-nums">{summary.runs}</dd>
                </div>
                <div className="rounded border border-slate-line px-2 py-1.5">
                  <dt className="text-slate-500">Zeitraum</dt>
                  <dd className="font-semibold text-white">
                    {summary.firstAt !== null && summary.lastAt !== null
                      ? `${day.format(summary.firstAt)} – ${day.format(summary.lastAt)}`
                      : '–'}
                  </dd>
                </div>
                <div className="rounded border border-slate-line px-2 py-1.5">
                  <dt className="text-slate-500">Rang-Zuwachs gesamt</dt>
                  <dd className="text-base font-semibold text-white tabular-nums">
                    {num.format(summary.totalGain / 100)} {summary.totalGain === 100 ? 'Rang' : 'Ränge'}
                  </dd>
                </div>
                <div className="rounded border border-slate-line px-2 py-1.5">
                  <dt className="text-slate-500">Zauberer gespielt</dt>
                  <dd className="text-base font-semibold text-white tabular-nums">
                    {summary.wizardsPlayed} von {WIZARDS.length}
                  </dd>
                </div>
              </dl>

              <div>
                <SectionTitle>Pro Zauberer</SectionTitle>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[34rem] border-collapse text-xs">
                    <caption className="sr-only">
                      Statistik pro Zauberer. Zuwachs in Prozentpunkten, 1 Rang entspricht 100.
                    </caption>
                    <thead className="text-slate-500">
                      <tr>
                        <th scope="col" className="px-1.5 py-1 text-left font-medium">
                          Zauberer
                        </th>
                        <th scope="col" className={HEAD}>
                          Aktuell
                        </th>
                        <th scope="col" className={HEAD}>
                          Runs
                        </th>
                        <th scope="col" className={HEAD}>
                          Ø Zuwachs
                        </th>
                        <th scope="col" className={HEAD}>
                          Bester Run
                        </th>
                        <th scope="col" className={HEAD}>
                          Zuletzt
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {stats.map((s) => {
                        const wizard = wizards.get(s.wizardId);
                        return (
                          <StatsRow
                            key={s.wizardId}
                            stats={s}
                            name={wizard?.name ?? s.wizardId}
                            color={wizard?.color ?? '#64748B'}
                            selected={selected === s.wizardId}
                            onSelect={() => setSelected((cur) => (cur === s.wizardId ? null : s.wizardId))}
                          />
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  Zuwachs in Prozentpunkten (1 Rang = 100). Klick auf einen Namen zeigt den Rang-Verlauf.
                </p>
              </div>

              {selected ? (
                <div>
                  <SectionTitle>Rang-Verlauf: {selectedName}</SectionTitle>
                  {history.length === 0 ? (
                    <p className="text-xs text-slate-400">Für {selectedName} ist noch kein Rang-Stand gespeichert.</p>
                  ) : (
                    <div className="space-y-2">
                      <RankChart
                        points={history}
                        color={selectedWizard?.color ?? '#64748B'}
                        label={`Rang-Verlauf von ${selectedName} über ${history.length} Rang-Stände`}
                      />
                      <ul className="flex flex-col gap-0.5 text-xs">
                        {history
                          .slice(-HISTORY_ROWS)
                          .reverse()
                          .map((p) => (
                            <li key={p.at} className="flex justify-between gap-2 tabular-nums">
                              <span className="text-slate-500">{when.format(p.at)}</span>
                              <span className="text-slate-200">{rankText(p.rank, p.progress)}</span>
                            </li>
                          ))}
                      </ul>
                    </div>
                  )}
                </div>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}