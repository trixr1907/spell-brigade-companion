import { useRef, useEffect, useMemo } from 'react';
import type { LiveState, StampedCombatEvent } from '../../lib/liveStore';
import type { PlayerState, Entity, ElementType } from '../../types/protocol';
import {
  buildSparklineBuckets,
  computeDpsWindow,
  recentFriendlyFire,
  maybeValue,
} from '../../lib/cockpitStore';
import { RadarCanvas, RadarLegend } from './RadarCanvas';
import { RunTelemetryPanel } from './RunTelemetryPanel';
import type { RunAggregate } from '../../lib/runTelemetry';

interface CombatViewProps {
  live: LiveState;
  /** Run-Aggregation aus useBridge; ohne Wert wird das Telemetrie-Panel nicht angezeigt. */
  run?: RunAggregate;
}

const EL_COLORS: Partial<Record<string, string>> = {
  fire:            '#FF5A1F',
  firedouble:      '#FF5A1F',
  ice:             '#38BDF8',
  icedouble:       '#38BDF8',
  lightning:       '#FACC15',
  lightningdouble: '#FACC15',
  acid:            '#84CC16',
  aciddouble:      '#84CC16',
  dark:            '#A855F7',
  darkdouble:      '#A855F7',
  firelightning:   '#FF8C00',
  fireice:         '#BB99FF',
  acidfire:        '#B5CC16',
  acidlightning:   '#C4E815',
  acidice:         '#6EE7B7',
  icelightning:    '#93C5FD',
  darkfire:        '#D946EF',
  darklightning:   '#C084FC',
};

function elColor(el: ElementType | undefined | null): string {
  if (!el || el === 'None') return '#8E9AB0';
  return EL_COLORS[el.toLowerCase()] ?? '#8E9AB0';
}

function playerColor(p: PlayerState): string {
  if (p.color && /^#[0-9a-fA-F]{6}$/.test(p.color)) return p.color;
  return '#8E9AB0';
}

function PlayerRow({ player }: { player: PlayerState }) {
  const isDown = player.status === 'Down';
  const isRespawning = player.status === 'Respawning';
  const color = playerColor(player);

  const spellElements: ElementType[] = [];
  if (player.spells) {
    for (const sp of player.spells) {
      if (sp.element && sp.element !== 'None' && !spellElements.includes(sp.element)) {
        spellElements.push(sp.element);
      }
    }
  }

  return (
    <div
      className={`flex items-center gap-2 px-2 py-1 rounded border ${
        isDown
          ? 'border-red-700/60 bg-red-900/20'
          : isRespawning
            ? 'border-yellow-500/40 bg-yellow-900/10'
            : 'border-white/5 bg-white/[0.03]'
      }`}
    >
      <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: color }} />
      <span
        className={`flex-1 truncate text-xs font-medium ${isDown ? 'text-red-400' : 'text-slate-200'}`}
        title={player.name ?? player.id}
      >
        {player.name ?? player.id}
      </span>
      {spellElements.slice(0, 3).map((el) => {
        const c = elColor(el);
        return (
          <span
            key={el}
            className="text-[9px] font-mono px-1 rounded"
            style={{ color: c, border: `1px solid ${c}40`, backgroundColor: `${c}12` }}
          >
            {el.toUpperCase().slice(0, 3)}
          </span>
        );
      })}
      {isDown && <span className="text-[9px] font-bold text-red-400 ml-1">DOWN</span>}
      {isRespawning && <span className="text-[9px] font-bold text-yellow-400 ml-1">RESP</span>}
      {player.revivesPerformed != null && player.revivesPerformed > 0 && (
        <span className="text-[9px] text-slate-400 tabular-nums">↑{player.revivesPerformed}</span>
      )}
    </div>
  );
}

