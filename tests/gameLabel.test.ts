import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameNameDe } from '../src/data/gameNamesDe';
import { gameLabel } from '../src/lib/gameLabel';

const NAME = 'Aether Beam';

test('gameLabel zeigt bei "en" nur den Originalnamen', () => {
  assert.equal(gameLabel(NAME, 'en'), NAME);
});

test('gameLabel zeigt standardmäßig den deutschen Namen mit Original', () => {
  const label = gameLabel(NAME);
  assert.equal(gameLabel(NAME, 'de'), label);
  const de = gameNameDe(NAME);
  if (de) {
    assert.ok(label.startsWith(de));
    assert.ok(label.endsWith(NAME));
    assert.notEqual(label, NAME);
  } else {
    assert.equal(label, NAME);
  }
});