import { test } from 'node:test';
import assert from 'node:assert/strict';
import fixture from './fixtures/1.0.2.16727/session.log';
import { ProgressTracker } from '../src/lib/playerLog';

test('formatUnknown ist vor 2000 gelesenen Zeilen aus und wird danach bei unbekannten Zeilen gesetzt', () => {
  const tracker = new ProgressTracker();
  for (let i = 0; i < 1999; i++) tracker.feed('unbekannte Zeile');
  assert.equal(tracker.snapshot('Player.log', 1).formatUnknown, false);
  tracker.feed('unbekannte Zeile');
  assert.equal(tracker.snapshot('Player.log', 1).formatUnknown, true);
});

test('formatUnknown bleibt bei einem bekannten Log aus', () => {
  const tracker = new ProgressTracker();
  for (const line of fixture.split(/\r?\n/)) tracker.feed(line);
  assert.equal(tracker.snapshot('Player.log', 1).formatUnknown, false);
});