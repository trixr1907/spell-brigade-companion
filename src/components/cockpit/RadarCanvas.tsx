/**
 * 60-FPS HTML5-Canvas Taktik-Arena-Radar.
 *
 * - Rendert Spieler, Entities (Scrolls, Potions, Magnete, Artefakte, ReviveCores,
 *   FriendlyFireZones, Bosses) und Objectives auf einem Canvas.
 * - Arena-Bounds werden aus den tatsächlichen Positionen auto-gefittet (kein hardcodierter Wert).
 * - Client-Side-Interpolation: Zwischen zwei Ticks (5–10 Hz) wird linear interpoliert
 *   damit das Rendering auf 60 FPS läuft ohne auf den nächsten Tick warten zu müssen.
 * - Offscreen-Scrolls: außerhalb des Bounds-Rects werden als Richtungspfeile an der Radargrenze
 *   mit Zähler angezeigt.
 */

import { useRef, useEffect, useCallback } from 'react';
import type { LiveState } from '../../lib/liveStore';
import type { Entity, PlayerState, Vec2, EntityKind } from '../../types/protocol';
import { maybeValue } from '../../lib/cockpitStore';

interface RadarCanvasProps {
  live: LiveState;
  width?: number;
  height?: number;
  className?: string;
}

/* ------------------------------------------------------------------ */
/* Farbkonstanten                                                      */
/* ------------------------------------------------------------------ */

const ENTITY_COLORS: Record<EntityKind | string, string> = {
  scroll:             '#38BDF8',
  potion:             '#84CC16',
  magnet:             '#FACC15',
  artifact:           '#A855F7',
  boss:               '#FF5A1F',
  objective:          '#E2E8F0',
  revive_core:        '#22C55E',
  friendly_fire_zone: '#FF003380',
  enemy:              '#EF4444',
};

const PLAYER_FALLBACK = '#94A3B8';
const PADDING = 24; // px Radar-Innenrand
const INTERP_BUDGET_MS = 200; // Interpolations-Fenster (entspricht ~10 Hz tick)

/* ------------------------------------------------------------------ */
/* Auto-Fit Bounds                                                     */
/* ------------------------------------------------------------------ */

interface Bounds {
  minX: number; minY: number;
  maxX: number; maxY: number;
}

function computeBounds(
  players: PlayerState[],
  entities: Entity[],
): Bounds | null {
  const xs: number[] = [];
  const ys: number[] = [];

  for (const p of players) {
    const pos = maybeValue(p.pos);
    if (pos) { xs.push(pos.x); ys.push(pos.y); }
  }
  for (const e of entities) {
    xs.push(e.pos.x); ys.push(e.pos.y);
  }

  if (xs.length === 0) return null;

  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const maxX = Math.max(...xs);
  const maxY = Math.max(...ys);

  // Mindest-Ausdehnung damit ein einzelner Punkt nicht die Arena auf 0 zusammenzieht
  const span = Math.max(maxX - minX, maxY - minY, 20);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const half = span / 2 * 1.15; // 15% Puffer

  return { minX: cx - half, minY: cy - half, maxX: cx + half, maxY: cy + half };
}

/* ------------------------------------------------------------------ */
/* Koordinaten-Mapping                                                 */
/* ------------------------------------------------------------------ */

function toCanvas(
  world: Vec2,
  bounds: Bounds,
  cw: number,
  ch: number,
): Vec2 {
  const rx = (world.x - bounds.minX) / (bounds.maxX - bounds.minX);
  const ry = (world.y - bounds.minY) / (bounds.maxY - bounds.minY);
  return {
    x: PADDING + rx * (cw - PADDING * 2),
    y: PADDING + ry * (ch - PADDING * 2),
  };
}

function isInsidePadded(cp: Vec2, cw: number, ch: number): boolean {
  return (
    cp.x >= PADDING && cp.x <= cw - PADDING &&
    cp.y >= PADDING && cp.y <= ch - PADDING
  );
}