function Sparkline({
  buckets,
  width = 120,
  height = 32,
  color = '#38BDF8',
}: {
  buckets: Float32Array;
  width?: number;
  height?: number;
  color?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    // Sicheres Maximum ohne Spread (noUncheckedIndexedAccess-kompatibel)
    let max = 1;
    for (let i = 0; i < buckets.length; i++) {
      const v = buckets[i] ?? 0;
      if (v > max) max = v;
    }

    const n = buckets.length;
    const barW = width / n;

    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, color + 'CC');
    grad.addColorStop(1, color + '22');
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let i = 0; i < n; i++) {
      const h = ((buckets[i] ?? 0) / max) * (height - 2);
      ctx.lineTo(i * barW, height - h);
      ctx.lineTo((i + 1) * barW, height - h);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const h = ((buckets[i] ?? 0) / max) * (height - 2);
      if (i === 0) ctx.moveTo(0, height - h);
      else ctx.lineTo(i * barW, height - h);
    }
    ctx.stroke();
  }, [buckets, width, height, color]);

  return <canvas ref={canvasRef} style={{ imageRendering: 'pixelated' }} />;
}

function countEntities(entities: Record<string, Entity>, kind: string): number {
  let n = 0;
  for (const e of Object.values(entities)) {
    if (e.kind === kind) n++;
  }
  return n;
}

function fmt(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 10_000) return (n / 1_000).toFixed(1) + 'k';
  if (n >= 1_000) return (n / 1_000).toFixed(1) + 'k';
  return String(Math.round(n));
}

function Chip({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div
      className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] tabular-nums font-bold"
      style={{ color, border: `1px solid ${color}40`, background: `${color}12` }}
    >
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}

