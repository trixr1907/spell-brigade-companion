import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RADAR_PADDING, worldToCanvas, offscreenArrowPlacement } from '../src/lib/radarProjection';
import type { Bounds } from '../src/lib/radarProjection';

const BOUNDS: Bounds = { minX: 0, minY: 0, maxX: 100, maxY: 100 };
const CW = 240;
const CH = 220;

test('worldToCanvas: groesseres pos.y (Unity +Z) landet weiter oben (kleineres screenY)', () => {
  const north = worldToCanvas({ x: 50, y: 90 }, BOUNDS, CW, CH);
  const south = worldToCanvas({ x: 50, y: 10 }, BOUNDS, CW, CH);
  assert.ok(north.y < south.y, `north.y=${north.y} sollte < south.y=${south.y} sein`);
});

test('worldToCanvas: groesseres pos.x (Unity +X) landet weiter rechts', () => {
  const east = worldToCanvas({ x: 90, y: 50 }, BOUNDS, CW, CH);
  const west = worldToCanvas({ x: 10, y: 50 }, BOUNDS, CW, CH);
  assert.ok(east.x > west.x);
});

test('worldToCanvas: Bounds-Ecken liegen auf dem Innenrand, Mitte in der Canvas-Mitte', () => {
  const topLeft = worldToCanvas({ x: BOUNDS.minX, y: BOUNDS.maxY }, BOUNDS, CW, CH);
  assert.deepEqual(topLeft, { x: RADAR_PADDING, y: RADAR_PADDING });
  const bottomRight = worldToCanvas({ x: BOUNDS.maxX, y: BOUNDS.minY }, BOUNDS, CW, CH);
  assert.deepEqual(bottomRight, { x: CW - RADAR_PADDING, y: CH - RADAR_PADDING });
  const center = worldToCanvas({ x: 50, y: 50 }, BOUNDS, CW, CH);
  assert.deepEqual(center, { x: CW / 2, y: CH / 2 });
});

test('offscreenArrowPlacement: Entity im Norden ergibt Pfeil oben, zeigt nach oben', () => {
  const arrow = offscreenArrowPlacement({ x: 50, y: 500 }, BOUNDS, CW, CH);
  assert.ok(arrow);
  assert.ok(arrow.y < CH / 2);
  assert.ok(Math.abs(arrow.x - CW / 2) < 1e-6);
  assert.ok(Math.abs(arrow.angle - -Math.PI / 2) < 1e-9);
});

test('offscreenArrowPlacement: Entity im Osten ergibt Pfeil rechts, Winkel 0', () => {
  const arrow = offscreenArrowPlacement({ x: 500, y: 50 }, BOUNDS, CW, CH);
  assert.ok(arrow);
  assert.ok(arrow.x > CW / 2);
  assert.ok(Math.abs(arrow.angle) < 1e-9);
});

test('offscreenArrowPlacement laeuft in dieselbe Richtung wie worldToCanvas', () => {
  const samples = [
    { x: 300, y: 400 }, { x: -200, y: 350 }, { x: -150, y: -260 }, { x: 420, y: -90 },
  ];
  for (const world of samples) {
    const p = worldToCanvas(world, BOUNDS, CW, CH);
    const a = offscreenArrowPlacement(world, BOUNDS, CW, CH);
    assert.ok(a);
    assert.equal(Math.sign(a.x - CW / 2), Math.sign(p.x - CW / 2), `x-Richtung fuer ${JSON.stringify(world)}`);
    assert.equal(Math.sign(a.y - CH / 2), Math.sign(p.y - CH / 2), `y-Richtung fuer ${JSON.stringify(world)}`);
  }
});

test('offscreenArrowPlacement liefert null fuer eine Entity im Bounds-Mittelpunkt', () => {
  assert.equal(offscreenArrowPlacement({ x: 50, y: 50 }, BOUNDS, CW, CH), null);
});