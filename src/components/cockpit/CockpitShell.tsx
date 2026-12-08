import { Volume2, VolumeX } from 'lucide-react';
import type { BridgeState } from '../../hooks/useBridge';
import { useAudioCues } from '../../hooks/useAudioCues';
import { deriveCockpitContext } from '../../lib/cockpitStore';
import { CombatView } from './CombatView';
import { DraftView } from './DraftView';
import { PrepDebriefView } from './PrepDebriefView';

interface CockpitShellProps {
  bridge: BridgeState;
  className?: string;
}

function StatusPill({ status }: { status: string }) {
  type PillCfg = { color: string; label: string };
  const cfg: Record<string, PillCfg> = {
    'LIVE':              { color: '#22C55E', label: 'LIVE' },
    'REPLAY':            { color: '#38BDF8', label: 'REPLAY' },
    'MANUAL':            { color: '#FACC15', label: 'MANUELL' },
    'WAITING FOR GAME':  { color: '#4B5563', label: 'WARTEN' },
  };
  const { color, label } = cfg[status] ?? { color: '#4B5563', label: status };

  return (
    <div
      className="flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-widest tabular-nums"
      style={{ color, border: `1px solid ${color}50`, background: `${color}15` }}
    >
      {status === 'LIVE' && (
        <span
          className="w-1.5 h-1.5 rounded-full inline-block"
          style={{
            background: color,
            boxShadow: `0 0 4px ${color}`,
            animation: 'cockpit-blink 1.2s ease-in-out infinite',
          }}
        />
      )}
      {label}
    </div>
  );
}

export function CockpitShell({ bridge, className = '' }: CockpitShellProps) {
  const context = deriveCockpitContext(bridge.live);
  const audio = useAudioCues(bridge.live);

  return (
    <div
      className={`flex flex-col overflow-hidden rounded-md ${className}`}
      style={{
        background: '#07090E',
        border: '1px solid #1E2636',
        minHeight: 320,
        userSelect: 'none',
      }}
    >
      <style>{`
        @keyframes cockpit-blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
      `}</style>

      {/* Shell-Header */}
      <div
        className="flex items-center justify-between px-3 py-1.5 flex-shrink-0"
        style={{ borderBottom: '1px solid #1E2636', background: '#0A0D14' }}
      >
        <span className="text-[10px] font-bold tracking-widest uppercase text-slate-400">
          SpellSight
        </span>
        <div className="flex items-center gap-2">
          <span className="text-[9px] text-slate-600 uppercase tracking-wider">{context}</span>
          <button
            type="button"
            onClick={audio.toggle}
            aria-pressed={audio.enabled}
            aria-label={audio.enabled ? 'Audio-Cues ausschalten' : 'Audio-Cues einschalten'}
            title="Audio-Cues (Scroll-Spawn, Spieler down, Draft)"
            className="flex items-center rounded p-0.5 text-slate-500 hover:text-slate-300 focus-visible:outline focus-visible:outline-1 focus-visible:outline-slate-400"
          >
            {audio.enabled ? (
              <Volume2 className="h-3.5 w-3.5" aria-hidden />
            ) : (
              <VolumeX className="h-3.5 w-3.5" aria-hidden />
            )}
          </button>
          <StatusPill status={bridge.status} />
        </div>
      </div>

      {/* Context-View */}
      <div className="flex-1 overflow-hidden">
        {context === 'COMBAT' && <CombatView live={bridge.live} run={bridge.run} />}
        {context === 'DRAFT' && bridge.live.draft !== null && (
          <DraftView draft={bridge.live.draft} />
        )}
        {(context === 'PREP_DEBRIEF' || context === 'WAITING') && (
          <PrepDebriefView
            live={bridge.live}
            status={bridge.status}
            historyVersion={bridge.historyVersion}
          />
        )}
      </div>
    </div>
  );
}