/* ------------------------------------------------------------------ */
/* Interpolation                                                       */
/* ------------------------------------------------------------------ */

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * Math.min(1, Math.max(0, t));
}

function interpPos(from: Vec2, to: Vec2, alpha: number): Vec2 {
  return { x: lerp(from.x, to.x, alpha), y: lerp(from.y, to.y, alpha) };
}

/* ------------------------------------------------------------------ */
/* Render-Primitives                                                   */
/* ------------------------------------------------------------------ */

function drawCircle(
  ctx: CanvasRenderingContext2D,
  pos: Vec2,
  radius: number,
  fill: string,
  stroke?: string,
  strokeW = 1,
) {
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = strokeW;
    ctx.stroke();
  }
}

function drawLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  pos: Vec2,
  color: string,
  fontSize = 9,
) {
  ctx.font = `${fontSize}px "SF Mono", "Cascadia Code", monospace`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(text, pos.x, pos.y + 5);
}

function drawOffscreenArrow(
  ctx: CanvasRenderingContext2D,
  worldPos: Vec2,
  bounds: Bounds,
  cw: number,
  ch: number,
  color: string,
) {
  // Richtungsvektor vom Mittelpunkt der Bounds zur Entity
  const bcx = (bounds.minX + bounds.maxX) / 2;
  const bcy = (bounds.minY + bounds.maxY) / 2;
  const dx = worldPos.x - bcx;
  const dy = worldPos.y - bcy;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len === 0) return;

  const nx = dx / len;
  const ny = dy / len;

  // Clamp an Radar-Rand
  const margin = PADDING - 4;
  const radarW = cw - margin * 2;
  const radarH = ch - margin * 2;
  const tX = radarW / 2 / Math.abs(nx || 1e-9);
  const tY = radarH / 2 / Math.abs(ny || 1e-9);
  const t = Math.min(tX, tY) * 0.95;

  const ax = cw / 2 + nx * t;
  const ay = ch / 2 + ny * t;

  const arrowSize = 5;
  const angle = Math.atan2(ny, nx);

  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(arrowSize, 0);
  ctx.lineTo(-arrowSize, -arrowSize * 0.6);
  ctx.lineTo(-arrowSize, arrowSize * 0.6);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Render-Funktion                                                     */
/* ------------------------------------------------------------------ */

interface RenderState {
  players: PlayerState[];
  entities: Entity[];
  prevPositions: Map<string, Vec2>;
  tickTime: number;
}

