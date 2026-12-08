import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BACKOFF_BASE_MS, BACKOFF_MAX_MS, nextBackoffMs } from '../src/lib/backoff';

test('nextBackoffMs startet bei der Basis und verdoppelt pro Versuch', () => {
  assert.equal(nextBackoffMs(0), BACKOFF_BASE_MS);
  assert.equal(nextBackoffMs(1), BACKOFF_BASE_MS * 2);
  assert.equal(nextBackoffMs(2), BACKOFF_BASE_MS * 4);
  assert.equal(nextBackoffMs(3), BACKOFF_BASE_MS * 8);
});

test('nextBackoffMs wird bei BACKOFF_MAX_MS gedeckelt', () => {
  assert.equal(nextBackoffMs(5), BACKOFF_MAX_MS);
  assert.equal(nextBackoffMs(30), BACKOFF_MAX_MS);
  assert.equal(nextBackoffMs(10_000), BACKOFF_MAX_MS);
});

test('nextBackoffMs behandelt ungültige Versuchszahlen als 0', () => {
  assert.equal(nextBackoffMs(-3), BACKOFF_BASE_MS);
  assert.equal(nextBackoffMs(Number.NaN), BACKOFF_BASE_MS);
  assert.equal(nextBackoffMs(Number.POSITIVE_INFINITY), BACKOFF_BASE_MS);
  assert.equal(nextBackoffMs(1.9), BACKOFF_BASE_MS * 2);
});

test('nextBackoffMs akzeptiert eigene Basis und Obergrenze', () => {
  assert.equal(nextBackoffMs(2, 100, 1_000), 400);
  assert.equal(nextBackoffMs(4, 100, 1_000), 1_000);
});