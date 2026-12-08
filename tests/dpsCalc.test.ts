import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  checkSoftCap,
  computeDpsDelta,
  buildElementMatrix,
  buildSynergyGrid,
  getInfusionCombo,
  normalizeSparkline,
  mergeSparklines,
  formatDpsWindow,
  ELEMENT_COLORS,
} from '../src/engine/dpsCalc';
import type { SpellState } from '../src/types/protocol';

/* ------------------------------------------------------------------ */
/* Hilfsfunktionen                                                     */
/* ------------------------------------------------------------------ */

function spell(element: string, dps: number, infusions = 0): SpellState {
  return {
    spell: { status: 'unavailable' },
    element: element as SpellState['element'],
    level: 1,
    infusions,
    totalDamage: dps * 10,
    dps,
  };
}

/* ------------------------------------------------------------------ */
/* checkSoftCap                                                        */
/* ------------------------------------------------------------------ */

test('checkSoftCap: ok wenn weit unter Soft-Cap', () => {
  const r = checkSoftCap('Fire', 2, 10);
  assert.equal(r.status, 'ok');
  assert.equal(r.infusions, 2);
  assert.equal(r.softCap, 10);
});

test('checkSoftCap: near wenn >= 80% des Soft-Cap', () => {
  const r = checkSoftCap('Ice', 8, 10);
  assert.equal(r.status, 'near');
});

test('checkSoftCap: over wenn über Soft-Cap', () => {
  const r = checkSoftCap('Dark', 11, 10);
  assert.equal(r.status, 'over');
});

test('checkSoftCap: unknown wenn Soft-Cap unbekannt', () => {
  const r = checkSoftCap('Lightning', 5, 'unknown');
  assert.equal(r.status, 'unknown');
  assert.equal(r.softCap, 'unknown');
});

test('checkSoftCap: exakt am Soft-Cap zählt als near', () => {
  // 10 >= 10 * 0.8 → near; 10 > 10 → false; also near
  const r = checkSoftCap('Acid', 10, 10);
  assert.equal(r.status, 'near');
});

/* ------------------------------------------------------------------ */
/* computeDpsDelta                                                     */
/* ------------------------------------------------------------------ */

test('computeDpsDelta: positives Delta', () => {
  const old = spell('Fire', 100);
  const r = computeDpsDelta(old, 150, null);
  assert.equal(r.deltaDps, 50);
  assert.equal(r.oldDps, 100);
  assert.equal(r.newDps, 150);
  assert.equal(r.relShare, null);
});

test('computeDpsDelta: negatives Delta (Downgrade-Warnung)', () => {
  const old = spell('Ice', 200);
  const r = computeDpsDelta(old, 180, null);
  assert.equal(r.deltaDps, -20);
});

test('computeDpsDelta: relShare berechnet korrekt', () => {
  const old = spell('Dark', 100);
  const r = computeDpsDelta(old, 300, 1000);
  assert.ok(Math.abs(r.relShare! - 0.2) < 1e-9, `erwartet 0.2, bekam ${r.relShare}`);
});

test('computeDpsDelta: relShare null wenn partyDps null', () => {
  const old = spell('Acid', 50);
  const r = computeDpsDelta(old, 60, null);
  assert.equal(r.relShare, null);
});

test('computeDpsDelta: relShare null wenn partyDps = 0', () => {
  const old = spell('Fire', 50);
  const r = computeDpsDelta(old, 60, 0);
  assert.equal(r.relShare, null);
});

/* ------------------------------------------------------------------ */
/* buildElementMatrix                                                  */
/* ------------------------------------------------------------------ */

test('buildElementMatrix: aggregiert Elemente korrekt', () => {
  const matrix = buildElementMatrix([
    [spell('Fire', 100), spell('Ice', 50)],
    [spell('Fire', 200)],
  ]);
  const fire = matrix.find((e) => e.element === 'Fire');
  const ice  = matrix.find((e) => e.element === 'Ice');
  assert.ok(fire, 'Fire nicht gefunden');
  assert.equal(fire.count, 2);
  assert.equal(fire.totalDps, 300);
  assert.ok(ice, 'Ice nicht gefunden');
  assert.equal(ice.count, 1);
  assert.equal(ice.totalDps, 50);
});

test('buildElementMatrix: sortiert nach totalDps absteigend', () => {
  const matrix = buildElementMatrix([
    [spell('Dark', 10), spell('Fire', 500)],
  ]);
  assert.equal(matrix[0]?.element, 'Fire');
});

test('buildElementMatrix: leere Liste ergibt leere Matrix', () => {
  assert.deepEqual(buildElementMatrix([]), []);
});

test('buildElementMatrix: korrekter Farbcode für bekannte Elemente', () => {
  const matrix = buildElementMatrix([[spell('Fire', 1)]]);
  assert.equal(matrix[0]?.color, ELEMENT_COLORS['Fire']);
});

/* ------------------------------------------------------------------ */
/* getInfusionCombo                                                    */
/* ------------------------------------------------------------------ */

