import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_UI, sanitizeUi } from '../src/lib/storage';

test('Frische Installation: Einrichtungsassistent erscheint', () => {
  assert.equal(DEFAULT_UI.setupDone, false);
  assert.equal(sanitizeUi(null).setupDone, false);
  assert.equal(sanitizeUi('kaputt').setupDone, false);
});

test('Ältere Einstellungen ohne setupDone gelten als eingerichtet', () => {
  const ui = sanitizeUi({ density: 'ultra', activeTab: 'map', viewMode: 'compact' });
  assert.deepEqual(ui, { density: 'ultra', activeTab: 'map', viewMode: 'compact', setupDone: true, nameStyle: 'de' });
});

test('Gespeichertes setupDone bleibt erhalten, ungültige Werte zählen als eingerichtet', () => {
  assert.equal(sanitizeUi({ setupDone: false }).setupDone, false);
  assert.equal(sanitizeUi({ setupDone: true }).setupDone, true);
  assert.equal(sanitizeUi({ setupDone: 'nein' }).setupDone, true);
});

test('Spielnamen: gespeicherter Wert bleibt, ungültige Werte fallen auf Deutsch zurück', () => {
  assert.equal(DEFAULT_UI.nameStyle, 'de');
  assert.equal(sanitizeUi({ nameStyle: 'en' }).nameStyle, 'en');
  assert.equal(sanitizeUi({ nameStyle: 'fr' }).nameStyle, 'de');
});