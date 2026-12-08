/**
 * Deterministische DPS-/Damage-Rechen-Engine für SpellSight Cockpit.
 *
 * Ausschließlich reine Funktionen – kein React, kein DOM, deterministisch testbar.
 * Halluzinierte Spielwerte werden NICHT verwendet: Soft-Cap-Schwellenwerte kommen
 * als Parameter (aus spellsight-runtime-dump.json) oder bleiben als 'unknown'.
 */

import type { SpellState } from '../types/protocol';
import type { DpsWindow } from '../lib/cockpitStore';

/* ------------------------------------------------------------------ */
/* Elementar-Farbcodes (kanonisch, Design-Leitlinie)                  */
/* ------------------------------------------------------------------ */

export const ELEMENT_COLORS: Record<string, string> = {
  Fire:            '#FF5A1F',
  FireDouble:      '#FF5A1F',
  Ice:             '#38BDF8',
  IceDouble:       '#38BDF8',
  Lightning:       '#FACC15',
  LightningDouble: '#FACC15',
  Acid:            '#84CC16',
  AcidDouble:      '#84CC16',
  Dark:            '#A855F7',
  DarkDouble:      '#A855F7',
  FireLightning:   '#FF8C00',
  FireIce:         '#BB99FF',
  AcidFire:        '#B5CC16',
  AcidLightning:   '#C4E815',
  AcidIce:         '#6EE7B7',
  IceLightning:    '#93C5FD',
  DarkFire:        '#D946EF',
  DarkLightning:   '#C084FC',
  AcidDark:        '#A3B34A',
  DarkIce:         '#818CF8',
  None:            '#8E9AB0',
};

/* ------------------------------------------------------------------ */
/* Infusions-Kombinationstabelle (15 Kombinationen)                   */
/* Quelle: il2cpp-mapping.md / runtime-dump; hier nur die enum-Keys.  */
/* ------------------------------------------------------------------ */

// 15 Werte aus ElementType (docs/il2cpp-mapping.md, Zeile 18): 5 Doppel-Elemente + 10 Mischungen.
export type InfusionCombo =
  | 'FireDouble'    | 'IceDouble'     | 'LightningDouble'
  | 'AcidDouble'    | 'DarkDouble'
  | 'FireLightning' | 'FireIce'       | 'AcidFire'
  | 'AcidLightning' | 'AcidIce'       | 'IceLightning'
  | 'DarkFire'      | 'DarkLightning' | 'AcidDark'
  | 'DarkIce';

