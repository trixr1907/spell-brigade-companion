import { test } from 'node:test';
import assert from 'node:assert/strict';
import fixture from './fixtures/1.0.2.16727/session.log';
import { ProgressTracker, parsePlayerLog } from '../src/lib/playerLog';

function withoutTime<T extends { importedAt: number }>(value: T): Omit<T, 'importedAt'> {
  const { importedAt: _ignored, ...rest } = value;
  return rest;
}

test('ProgressTracker liefert nach jeder Zeile denselben Stand wie parsePlayerLog', () => {
  const lines = fixture.split(/\r?\n/);
  const tracker = new ProgressTracker();
  for (let i = 0; i < lines.length; i++) {
    tracker.feed(lines[i] ?? '');
    const live = tracker.snapshot('Player.log', 1);
    const full = parsePlayerLog(lines.slice(0, i + 1).join('\n'), 'Player.log', 1);
    assert.deepEqual(withoutTime(live), withoutTime(full), `nach Zeile ${i + 1}`);
  }
});

test('snapshot verändert den Tracker nicht', () => {
  const tracker = new ProgressTracker();
  for (const line of fixture.split(/\r?\n/)) tracker.feed(line);
  const a = withoutTime(tracker.snapshot('Player.log', 1));
  const b = withoutTime(tracker.snapshot('Player.log', 1));
  assert.deepEqual(a, b);
});

test('reset verwirft den gesamten Stand', () => {
  const tracker = new ProgressTracker();
  for (const line of fixture.split(/\r?\n/)) tracker.feed(line);
  tracker.reset();
  const snap = tracker.snapshot('Player.log', 1);
  assert.deepEqual(snap.ranks, []);
  assert.deepEqual(snap.unknownNames, []);
  assert.equal(snap.currentRun, null);
  assert.equal(snap.runsWithStores, 0);
  assert.equal(snap.lastWizardId, null);
});