test('getInfusionCombo: Fire+Lightning → FireLightning', () => {
  assert.equal(getInfusionCombo('Fire', 'Lightning'), 'FireLightning');
});

test('getInfusionCombo: Reihenfolge egal (Lightning+Fire)', () => {
  assert.equal(getInfusionCombo('Lightning', 'Fire'), 'FireLightning');
});

test('getInfusionCombo: gleiche Elemente → XDouble', () => {
  assert.equal(getInfusionCombo('Fire', 'Fire'), 'FireDouble');
  assert.equal(getInfusionCombo('Dark', 'Dark'), 'DarkDouble');
});

test('getInfusionCombo: unbekannte Kombination → null', () => {
  // Alle 15 Paare der 5 Basiselemente sind belegt; nur Nicht-Basiselemente ergeben null.
  assert.equal(getInfusionCombo('Fire', 'None'), null);
  assert.equal(getInfusionCombo('Fire', 'Water'), null);
});

test('getInfusionCombo: alle 15 Kombinationen erkannt und eindeutig', () => {
  const base = ['Fire', 'Ice', 'Lightning', 'Acid', 'Dark'];
  const seen = new Set<string>();
  for (let i = 0; i < base.length; i++) {
    for (let j = i; j < base.length; j++) {
      const a = base[i] ?? '';
      const b = base[j] ?? '';
      const combo = getInfusionCombo(a, b);
      assert.ok(combo !== null, `${a}+${b} nicht erkannt`);
      assert.ok(ELEMENT_COLORS[combo] !== undefined, `${combo} ohne Farbe`);
      seen.add(combo);
    }
  }
  assert.equal(seen.size, 15);
});

/* ------------------------------------------------------------------ */
/* buildSynergyGrid                                                    */
/* ------------------------------------------------------------------ */

test('buildSynergyGrid: 5×5 Grid', () => {
  const grid = buildSynergyGrid(new Set());
  assert.equal(grid.length, 5);
  for (const row of grid) assert.equal(row.length, 5);
});

test('buildSynergyGrid: Diagonale zeigt Doppel-Element', () => {
  const grid = buildSynergyGrid(new Set());
  for (let i = 0; i < 5; i++) {
    const cell = grid[i]?.[i];
    assert.ok(cell, `Diagonalzelle ${i} fehlt`);
    assert.equal(cell.combo, `${cell.elA}Double`);
  }
});

test('buildSynergyGrid: active-Flag korrekt', () => {
  const active = new Set(['Fire', 'Ice']);
  const grid = buildSynergyGrid(active);
  const fireIce = grid.find((row) => row.some((c) => c.elA === 'Fire' && c.elB === 'Ice'))
    ?.find((c) => c.elA === 'Fire' && c.elB === 'Ice');
  assert.ok(fireIce, 'Fire×Ice nicht gefunden');
  assert.equal(fireIce.active, true);
  // Acid ist nicht aktiv
  const acidFire = grid.find((r) => r.some((c) => c.elA === 'Acid' && c.elB === 'Fire'))
    ?.find((c) => c.elA === 'Acid' && c.elB === 'Fire');
  assert.ok(acidFire, 'Acid×Fire nicht gefunden');
  assert.equal(acidFire.active, false);
});

/* ------------------------------------------------------------------ */
/* normalizeSparkline                                                  */
/* ------------------------------------------------------------------ */

test('normalizeSparkline: normalisiert auf [0,1]', () => {
  const buckets = new Float32Array([0, 50, 100, 25]);
  const result = normalizeSparkline(buckets);
  assert.ok(Math.abs((result[2] ?? 0) - 1.0) < 1e-6);
  assert.ok(Math.abs((result[1] ?? 0) - 0.5) < 1e-6);
});

test('normalizeSparkline: alle Nullen → unverändert', () => {
  const buckets = new Float32Array([0, 0, 0]);
  const result = normalizeSparkline(buckets);
  assert.equal(result[0], 0);
});

/* ------------------------------------------------------------------ */
/* mergeSparklines                                                     */
/* ------------------------------------------------------------------ */

test('mergeSparklines: summiert Buckets', () => {
  const a = new Float32Array([10, 20, 30]);
  const b = new Float32Array([5, 5, 5]);
  const r = mergeSparklines([a, b]);
  assert.equal(r[0], 15);
  assert.equal(r[1], 25);
  assert.equal(r[2], 35);
});

test('mergeSparklines: leere Liste', () => {
  const r = mergeSparklines([]);
  assert.equal(r.length, 0);
});

/* ------------------------------------------------------------------ */
/* formatDpsWindow                                                     */
/* ------------------------------------------------------------------ */

test('formatDpsWindow: formatiert unter 1000', () => {
  const s = formatDpsWindow({ fromT: 0, toT: 5, totalDamage: 2500, dps: 500, byPlayer: {} });
  assert.equal(s, '500 DPS über 5.0s');
});

test('formatDpsWindow: formatiert mit k-Suffix', () => {
  const s = formatDpsWindow({ fromT: 0, toT: 10, totalDamage: 50000, dps: 5000, byPlayer: {} });
  assert.equal(s, '5.0k DPS über 10.0s');
});