/** Prüft ob zwei Basiselemente eine bekannte Infusions-Kombination ergeben. */
export function getInfusionCombo(a: string, b: string): InfusionCombo | null {
  const combos: [string, string, InfusionCombo][] = [
    ['Fire',      'Fire',      'FireDouble'],
    ['Ice',       'Ice',       'IceDouble'],
    ['Lightning', 'Lightning', 'LightningDouble'],
    ['Acid',      'Acid',      'AcidDouble'],
    ['Dark',      'Dark',      'DarkDouble'],
    ['Fire',      'Lightning', 'FireLightning'],
    ['Fire',      'Ice',       'FireIce'],
    ['Acid',      'Fire',      'AcidFire'],
    ['Acid',      'Lightning', 'AcidLightning'],
    ['Acid',      'Ice',       'AcidIce'],
    ['Ice',       'Lightning', 'IceLightning'],
    ['Dark',      'Fire',      'DarkFire'],
    ['Dark',      'Lightning', 'DarkLightning'],
    ['Acid',      'Dark',      'AcidDark'],
    ['Dark',      'Ice',       'DarkIce'],
  ];
  for (const [x, y, combo] of combos) {
    if ((a === x && b === y) || (a === y && b === x)) return combo;
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Soft-Cap-Prüfung                                                   */
/* ------------------------------------------------------------------ */

export type SoftCapStatus = 'ok' | 'near' | 'over' | 'unknown';

export interface SoftCapResult {
  element: string;
  infusions: number;
  softCap: number | 'unknown';
  status: SoftCapStatus;
}

/**
 * Bewertet den Infusions-Stand eines Spells gegen einen Soft-Cap-Wert.
 *
 * @param infusions  Aktueller Infusions-Zähler des Spells (aus SpellState)
 * @param softCap    Bekannter Soft-Cap (aus runtime-dump) oder 'unknown'
 */
export function checkSoftCap(
  element: string,
  infusions: number,
  softCap: number | 'unknown',
): SoftCapResult {
  if (softCap === 'unknown') {
    return { element, infusions, softCap: 'unknown', status: 'unknown' };
  }
  if (infusions > softCap) return { element, infusions, softCap, status: 'over' };
  if (infusions >= softCap * 0.8) return { element, infusions, softCap, status: 'near' };
  return { element, infusions, softCap, status: 'ok' };
}

/* ------------------------------------------------------------------ */
/* DPS-Delta-Berechnung                                               */
/* ------------------------------------------------------------------ */

export interface DpsDeltaResult {
  /** Positives Delta: Verbesserung; negatives Delta: Verschlechterung. */
  deltaDps: number;
  /** DPS nach Upgrade, basierend auf den gemeldeten Werten. */
  newDps: number;
  /** DPS vor Upgrade, aus SpellState. */
  oldDps: number;
  /** Relativer Anteil am Gesamt-Party-DPS (0–1), oder null wenn unbekannt. */
  relShare: number | null;
}

/**
 * Berechnet das DPS-Delta eines vorgeschlagenen Spell-Upgrades.
 *
 * Ausschließlich additiv/linear: `newDps - oldDps`. Multiplikatoren kommen
 * erst nach Verifikation via runtime-dump hinzu.
 *
 * @param oldSpell    Aktueller SpellState des Spielers
 * @param offeredDps  Gemeldeter DPS-Wert des Angebots (aus DraftOffer / StateReader)
 * @param partyDps    Gesamter Party-DPS aus DpsWindow, oder null
 */
export function computeDpsDelta(
  oldSpell: SpellState,
  offeredDps: number,
  partyDps: number | null,
): DpsDeltaResult {
  const oldDps = oldSpell.dps;
  const newDps = offeredDps;
  const deltaDps = newDps - oldDps;
  const relShare =
    partyDps != null && partyDps > 0 ? deltaDps / partyDps : null;
  return { deltaDps, newDps, oldDps, relShare };
}

/* ------------------------------------------------------------------ */
/* Party-Elementar-Matrix                                             */
/* ------------------------------------------------------------------ */

export interface ElementEntry {
  element: string;
  count: number;
  totalDps: number;
  color: string;
}

/**
 * Aggregiert alle Spells aller Spieler in eine Elementar-Häufigkeitstabelle.
 * Reine Funktion; nicht React-abhängig.
 */
export function buildElementMatrix(playerSpells: SpellState[][]): ElementEntry[] {
  const map = new Map<string, ElementEntry>();

  for (const spells of playerSpells) {
    for (const sp of spells) {
      const el = sp.element ?? 'None';
      const existing = map.get(el);
      if (existing) {
        existing.count += 1;
        existing.totalDps += sp.dps;
      } else {
        map.set(el, {
          element: el,
          count: 1,
          totalDps: sp.dps,
          color: ELEMENT_COLORS[el] ?? '#8E9AB0',
        });
      }
    }
  }

  return [...map.values()].sort((a, b) => b.totalDps - a.totalDps);
}

/* ------------------------------------------------------------------ */
/* 5×5 Infusions-Synergie-Grid                                        */
/* ------------------------------------------------------------------ */

export interface SynergyCell {
  elA: string;
  elB: string;
  combo: InfusionCombo | null;
  /** true wenn beide Elemente aktiv im Party-Loadout vorkommen */
  active: boolean;
  color: string;
}

const BASE_ELEMENTS = ['Fire', 'Ice', 'Lightning', 'Acid', 'Dark'] as const;

/**
 * Baut ein 5×5 Synergie-Grid für alle Basis-Elementkombinationen.
 * @param activeElements  Set der Elemente, die mindestens ein Spieler trägt
 */
export function buildSynergyGrid(activeElements: Set<string>): SynergyCell[][] {
  const grid: SynergyCell[][] = [];
  for (const elA of BASE_ELEMENTS) {
    const row: SynergyCell[] = [];
    for (const elB of BASE_ELEMENTS) {
      const combo = getInfusionCombo(elA, elB);
      const active = activeElements.has(elA) && activeElements.has(elB);
      const color = combo ? (ELEMENT_COLORS[combo] ?? '#8E9AB0') : '#1E2636';
      row.push({ elA, elB, combo, active, color });
    }
    grid.push(row);
  }
  return grid;
}

/* ------------------------------------------------------------------ */
/* Sparkline-Statistik                                                 */
/* ------------------------------------------------------------------ */

/**
 * Normalisiert ein Float32Array auf [0, 1] für Canvas-Rendering.
 * Gibt ein neues Array zurück (original unberührt).
 */
export function normalizeSparkline(buckets: Float32Array, normalize = true): Float32Array {
  let max = 0;
  for (let i = 0; i < buckets.length; i++) {
    const v = buckets[i] ?? 0;
    if (v > max) max = v;
  }
  if (!normalize || max === 0) return buckets;
  const result = new Float32Array(buckets.length);
  for (let i = 0; i < buckets.length; i++) {
    result[i] = (buckets[i] ?? 0) / max;
  }
  return result;
}

/**
 * Fasst mehrere Sparkline-Buckets-Arrays (je Spieler) zu einem Party-Gesamt-Array zusammen.
 */
export function mergeSparklines(tracks: Float32Array[]): Float32Array {
  if (tracks.length === 0) return new Float32Array(0);
  const len = tracks[0]?.length ?? 0;
  const result = new Float32Array(len);
  for (const track of tracks) {
    for (let i = 0; i < len; i++) {
      result[i] = (result[i] ?? 0) + (track[i] ?? 0);
    }
  }
  return result;
}

/* ------------------------------------------------------------------ */
/* DPS-Fenster-Zusammenfassung                                        */
/* ------------------------------------------------------------------ */

/** Fasst einen DpsWindow in einen lesbaren String für Debug/Display. */
export function formatDpsWindow(win: DpsWindow): string {
  const dps =
    win.dps >= 1000
      ? (win.dps / 1000).toFixed(1) + 'k'
      : Math.round(win.dps).toString();
  const span = (win.toT - win.fromT).toFixed(1);
  return `${dps} DPS über ${span}s`;
}