function renderFrame(
  ctx: CanvasRenderingContext2D,
  cw: number,
  ch: number,
  state: RenderState,
  now: number,
) {
  ctx.clearRect(0, 0, cw, ch);

  // Hintergrund
  ctx.fillStyle = '#07090E';
  ctx.fillRect(0, 0, cw, ch);

  const { players, entities, prevPositions, tickTime } = state;
  const alpha = Math.min(1, (now - tickTime) / INTERP_BUDGET_MS);

  // Bounds berechnen
  const bounds = computeBounds(players, entities);
  if (!bounds) {
    // Kein Daten → Platzhalter
    ctx.fillStyle = '#1E2636';
    ctx.fillRect(PADDING, PADDING, cw - PADDING * 2, ch - PADDING * 2);
    ctx.font = '10px monospace';
    ctx.fillStyle = '#4B5563';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Keine Positionsdaten', cw / 2, ch / 2);
    return;
  }

  // Radar-Hintergrundrechteck
  ctx.fillStyle = '#0D111A';
  ctx.strokeStyle = '#1E2636';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.rect(PADDING, PADDING, cw - PADDING * 2, ch - PADDING * 2);
  ctx.fill();
  ctx.stroke();

  // Gitternetz (3×3)
  ctx.strokeStyle = '#1E263620';
  ctx.lineWidth = 0.5;
  for (let i = 1; i < 3; i++) {
    const x = PADDING + (i / 3) * (cw - PADDING * 2);
    const y = PADDING + (i / 3) * (ch - PADDING * 2);
    ctx.beginPath(); ctx.moveTo(x, PADDING); ctx.lineTo(x, ch - PADDING); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(PADDING, y); ctx.lineTo(cw - PADDING, y); ctx.stroke();
  }

  // Offscreen-Scrolls tracken
  let offscreenScrollCount = 0;
  const offscreenScrollPositions: Vec2[] = [];

  // Entities rendern
  for (const entity of entities) {
    const cp = toCanvas(entity.pos, bounds, cw, ch);
    const color = ENTITY_COLORS[entity.kind] ?? '#8E9AB0';

    if (!isInsidePadded(cp, cw, ch)) {
      if (entity.kind === 'scroll') {
        offscreenScrollCount++;
        offscreenScrollPositions.push(entity.pos);
      }
      continue;
    }

    const r = entity.kind === 'boss' ? 8 : entity.kind === 'friendly_fire_zone' ? (entity.radius ?? 15) * 0.5 : 4;

    if (entity.kind === 'friendly_fire_zone') {
      ctx.beginPath();
      ctx.arc(cp.x, cp.y, r, 0, Math.PI * 2);
      ctx.fillStyle = '#FF003318';
      ctx.strokeStyle = '#FF003366';
      ctx.lineWidth = 1;
      ctx.fill();
      ctx.stroke();
    } else if (entity.kind === 'revive_core') {
      drawCircle(ctx, cp, r, color + '40', color, 1.5);
      // Kreuz-Symbol
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(cp.x - 3, cp.y); ctx.lineTo(cp.x + 3, cp.y); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cp.x, cp.y - 3); ctx.lineTo(cp.x, cp.y + 3); ctx.stroke();
    } else if (entity.kind === 'boss') {
      drawCircle(ctx, cp, r, '#FF5A1F20', '#FF5A1F', 2);
      // Boss-HP-Balken
      if (entity.hpFraction != null) {
        const bw = 20;
        const bh = 3;
        ctx.fillStyle = '#1E2636';
        ctx.fillRect(cp.x - bw / 2, cp.y + r + 2, bw, bh);
        ctx.fillStyle = '#FF5A1F';
        ctx.fillRect(cp.x - bw / 2, cp.y + r + 2, bw * entity.hpFraction, bh);
      }
    } else {
      drawCircle(ctx, cp, r, color + '40', color, 1);
      // Kleine Kategorie-Icons als Text
      const icon: Partial<Record<EntityKind, string>> = {
        scroll: 'S', potion: 'P', magnet: 'M', artifact: 'A', objective: 'O',
      };
      const lbl = icon[entity.kind];
      if (lbl) {
        ctx.font = 'bold 7px monospace';
        ctx.fillStyle = color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(lbl, cp.x, cp.y);
      }
    }
  }

  // Offscreen-Scroll-Pfeile
  if (offscreenScrollCount > 0) {
    for (const pos of offscreenScrollPositions) {
      drawOffscreenArrow(ctx, pos, bounds, cw, ch, ENTITY_COLORS['scroll'] ?? '#38BDF8');
    }
    // Zähler oben links
    ctx.font = 'bold 10px monospace';
    ctx.fillStyle = ENTITY_COLORS['scroll'] ?? '#38BDF8';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`+${offscreenScrollCount} Scroll${offscreenScrollCount > 1 ? 's' : ''}`, PADDING + 4, PADDING + 4);
  }

  // Spieler rendern (mit Interpolation)
  for (const player of players) {
    const rawPos = maybeValue(player.pos);
    if (!rawPos) continue;

    const prevPos = prevPositions.get(player.id) ?? rawPos;
    const pos = interpPos(prevPos, rawPos, alpha);
    const cp = toCanvas(pos, bounds, cw, ch);

    const isDown = player.status === 'Down';
    const isRespawning = player.status === 'Respawning';
    const color = player.color && /^#[0-9a-fA-F]{6}$/.test(player.color)
      ? player.color
      : PLAYER_FALLBACK;

    if (isDown) {
      // Kreuz für toten Spieler
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 2;
      const s = 5;
      ctx.beginPath(); ctx.moveTo(cp.x - s, cp.y - s); ctx.lineTo(cp.x + s, cp.y + s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cp.x + s, cp.y - s); ctx.lineTo(cp.x - s, cp.y + s); ctx.stroke();
    } else if (isRespawning) {
      drawCircle(ctx, cp, 5, '#000000', '#FACC15', 1.5);
    } else {
      drawCircle(ctx, cp, 5, color, '#ffffff44', 1);
    }

    // Name-Label
    if (player.name) {
      drawLabel(ctx, player.name.slice(0, 8), { x: cp.x, y: cp.y + 7 }, isDown ? '#EF4444' : '#94A3B8', 8);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Komponente                                                          */
/* ------------------------------------------------------------------ */

export function RadarCanvas({ live, width = 240, height = 220, className = '' }: RadarCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number>(0);
  const stateRef = useRef<RenderState>({
    players: [],
    entities: [],
    prevPositions: new Map(),
    tickTime: performance.now(),
  });

  // Wenn sich live ändert → Prev-Positionen aktualisieren und neuen Tick-Zeitpunkt merken
  useEffect(() => {
    const prev = new Map<string, Vec2>();
    // Alte aktuelle Positionen als prev übernehmen
    for (const p of stateRef.current.players) {
      const pos = maybeValue(p.pos);
      if (pos) prev.set(p.id, pos);
    }

    stateRef.current = {
      players: Object.values(live.players),
      entities: Object.values(live.entities),
      prevPositions: prev,
      tickTime: performance.now(),
    };
  }, [live]);

  const startLoop = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const cw = width;
    const ch = height;

    if (canvas.width !== cw * dpr || canvas.height !== ch * dpr) {
      canvas.width = cw * dpr;
      canvas.height = ch * dpr;
      canvas.style.width = `${cw}px`;
      canvas.style.height = `${ch}px`;
      ctx.scale(dpr, dpr);
    }

    const loop = () => {
      renderFrame(ctx, cw, ch, stateRef.current, performance.now());
      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
  }, [width, height]);

  useEffect(() => {
    startLoop();
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [startLoop]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ display: 'block', imageRendering: 'auto' }}
      aria-label="Taktik-Radar"
      role="img"
    />
  );
}