export function CombatView({ live, run }: CombatViewProps) {
  const players = Object.values(live.players);
  const sparkBuckets = useMemo(() => buildSparklineBuckets(live, 10, 20), [live]);
  const dpsWin = useMemo(() => computeDpsWindow(live, 10), [live]);
  const ffEvents = useMemo(() => recentFriendlyFire(live.recentCombat), [live.recentCombat]);

  const scrollCount = useMemo(() => countEntities(live.entities, 'scroll'), [live.entities]);
  const potionCount = useMemo(() => countEntities(live.entities, 'potion'), [live.entities]);
  const magnetCount = useMemo(() => countEntities(live.entities, 'magnet'), [live.entities]);

  const bossEntities = useMemo(
    () => Object.values(live.entities).filter((e) => e.kind === 'boss'),
    [live.entities],
  );

  // wave/partyLevel sind Maybe<number>|null → nur number-Werte anzeigen
  const wave = maybeValue(live.wave);
  const partyLevel = maybeValue(live.partyLevel);

  const hasPositions = useMemo(
    () =>
      Object.values(live.players).some((p) => maybeValue(p.pos) !== null) ||
      Object.keys(live.entities).length > 0,
    [live.players, live.entities],
  );

  return (
    <div
      className="flex flex-col gap-2 h-full overflow-y-auto"
      style={{ background: '#07090E', color: '#D1D9E6' }}
    >
      {/* Taktik-Radar */}
      {hasPositions && (
        <div
          className="mx-3 mt-2 rounded overflow-hidden flex-shrink-0"
          style={{ border: '1px solid #1E2636' }}
        >
          <RadarCanvas live={live} width={240} height={200} className="w-full" />
          <RadarLegend />
        </div>
      )}

      {/* Topbar */}
      <div
        className="flex items-center gap-3 px-3 py-2 flex-shrink-0"
        style={{ borderBottom: '1px solid #1E2636' }}
      >
        {wave != null ? (
          <span className="text-xs font-bold text-slate-200 tabular-nums">Wave {wave}</span>
        ) : (
          <span className="text-xs text-slate-500">Wave —</span>
        )}
        {partyLevel != null && (
          <span className="text-xs text-slate-400 tabular-nums">Lvl {partyLevel}</span>
        )}
        <div className="flex-1" />
        {scrollCount > 0 && <Chip label="📜" value={scrollCount} color="#38BDF8" />}
        {potionCount > 0 && <Chip label="🧪" value={potionCount} color="#84CC16" />}
        {magnetCount > 0 && <Chip label="🧲" value={magnetCount} color="#FACC15" />}
      </div>

      {/* Boss-Bar */}
      {bossEntities.map((boss) => (
        <div key={boss.id} className="mx-3 flex flex-col gap-1 flex-shrink-0">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-red-400 tracking-widest uppercase">Boss</span>
            {boss.hpFraction != null && (
              <span className="text-[10px] tabular-nums text-red-300">
                {Math.round(boss.hpFraction * 100)}%
              </span>
            )}
          </div>
          {boss.hpFraction != null && (
            <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ background: '#1E2636' }}>
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.round(boss.hpFraction * 100)}%`,
                  background: 'linear-gradient(90deg, #FF5A1F, #A855F7)',
                }}
              />
            </div>
          )}
        </div>
      ))}

      {/* DPS Sparkline */}
      <div
        className="mx-3 flex items-end gap-3 px-2 py-2 rounded flex-shrink-0"
        style={{ background: '#0D111A', border: '1px solid #1E2636' }}
      >
        <div className="flex flex-col gap-0.5">
          <span className="text-[9px] text-slate-500 uppercase tracking-wider">10s DPS</span>
          <span className="text-sm font-bold tabular-nums text-sky-300">
            {dpsWin ? fmt(dpsWin.dps) : '—'}
          </span>
          <span className="text-[9px] text-slate-500 tabular-nums">
            {dpsWin ? fmt(dpsWin.totalDamage) + ' tot' : ''}
          </span>
        </div>
        <div className="flex-1 flex justify-end">
          <Sparkline buckets={sparkBuckets} width={120} height={32} color="#38BDF8" />
        </div>
      </div>

      {/* Party-Status */}
      <div className="mx-3 flex flex-col gap-1 flex-shrink-0">
        <span
          className="text-[9px] uppercase tracking-wider text-slate-500 pb-0.5"
          style={{ borderBottom: '1px solid #1E2636' }}
        >
          Squad ({players.length})
        </span>
        {players.length === 0 ? (
          <span className="text-xs text-slate-600 italic">Keine Spieler gemeldet</span>
        ) : (
          players.map((p) => <PlayerRow key={p.id} player={p} />)
        )}
      </div>

      {/* Run-Telemetrie */}
      {run && <RunTelemetryPanel agg={run} players={live.players} />}

      {/* Friendly Fire */}
      {ffEvents.length > 0 && (
        <div
          className="mx-3 px-2 py-1.5 rounded flex-shrink-0"
          style={{ background: '#1A0A0A', border: '1px solid #7f1d1d44' }}
        >
          <span className="text-[9px] uppercase tracking-wider text-red-400 block mb-1">
            Friendly Fire
          </span>
          {ffEvents.map((ev: StampedCombatEvent) => (
            <div key={ev.seq} className="flex items-center gap-1 text-[10px] text-red-300 tabular-nums">
              <span className="text-slate-400">{ev.data.sourceId.slice(0, 8)}</span>
              <span className="text-slate-600">→</span>
              <span>{ev.data.targetId?.slice(0, 8) ?? '?'}</span>
              <span className="ml-auto text-red-400">{fmt(ev.data.amount)}</span>
            </div>
          ))}
        </div>
      )}

      <div className="flex-1" />

      {/* Quest-Streifen */}
      {live.lastLifecycle && (
        <div
          className="mx-3 mb-2 px-2 py-1 rounded flex items-center gap-2 flex-shrink-0"
          style={{ background: '#0D111A', border: '1px solid #1E2636' }}
        >
          <span className="text-[9px] text-slate-500 uppercase tracking-wider">Event</span>
          <span className="text-[10px] text-slate-300 font-mono">{live.lastLifecycle.data.event}</span>
          {typeof live.lastLifecycle.data.wave === 'number' && (
            <span className="text-[10px] text-slate-400 tabular-nums">
              W{live.lastLifecycle.data.wave}
            </span>
          )}
        </div>
      )}
    </div>
  );
}