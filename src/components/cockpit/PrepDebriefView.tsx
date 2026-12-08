import type { LiveState } from '../../lib/liveStore';

interface PrepDebriefViewProps {
  live: LiveState;
  status: string;
}

function StatRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between text-xs">
      <span className="text-slate-500">{label}</span>
      <span className="text-slate-200 tabular-nums font-medium">{value}</span>
    </div>
  );
}

export function PrepDebriefView({ live, status }: PrepDebriefViewProps) {
  const lastEv = live.lastLifecycle?.data;
  const isWaiting = status === 'WAITING FOR GAME';

  // map/wizard sind Maybe<string> → nur echte strings anzeigen
  const map = lastEv?.map && typeof lastEv.map === 'string' ? lastEv.map : null;
  const wizard = lastEv?.wizard && typeof lastEv.wizard === 'string' ? lastEv.wizard : null;
  const wave = lastEv?.wave != null && typeof lastEv.wave === 'number' ? lastEv.wave : null;

  return (
    <div
      className="flex flex-col items-center justify-center gap-4 h-full px-4"
      style={{ background: '#07090E', color: '#D1D9E6' }}
    >
      <style>{`
        @keyframes cockpit-pulse {
          0%, 100% { opacity: 0.4; transform: scale(1); }
          50% { opacity: 1; transform: scale(1.08); }
        }
      `}</style>

      {isWaiting ? (
        <>
          <div
            className="w-10 h-10 rounded-full border-2 flex items-center justify-center"
            style={{ borderColor: '#1E2636', animation: 'cockpit-pulse 2s ease-in-out infinite' }}
          >
            <div
              className="w-3 h-3 rounded-full"
              style={{ background: '#38BDF820', border: '1px solid #38BDF850' }}
            />
          </div>
          <div className="text-center">
            <div className="text-sm font-semibold text-slate-300">Warte auf Spiel</div>
            <div className="text-xs text-slate-500 mt-1">
              Starte The Spell Brigade und das Plugin verbindet sich automatisch.
            </div>
          </div>
          <div
            className="text-[10px] px-2 py-1 rounded tabular-nums"
            style={{ color: '#8E9AB0', border: '1px solid #1E2636', background: '#0D111A' }}
          >
            ws://127.0.0.1:19420/ws
          </div>
        </>
      ) : (
        <>
          <div className="text-center">
            <div className="text-lg font-bold text-slate-200">
              {lastEv?.event === 'run_end' ? 'Run beendet' : 'Vorbereitung'}
            </div>
            {lastEv?.endReason && (
              <div className="text-sm text-slate-400 mt-1">{lastEv.endReason}</div>
            )}
          </div>

          {(map || wizard || wave != null) && (
            <div
              className="w-full rounded-lg px-3 py-3 flex flex-col gap-2"
              style={{ background: '#0D111A', border: '1px solid #1E2636' }}
            >
              <span
                className="text-[9px] uppercase tracking-wider text-slate-500 pb-1"
                style={{ borderBottom: '1px solid #1E2636' }}
              >
                Run-Stats
              </span>
              {map && <StatRow label="Karte" value={map} />}
              {wizard && <StatRow label="Wizard" value={wizard} />}
              {wave != null && <StatRow label="Wave" value={String(wave)} />}
            </div>
          )}

          <div className="text-xs text-slate-500 italic text-center">
            Nächster Run startet automatisch das Combat-Cockpit.
          </div>
        </>
      )}
    </div>
  );
}