import { useEffect, useState } from 'react';
import type { LiveState } from '../../lib/liveStore';
import {
  listRuns,
  deleteRun,
  formatDuration,
  runStateLabel,
  runStateColor,
} from '../../lib/debriefStore';
import type { LiveRunRecord } from '../../lib/debriefStore';

interface PrepDebriefViewProps {
  live: LiveState;
  /** Wird von useBridge nach jedem gespeicherten Run erhöht; löst ein Neuladen der Historie aus. */
  historyVersion?: number;
  status: string;
}

/* ------------------------------------------------------------------ */
/* Kleine Hilfs-Komponenten                                            */
/* ------------------------------------------------------------------ */

function StatRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between text-xs">
      <span className="text-slate-500">{label}</span>
      <span className="text-slate-200 tabular-nums font-medium">{value}</span>
    </div>
  );
}

const EL_COLORS: Record<string, string> = {
  fire:      '#FF5A1F',
  ice:       '#38BDF8',
  lightning: '#FACC15',
  acid:      '#84CC16',
  dark:      '#A855F7',
};

function ElementDot({ element }: { element: string | null | undefined }) {
  if (!element) return null;
  const base = element.toLowerCase().split('double')[0] ?? '';
  const color = EL_COLORS[base] ?? '#64748B';
  return (
    <span
      className="inline-block w-2 h-2 rounded-full flex-shrink-0"
      style={{ background: color }}
      title={element}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Run-Autopsie-Panel (expandierbar)                                   */
/* ------------------------------------------------------------------ */

function RunAutopsy({ run }: { run: LiveRunRecord }) {
  const [expanded, setExpanded] = useState(false);
  const endedDate = new Date(run.endedAt * 1000);
  const dateStr = endedDate.toLocaleDateString('de-CH', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
  });
  const timeStr = endedDate.toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' });

  const stateColor = runStateColor(run.runState as Parameters<typeof runStateColor>[0]);
  const stateLabel = runStateLabel(run.runState as Parameters<typeof runStateLabel>[0]);

  return (
    <div
      className="rounded overflow-hidden"
      style={{ border: '1px solid #1E2636', background: '#0D111A' }}
    >
      {/* Kopfzeile – immer sichtbar */}
      <button
        className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-white/5 transition-colors"
        onClick={() => setExpanded((x) => !x)}
        aria-expanded={expanded}
      >
        <span className="text-[10px] text-slate-500 tabular-nums w-24 flex-shrink-0">
          {dateStr} {timeStr}
        </span>
        <span className="text-xs font-semibold flex-1 text-slate-200 truncate">
          {run.map ?? '—'}
          {run.wizard ? ` · ${run.wizard}` : ''}
        </span>
        <span className="text-xs font-bold tabular-nums" style={{ color: stateColor }}>
          {stateLabel}
        </span>
        <span className="text-[10px] text-slate-500 tabular-nums w-12 text-right flex-shrink-0">
          {formatDuration(run.durationSec)}
        </span>
        <span
          className="ml-1 text-slate-600 text-xs flex-shrink-0"
          aria-hidden="true"
        >
          {expanded ? '▲' : '▼'}
        </span>
      </button>

      {/* Detail-Panel */}
      {expanded && (
        <div className="px-3 pb-3 flex flex-col gap-3" style={{ borderTop: '1px solid #1E2636' }}>
          {/* KPIs */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 mt-2">
            <StatRow label="Welle" value={run.wavesReached != null ? String(run.wavesReached) : '—'} />
            <StatRow label="Gesamt-DPS" value={run.partyDps > 0 ? `${Math.round(run.partyDps).toLocaleString('de-CH')}` : '—'} />
            <StatRow label="Schaden gesamt" value={run.totalDamage > 0 ? `${Math.round(run.totalDamage).toLocaleString('de-CH')}` : '—'} />
            <StatRow label="Version" value={run.gameVersion} />
          </div>

          {/* Spieler */}
          {Array.isArray(run.players) && run.players.length > 0 && (
            <div>
              <div
                className="text-[9px] font-bold uppercase tracking-wider text-slate-600 mb-1"
              >
                Spieler
              </div>
              <div className="flex flex-col gap-1">
                {run.players.map((p) => (
                  <div key={p.id} className="flex items-center gap-2 text-xs">
                    {p.color ? (
                      <span
                        className="w-2 h-2 rounded-full flex-shrink-0"
                        style={{ background: p.color }}
                      />
                    ) : null}
                    <span className="text-slate-300 flex-1 truncate">{p.name}</span>
                    <span className="text-slate-500 tabular-nums text-[10px]">
                      {p.dps > 0 ? `${Math.round(p.dps)} DPS` : '—'}
                    </span>
                    <span className="text-slate-600 tabular-nums text-[10px]">
                      {p.revivesPerformed > 0 ? `${p.revivesPerformed}× Revive` : ''}
                    </span>
                    {/* Spells mit Elementfarbe */}
                    <div className="flex gap-0.5 items-center">
                      {(p.spells ?? []).slice(0, 6).map((s, i) => (
                        <ElementDot key={i} element={s.element} />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Friendly-Fire-Autopsie */}
          {Array.isArray(run.friendlyFire) && run.friendlyFire.length > 0 && (
            <div>
              <div
                className="text-[9px] font-bold uppercase tracking-wider mb-1"
                style={{ color: '#F87171' }}
              >
                Friendly Fire
              </div>
              <div className="flex flex-col gap-0.5">
                {run.friendlyFire.map((ff, i) => (
                  <div key={i} className="flex items-center gap-1 text-[10px] text-slate-400">
                    <span className="font-mono text-slate-300">{ff.sourceId}</span>
                    <span className="text-slate-600">→</span>
                    <span className="font-mono text-slate-300">{ff.targetId}</span>
                    <span className="ml-auto tabular-nums text-red-400">
                      {Math.round(ff.amount).toLocaleString('de-CH')}
                    </span>
                    {ff.spellElement && <ElementDot element={ff.spellElement} />}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Draft-Verlauf */}
          {Array.isArray(run.draftHistory) && run.draftHistory.length > 0 && (
            <div>
              <div
                className="text-[9px] font-bold uppercase tracking-wider text-slate-600 mb-1"
              >
                Draft-Verlauf
              </div>
              <div className="flex flex-col gap-0.5">
                {run.draftHistory.map((d, i) => (
                  <div key={i} className="flex items-center gap-2 text-[10px] text-slate-400">
                    <span
                      className="text-[8px] text-slate-600 uppercase flex-shrink-0 w-14 truncate"
                    >
                      {d.storeType ?? '—'}
                    </span>
                    <ElementDot element={d.chosenElement} />
                    <span className="text-slate-300 truncate">{d.chosenTitle}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Haupt-View                                                          */
/* ------------------------------------------------------------------ */

export function PrepDebriefView({ live, status, historyVersion = 0 }: PrepDebriefViewProps) {
  const lastEv = live.lastLifecycle?.data;
  const isWaiting = status === 'WAITING FOR GAME';

  const map =
    lastEv?.map && typeof lastEv.map === 'string' ? lastEv.map : null;
  const wizard =
    lastEv?.wizard && typeof lastEv.wizard === 'string' ? lastEv.wizard : null;
  const wave =
    lastEv?.wave != null && typeof lastEv.wave === 'number' ? lastEv.wave : null;

  /* Run-Verlauf aus SQLite */
  const [runs, setRuns] = useState<LiveRunRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    listRuns(50).then((rows) => {
      if (!cancelled) {
        setRuns(rows);
        setLoading(false);
      }
    });
    return () => { cancelled = true; };
  }, [live.lastLifecycle?.seq, historyVersion]); // neu laden wenn sich Lifecycle ändert (run_end)

  async function handleDelete(id: number) {
    const ok = await deleteRun(id);
    if (ok) setRuns((prev) => prev.filter((r) => r.id !== id));
  }

  return (
    <div
      className="flex flex-col h-full overflow-hidden"
      style={{ background: '#07090E', color: '#D1D9E6' }}
    >
      <style>{`
        @keyframes cockpit-pulse {
          0%, 100% { opacity: 1; }
          50%       { opacity: 0.4; }
        }
        .cockpit-blink { animation: cockpit-pulse 2s ease-in-out infinite; }
      `}</style>

      {/* ---- Aktueller Zustand (letztes Lifecycle-Event) ---- */}
      <div
        className="flex-shrink-0 px-4 py-3"
        style={{ borderBottom: '1px solid #1E2636' }}
      >
        {isWaiting ? (
          <div className="flex items-center gap-2">
            <span
              className="cockpit-blink inline-block w-2 h-2 rounded-full"
              style={{ background: '#38BDF8' }}
            />
            <span className="text-xs text-slate-500 uppercase tracking-wider">
              Warte auf Spiel …
            </span>
          </div>
        ) : lastEv ? (
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <span
                className="text-[10px] font-bold uppercase tracking-wider"
                style={{
                  color:
                    lastEv.event === 'run_end'
                      ? runStateColor(
                          (lastEv as { runState?: Parameters<typeof runStateColor>[0] }).runState ?? null,
                        )
                      : '#38BDF8',
                }}
              >
                {lastEv.event === 'run_start'
                  ? '▶ Run gestartet'
                  : lastEv.event === 'run_end'
                  ? '■ Run beendet'
                  : lastEv.event === 'wave_start'
                  ? `〜 Welle ${wave ?? '?'}`
                  : lastEv.event}
              </span>
              {map && <span className="text-xs text-slate-400">{map}</span>}
              {wizard && (
                <span className="text-[10px] text-slate-500">· {wizard}</span>
              )}
            </div>
          </div>
        ) : (
          <span className="text-xs text-slate-600 italic">Kein aktiver Run</span>
        )}
      </div>

      {/* ---- Run-Historie ---- */}
      <div className="flex-1 overflow-y-auto px-3 py-2 flex flex-col gap-2">
        <div
          className="text-[9px] font-bold uppercase tracking-wider text-slate-600 mb-1"
        >
          Run-Verlauf
        </div>

        {loading && (
          <div className="text-xs text-slate-600 italic text-center py-4">
            Lade …
          </div>
        )}

        {!loading && runs.length === 0 && (
          <div className="text-xs text-slate-600 italic text-center py-4">
            Noch keine Runs gespeichert.
          </div>
        )}

        {!loading &&
          runs.map((run) => (
            <div key={run.id} className="relative group">
              <RunAutopsy run={run} />
              {/* Löschen-Button – nur on hover */}
              <button
                className="absolute top-2 right-8 opacity-0 group-hover:opacity-100 transition-opacity text-[9px] text-slate-600 hover:text-red-400 px-1"
                onClick={() => handleDelete(run.id)}
                title="Run löschen"
                aria-label={`Run ${run.id} löschen`}
              >
                ✕
              </button>
            </div>
          ))}
      </div>
    </div>
  );
}