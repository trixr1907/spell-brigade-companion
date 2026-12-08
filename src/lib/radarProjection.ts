/**
 * Welt-zu-Canvas-Projektion fuer das Taktik-Radar.
 *
 * Weltkoordinaten kommen unveraendert aus dem Protokoll: x = Unity pos.x, y = Unity pos.z.
 * Canvas-y waechst nach unten, deshalb wird die Y-Achse hier invertiert:
 * Unity +X zeigt nach rechts, Unity +Z (Norden) zeigt nach oben.
 * Punkte und Offscreen-Pfeile nutzen beide diese Projektion.
 */

import type { Vec2 } from '../types/protocol';

/** Innenrand des Radars in px. */
export const RADAR_PADDING = 24;

export interface Bounds {
  minX: number; minY: number;
  maxX: number; maxY: number;
}

export interface ArrowPlacement {
  /** Canvas-Position der Pfeilspitze in px. */
  x: number;
  y: number;
  /** Drehwinkel im Canvas-System (Radiant, 0 = rechts, -PI/2 = oben). */
  angle: number;
}

function ratio(value: number, min: number, max: number): number {
  const span = max - min;
  if (!Number.isFinite(span) || span === 0) return 0.5;
  return (value - min) / span;
}

/** Projiziert eine Weltposition auf das Canvas (+Z nach oben, +X nach rechts). */
export function worldToCanvas(
  world: Vec2,
  bounds: Bounds,
  cw: number,
  ch: number,
  padding: number = RADAR_PADDING,
): Vec2 {
  const rx = ratio(world.x, bounds.minX, bounds.maxX);
  const ry = ratio(world.y, bounds.minY, bounds.maxY);
  return {
    x: padding + rx * (cw - padding * 2),
    y: padding + (1 - ry) * (ch - padding * 2),
  };
}

/**
 * Position und Winkel eines Offscreen-Pfeils am Radarrand. Die Richtung kommt aus dem
 * Weltvektor vom Bounds-Mittelpunkt zur Entity und wird wie in worldToCanvas gespiegelt.
 * Liefert null, wenn die Entity genau im Mittelpunkt liegt.
 */
export function offscreenArrowPlacement(
  world: Vec2,
  bounds: Bounds,
  cw: number,
  ch: number,
  padding: number = RADAR_PADDING,
): ArrowPlacement | null {
  const bcx = (bounds.minX + bounds.maxX) / 2;
  const bcy = (bounds.minY + bounds.maxY) / 2;
  const dx = world.x - bcx;
  const dy = world.y - bcy;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (!Number.isFinite(len) || len === 0) return null;

  // Bildschirmrichtung: x unveraendert, y invertiert (Welt +Z = Canvas nach oben).
  const sx = dx / len;
  const sy = -dy / len;

  const margin = padding - 4;
  const radarW = cw - margin * 2;
  const radarH = ch - margin * 2;
  const tX = radarW / 2 / Math.abs(sx || 1e-9);
  const tY = radarH / 2 / Math.abs(sy || 1e-9);
  const t = Math.min(tX, tY) * 0.95;

  return {
    x: cw / 2 + sx * t,
    y: ch / 2 + sy * t,
    angle: Math.atan2(sy, sx),
  };
}