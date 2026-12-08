/**
 * Cockpit-Kontext-Ableitung aus LiveState.
 * Rein funktional, kein React, kein Tauri – deterministisch testbar.
 */

import type { LiveState, DraftData, StampedCombatEvent } from './liveStore';
import type { Unavailable } from '../types/protocol';

/** Welcher Screen soll die Cockpit-Shell zeigen? */
export type CockpitContext = 'WAITING' | 'COMBAT' | 'DRAFT' | 'PREP_DEBRIEF';

export function isUnavailable(v: unknown): v is Unavailable {
  return (
    typeof v === 'object' &&
    v !== null &&
    'status' in v &&
    ((v as Unavailable).status === 'unavailable' || (v as Unavailable).status === 'host-only')
  );
}

/** Prüft ob ein Maybe<boolean> truthy ist (nicht Unavailable und nicht false). */
export function maybeTrue(v: unknown): boolean {
  if (isUnavailable(v)) return false;
  return v === true;
}

/** Gibt den primitiven Wert aus einem Maybe<T> zurück, oder null wenn Unavailable. */
export function maybeValue<T>(v: T | Unavailable | null | undefined): T | null {
  if (v == null) return null;
  if (isUnavailable(v)) return null;
  return v;
}

function isDraftOpen(draft: DraftData | null): boolean {
  if (draft === null) return false;
  if (typeof draft.open === 'boolean') return draft.open;
  return false;
}

/**
 * Leitet den anzuzeigenden Kontext aus dem LiveState ab.
 *
 * Prioritäten:
 * 1. Draft offen → DRAFT
 * 2. Run aktiv (wave läuft) → COMBAT
 * 3. Run beendet → PREP_DEBRIEF
 * 4. Sonst → WAITING
 */
export function deriveCockpitContext(state: LiveState): CockpitContext {
  if (isDraftOpen(state.draft)) return 'DRAFT';
  if (state.runActive) return 'COMBAT';
  const ev = state.lastLifecycle?.data.event;
  if (ev === 'run_end' || ev === 'boss_defeated') return 'PREP_DEBRIEF';
  return 'WAITING';
}

/** KPI-Aggregat aus recentCombat für die Sparkline-Daten. */
export interface DpsWindow {
  fromT: number;
  toT: number;
  totalDamage: number;
  dps: number;
  byPlayer: Record<string, number>;
}

/**
 * Berechnet das DPS-Fenster der letzten `windowSec` Sekunden.
 * Gibt null zurück wenn keine relevanten Events vorhanden.
 */
export function computeDpsWindow(state: LiveState, windowSec = 10): DpsWindow | null {
  const events = state.recentCombat;
  if (events.length === 0) return null;

  const last = events[events.length - 1];
  if (!last) return null;
  const latestT = last.t;
  const cutoff = latestT - windowSec;

  const byPlayer: Record<string, number> = {};
  let totalDamage = 0;
  let earliestT = latestT;

  for (const ev of events) {
    if (ev.t < cutoff) continue;
    const d = ev.data;
    if (d.kind !== 'damage' && d.kind !== 'kill') continue;
    if (maybeTrue(d.isFriendlyFire)) continue;
    totalDamage += d.amount;
    byPlayer[d.sourceId] = (byPlayer[d.sourceId] ?? 0) + d.amount;
    if (ev.t < earliestT) earliestT = ev.t;
  }

  if (totalDamage === 0) return null;

  const span = latestT - earliestT;
  const dps = span > 0 ? totalDamage / span : totalDamage;

  return { fromT: earliestT, toT: latestT, totalDamage, dps, byPlayer };
}

/**
 * Baut Sparkline-Buckets für die letzten `windowSec` Sekunden in `buckets` Abschnitte.
 * Gibt ein Float32Array der Länge `buckets` zurück (0 wenn keine Events im Bucket).
 */
export function buildSparklineBuckets(
  state: LiveState,
  windowSec = 10,
  buckets = 20,
): Float32Array {
  const result = new Float32Array(buckets);
  const events = state.recentCombat;
  if (events.length === 0) return result;

  const last = events[events.length - 1];
  if (!last) return result;
  const latestT = last.t;
  const fromT = latestT - windowSec;
  const bucketSize = windowSec / buckets;

  for (const ev of events) {
    if (ev.t < fromT) continue;
    const d = ev.data;
    if (d.kind !== 'damage' && d.kind !== 'kill') continue;
    if (maybeTrue(d.isFriendlyFire)) continue;
    const idx = Math.min(buckets - 1, Math.floor((ev.t - fromT) / bucketSize));
    result[idx] = (result[idx] ?? 0) + d.amount;
  }

  return result;
}

/** Gibt die letzten `max` Friendly-Fire-Events zurück (älteste zuerst). */
export function recentFriendlyFire(
  events: StampedCombatEvent[],
  max = 3,
): StampedCombatEvent[] {
  const ff: StampedCombatEvent[] = [];
  for (let i = events.length - 1; i >= 0 && ff.length < max; i--) {
    const ev = events[i];
    if (ev && maybeTrue(ev.data.isFriendlyFire)) ff.unshift(ev);
  }
  return ff;
}