import { Plug, PlugZap, Unplug } from 'lucide-react';
import type { BridgeState } from '../hooks/useBridge';

interface Props {
  bridge: BridgeState;
}

/**
 * Kleiner Statusindikator fuer die BepInEx-Plugin-Verbindung.
 */
export function BridgeStatus({ bridge }: Props) {
  const { connected, gameState, lastUpdate } = bridge;

  const inRun = gameState?.inRun ?? false;
  const partyLevel = gameState?.partyLevel ?? 0;
  const phase = gameState?.phase ?? null;

  let statusColor: string;
  let StatusIcon: typeof Plug;
  let label: string;
  let detail: string;

  if (!connected) {
    statusColor = 'text-zinc-500';
    StatusIcon = Unplug;
    label = 'Plugin nicht verbunden';
    detail = 'BepInEx-Plugin ist nicht aktiv oder Spiel laeuft nicht.';
  } else if (!inRun) {
    statusColor = 'text-amber-400';
    StatusIcon = Plug;
    label = 'Verbunden';
    detail = 'Plugin verbunden, aber kein Run aktiv.';
  } else {
    statusColor = 'text-emerald-400';
    StatusIcon = PlugZap;
    label = 'Live \u00b7 Lv ' + partyLevel;
    detail = phase ? 'Phase: ' + phase : 'Run aktiv';
  }

  const age = lastUpdate ? Math.round((Date.now() - lastUpdate) / 1000) : null;
  const ageLabel = age !== null ? ' \u00b7 vor ' + age + 's' : '';

  return (
    <div
      className="group relative inline-flex items-center gap-1.5"
      title={detail + ageLabel}
    >
      <StatusIcon size={14} className={statusColor} aria-hidden="true" />
      <span className={'text-xs font-medium ' + statusColor}>{label}</span>

      <div
        role="tooltip"
        className={[
          'pointer-events-none absolute bottom-full left-1/2 z-50 mb-2',
          '-translate-x-1/2 whitespace-nowrap rounded bg-zinc-900 px-2.5 py-1.5',
          'text-xs text-zinc-200 opacity-0 shadow-lg transition-opacity',
          'group-hover:opacity-100',
        ].join(' ')}
      >
        {detail}
        {ageLabel && <span className="text-zinc-400">{ageLabel}</span>}
      </div>
    </div>
  );
}