/* ------------------------------------------------------------------ */
/* Mini-Legende                                                        */
/* ------------------------------------------------------------------ */

export function RadarLegend() {
  const items: { kind: EntityKind | 'player'; label: string; color: string }[] = [
    { kind: 'player',       label: 'Spieler',      color: PLAYER_FALLBACK },
    { kind: 'scroll',       label: 'Scroll',       color: ENTITY_COLORS['scroll']       ?? '#8E9AB0' },
    { kind: 'potion',       label: 'Potion',       color: ENTITY_COLORS['potion']       ?? '#8E9AB0' },
    { kind: 'magnet',       label: 'Magnet',       color: ENTITY_COLORS['magnet']       ?? '#8E9AB0' },
    { kind: 'revive_core',  label: 'Revive Core',  color: ENTITY_COLORS['revive_core']  ?? '#8E9AB0' },
    { kind: 'boss',         label: 'Boss',         color: ENTITY_COLORS['boss']         ?? '#8E9AB0' },
    { kind: 'artifact',     label: 'Artefakt',     color: ENTITY_COLORS['artifact']     ?? '#8E9AB0' },
    { kind: 'enemy',        label: 'Gegner',       color: ENTITY_COLORS['enemy']        ?? '#8E9AB0' },
  ];

  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1 px-2 pb-1">
      {items.map(({ kind, label, color }) => (
        <div key={kind} className="flex items-center gap-1">
          <span
            className="w-2 h-2 rounded-full inline-block flex-shrink-0"
            style={{ background: color, border: `1px solid ${color}80` }}
          />
          <span className="text-[9px] text-slate-500">{label}</span>
        </div>
      ))}
    </div>
  );
}