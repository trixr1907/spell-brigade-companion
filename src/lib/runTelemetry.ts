/**
 * Laufende Run-Aggregation über alle `combat_event`-Nachrichten eines Runs.
 *
 * `LiveState.recentCombat` ist auf MAX_RECENT_COMBAT Einträge begrenzt und eignet sich
 * nicht für Run-Summen. Dieses Modul zählt jedes Ereignis genau einmal. Es ist rein
 * funktional und ohne Zeitquelle, damit es deterministisch testbar ist.
 *
 * Zählregeln:
 * - Gegnerschaden: kind === 'damage' und isFriendlyFire ist nicht true.
 * - Friendly Fire: kind === 'friendly_fire' oder isFriendlyFire === true. Zählt nie als Gegnerschaden.
 * - DoT- und Boss-Anteil nur bei isDot === true bzw. isBoss === true. Unavailable-Marker
 *   werden mitgezählt, damit die UI "nicht verfügbar" anzeigen kann. Es wird nichts geschätzt.
 * - Zeitbasis ist der Sensor-Zeitstempel `t` in Sekunden.
 */

import type { ClientId } from '../types/protocol';
import { isUnavailable } from '../types/protocol';
import type { CombatEventData } from './liveStore';
import type { FriendlyFireEntry } from './debriefStore';

/** Schlüssel für Schaden ohne gemeldeten oder ohne verfügbaren Spell. */
export const UNKNOWN_SPELL = 'unknown';

export interface RunAggregate {
  /** Sensorzeit des Run-Starts bzw. des ersten Ereignisses, in Sekunden. */
  startT: number | null;
  /** Späteste bekannte Sensorzeit des Runs, in Sekunden. */
  lastT: number | null;
  /** Summe des Gegnerschadens. */
  totalDamage: number;
  damageBySource: Readonly<Record<ClientId, number>>;
  damageBySpell: Readonly<Record<string, number>>;
  dotDamage: number;
  bossDamage: number;
  /** Anzahl Gegnerschaden-Ereignisse, bei denen isDot als Unavailable gemeldet wurde. */
  dotUnavailable: number;
  /** Anzahl Gegnerschaden-Ereignisse, bei denen isBoss als Unavailable gemeldet wurde. */
  bossUnavailable: number;
  /** Gesamtes Friendly Fire, auch ohne bekanntes Ziel. */
  friendlyFireTotal: number;
  /** Friendly Fire je Quelle, Ziel und Element. Nur Ereignisse mit bekanntem Ziel. */
  friendlyFire: Readonly<Record<string, FriendlyFireEntry>>;
  kills: number;
  deaths: number;
  revives: number;
  events: number;
}

export const EMPTY_RUN_AGGREGATE: RunAggregate = {
  startT: null,
  lastT: null,
  totalDamage: 0,
  damageBySource: {},
  damageBySpell: {},
  dotDamage: 0,
  bossDamage: 0,
  dotUnavailable: 0,
  bossUnavailable: 0,
  friendlyFireTotal: 0,
  friendlyFire: {},
  kills: 0,
  deaths: 0,
  revives: 0,
  events: 0,
};

/** Startet eine neue Aggregation zum Zeitpunkt `t` (Sensorzeit in Sekunden). */
export function beginRun(t: number): RunAggregate {
  const start = Number.isFinite(t) ? t : null;
  return { ...EMPTY_RUN_AGGREGATE, startT: start, lastT: start };
}

/** Schiebt das Ende des Zeitfensters vor, etwa bei `run_end`. Ältere Zeitstempel werden ignoriert. */
export function markTime(agg: RunAggregate, t: number): RunAggregate {
  if (!Number.isFinite(t)) return agg;
  const startT = agg.startT ?? t;
  const lastT = agg.lastT === null ? t : Math.max(agg.lastT, t);
  if (startT === agg.startT && lastT === agg.lastT) return agg;
  return { ...agg, startT, lastT };
}

function addTo<K extends string>(
  record: Readonly<Record<K, number>>,
  key: K,
  amount: number,
): Readonly<Record<K, number>> {
  return { ...record, [key]: (record[key] ?? 0) + amount };
}

function validAmount(amount: number): number {
  return Number.isFinite(amount) && amount > 0 ? amount : 0;
}

/** Nimmt ein Kampfereignis auf. Der Eingabezustand bleibt unverändert. */
export function addCombatEvent(agg: RunAggregate, t: number, data: CombatEventData): RunAggregate {
  const timed = markTime(agg, t);
  const next: RunAggregate = { ...timed, events: timed.events + 1 };
  const amount = validAmount(data.amount);
  const isFriendlyFire = data.kind === 'friendly_fire' || data.isFriendlyFire === true;

  if (isFriendlyFire) {
    if (data.kind !== 'damage' && data.kind !== 'friendly_fire') return next;
    next.friendlyFireTotal = timed.friendlyFireTotal + amount;
    if (data.targetId !== undefined && amount > 0) {
      const element =
        data.element !== undefined && !isUnavailable(data.element) ? data.element : undefined;
      const key = `${data.sourceId}|${data.targetId}|${element ?? ''}`;
      const prev = timed.friendlyFire[key];
      const entry: FriendlyFireEntry = {
        sourceId: data.sourceId,
        targetId: data.targetId,
        amount: (prev?.amount ?? 0) + amount,
      };
      if (element !== undefined) entry.spellElement = element;
      next.friendlyFire = { ...timed.friendlyFire, [key]: entry };
    }
    return next;
  }

  switch (data.kind) {
    case 'damage': {
      if (amount === 0) return next;
      const spell = data.spell !== undefined && !isUnavailable(data.spell) ? data.spell : UNKNOWN_SPELL;
      next.totalDamage = timed.totalDamage + amount;
      next.damageBySource = addTo(timed.damageBySource, data.sourceId, amount);
      next.damageBySpell = addTo(timed.damageBySpell, spell, amount);
      if (data.isDot === true) next.dotDamage = timed.dotDamage + amount;
      else if (isUnavailable(data.isDot)) next.dotUnavailable = timed.dotUnavailable + 1;
      if (data.isBoss === true) next.bossDamage = timed.bossDamage + amount;
      else if (isUnavailable(data.isBoss)) next.bossUnavailable = timed.bossUnavailable + 1;
      return next;
    }
    case 'kill':
      next.kills = timed.kills + 1;
      return next;
    case 'death':
      next.deaths = timed.deaths + 1;
      return next;
    case 'revive':
      next.revives = timed.revives + 1;
      return next;
    default:
      return next;
  }
}

/** Dauer des Runs in Sekunden (0, solange kein Zeitfenster bekannt ist). */
export function runDurationSec(agg: RunAggregate): number {
  if (agg.startT === null || agg.lastT === null) return 0;
  return Math.max(0, agg.lastT - agg.startT);
}

function perSecond(amount: number, agg: RunAggregate): number {
  const duration = runDurationSec(agg);
  return duration > 0 ? amount / duration : 0;
}

export function partyDps(agg: RunAggregate): number {
  return perSecond(agg.totalDamage, agg);
}

export function playerDamage(agg: RunAggregate, id: ClientId): number {
  return agg.damageBySource[id] ?? 0;
}

export function playerDps(agg: RunAggregate, id: ClientId): number {
  return perSecond(playerDamage(agg, id), agg);
}

/** Friendly-Fire-Einträge, absteigend nach Schaden. */
export function friendlyFireEntries(agg: RunAggregate): FriendlyFireEntry[] {
  return Object.values(agg.friendlyFire).sort((a, b) => b.amount - a.amount);
}