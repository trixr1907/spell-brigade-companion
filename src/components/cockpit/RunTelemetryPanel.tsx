import { useMemo } from 'react';
import type { PlayerState } from '../../types/protocol';
import type { RunAggregate } from '../../lib/runTelemetry';
import {
  UNKNOWN_SPELL,
  friendlyFireEntries,
  partyDps,
  runDurationSec,
} from '../../lib/runTelemetry';
import { formatDuration } from '../../lib/debriefStore';

/** Feste Elementar-Farbcodes. Kombinationen erhalten die Farbe ihres ersten Basiselements. */
const BASE_COLORS: ReadonlyArray<readonly [string, string]> = [
  ['Fire', '#FF5A1F'],
  ['Ice', '#38BDF8'],
  ['Lightning', '#FACC15'],
  ['Acid', '#84CC16'],
  ['Dark', '#A855F7'],
];
const NEUTRAL = '#8E9AB0';
const LINE = '1px solid #1E2636';

function elementColor(el: string | undefined): string {
  if (!el) return NEUTRAL;
  for (const [name, color] of BASE_COLORS) {
    if (el.startsWith(name)) return color;
  }
  return NEUTRAL;
}

function fmtAmount(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 1_000) return (n / 1_000).toFixed(1) + 'k';
  return String(Math.round(n));
}

/**
 * Anteil am Gegnerschaden. Gibt es Treffer ohne Sensorwert, ist der Anteil nur eine
 * Untergrenze ("≥") bzw. "n. v.", wenn gar kein Wert vorliegt. Es wird nichts geschätzt.
 */
function ShareCell({
  label,
  amount,
  total,
  unavailable,
  color,
}: {
  label: string;
  amount: number;
  total: number;
  unavailable: number;
  color: string;
}) {
  let text: string;
  if (total > 0 && amount > 0) {
    const pct = Math.round((amount / total) * 100);
    text = unavailable > 0 ? `≥${pct}%` : `${pct}%`;
  } else {
    text = unavailable > 0 ? 'n. v.' : '0%';
  }
  return (
    <div
      className="flex-1 flex flex-col gap-0.5 px-2 py-1"
      title={unavailable > 0 ? `${unavailable} Treffer ohne Sensorwert` : undefined}
    >
      <span className="text-[9px] uppercase tracking-wider text-slate-500">{label}</span>
      <span className="text-xs font-bold tabular-nums" style={{ color }}>
        {text}
      </span>
    </div>
  );
}

export interface RunTelemetryPanelProps {
  agg: RunAggregate;
  players: Readonly<Record<string, PlayerState>>;
  maxSpells?: number;
  maxFriendlyFire?: number;
}

/** Run-Telemetrie: Gesamtschaden, DoT-/Boss-Anteil, Spell-Split und Friendly-Fire-Autopsie. */
export function RunTelemetryPanel({
  agg,
  players,
  maxSpells = 5,
  maxFriendlyFire = 5,
}: RunTelemetryPanelProps) {
  const spells = useMemo(
    () =>
      Object.entries(agg.damageBySpell)
        .sort((a, b) => b[1] - a[1])
        .slice(0, maxSpells),
    [agg.damageBySpell, maxSpells],
  );
  const ff = useMemo(
    () => friendlyFireEntries(agg).slice(0, maxFriendlyFire),
    [agg, maxFriendlyFire],
  );

  if (agg.events === 0) return null;

  const nameOf = (id: string): string => players[id]?.name ?? `#${id}`;
  const topSpell = spells[0]?.[1] ?? 0;

  return (
    <div
      className="mx-3 flex flex-col rounded flex-shrink-0"
      style={{ background: '#0D111A', border: LINE }}
    >
      {/* Kopfzeile */}
      <div className="flex items-baseline gap-3 px-2 py-1.5" style={{ borderBottom: LINE }}>
        <span className="text-[9px] uppercase tracking-wider text-slate-500">Run</span>
        <span className="text-xs tabular-nums text-slate-300">
          {formatDuration(runDurationSec(agg))}
        </span>
        <div className="flex-1" />
        <span className="text-xs font-bold tabular-nums text-slate-200">
          {fmtAmount(agg.totalDamage)}
        </span>
        <span className="text-[10px] tabular-nums text-slate-400">
          Ø {fmtAmount(partyDps(agg))} DPS
        </span>
      </div>

      {/* Anteile */}
      <div className="flex divide-x divide-[#1E2636]" style={{ borderBottom: LINE }}>
        <ShareCell
          label="DoT"
          amount={agg.dotDamage}
          total={agg.totalDamage}
          unavailable={agg.dotUnavailable}
          color="#84CC16"
        />
        <ShareCell
          label="Boss"
          amount={agg.bossDamage}
          total={agg.totalDamage}
          unavailable={agg.bossUnavailable}
          color="#FF5A1F"
        />
        <div className="flex-1 flex flex-col gap-0.5 px-2 py-1">
          <span className="text-[9px] uppercase tracking-wider text-slate-500">Friendly Fire</span>
          <span
            className={`text-xs font-bold tabular-nums ${
              agg.friendlyFireTotal > 0 ? 'text-red-400' : 'text-slate-500'
            }`}
          >
            {fmtAmount(agg.friendlyFireTotal)}
          </span>
        </div>
      </div>

      {/* Spell-Split */}
      {spells.length > 0 && (
        <ul className="flex flex-col gap-1 px-2 py-1.5">
          {spells.map(([spell, amount]) => (
            <li key={spell} className="flex items-center gap-2 text-[10px]">
              <span
                className={`w-24 truncate ${spell === UNKNOWN_SPELL ? 'italic text-slate-500' : 'text-slate-300'}`}
                title={spell === UNKNOWN_SPELL ? 'Spell vom Sensor nicht gemeldet' : spell}
              >
                {spell === UNKNOWN_SPELL ? 'unbekannt' : spell}
              </span>
              <div className="flex-1 h-1 rounded-full overflow-hidden" style={{ background: '#1E2636' }}>
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${topSpell > 0 ? Math.max(2, Math.round((amount / topSpell) * 100)) : 0}%`,
                    background: '#64748B',
                  }}
                />
              </div>
              <span className="w-12 text-right tabular-nums text-slate-400">
                {agg.totalDamage > 0 ? `${Math.round((amount / agg.totalDamage) * 100)}%` : '0%'}
              </span>
            </li>
          ))}
        </ul>
      )}

      {/* Friendly-Fire-Autopsie */}
      {ff.length > 0 && (
        <ul className="flex flex-col gap-0.5 px-2 py-1.5" style={{ borderTop: LINE }}>
          {ff.map((e) => {
            const c = elementColor(e.spellElement);
            return (
              <li
                key={`${e.sourceId}|${e.targetId}|${e.spellElement ?? ''}`}
                className="flex items-center gap-1.5 text-[10px]"
              >
                <span className="truncate text-slate-300">{nameOf(e.sourceId)}</span>
                <span className="text-slate-600">→</span>
                <span className="truncate text-slate-300">{nameOf(e.targetId)}</span>
                {e.spellElement && (
                  <span
                    className="font-mono px-1 rounded"
                    style={{ color: c, border: `1px solid ${c}40`, backgroundColor: `${c}12` }}
                  >
                    {e.spellElement.toUpperCase().slice(0, 3)}
                  </span>
                )}
                <div className="flex-1" />
                <span className="tabular-nums text-red-400">{fmtAmount(e.amount)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}