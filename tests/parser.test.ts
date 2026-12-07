import { test } from 'node:test';
import assert from 'node:assert/strict';
import fixture from './fixtures/1.0.2.16727/session.log';
import rawRules from '../src/parser/rules/1.0.2.16727.json';
import { parsePlayerLog } from '../src/lib/playerLog';
import { LineParser } from '../src/parser/lineParser';
import { DEFAULT_RULES, compileRules } from '../src/parser/rules';

const RANK = (name: string, rank: number, progress: number): string =>
  `${name} | Rank: ${rank} | Progress to next rank: ${progress}%`;

function withoutTime<T extends { importedAt: number }>(value: T): Omit<T, 'importedAt'> {
  const { importedAt: _ignored, ...rest } = value;
  return rest;
}

test('Fixture-Sitzung: Ränge, Vergleich, letzter Zauberer, Runs', () => {
  const snap = parsePlayerLog(fixture, 'Player.log', 1);
  assert.deepEqual(snap.ranks, [
    { wizardId: 'reginald', rank: 3, progress: 40, prevRank: 3, prevProgress: 40 },
    { wizardId: 'sun-mage', rank: 1, progress: 0, prevRank: 1, prevProgress: 0 },
    { wizardId: 'kavin', rank: 5, progress: 2.25, prevRank: 4, prevProgress: 90.5 },
  ]);
  assert.deepEqual(snap.unknownNames, ['NewMage']);
  assert.equal(snap.lastWizardId, 'kavin');
  assert.equal(snap.runsWithStores, 2);
  assert.deepEqual(snap.currentRun, { stores: { Artifact: 1 }, ending: false, ranked: false });
});

test('CRLF-Zeilenenden liefern dasselbe Ergebnis', () => {
  const lf = parsePlayerLog(fixture.replace(/\r\n/g, '\n'), 'Player.log', 1);
  const crlf = parsePlayerLog(fixture.replace(/\r?\n/g, '\r\n'), 'Player.log', 1);
  assert.deepEqual(withoutTime(crlf), withoutTime(lf));
});

test('Leeres Log', () => {
  const snap = parsePlayerLog('', 'Player.log', 0);
  assert.deepEqual(snap.ranks, []);
  assert.equal(snap.currentRun, null);
  assert.equal(snap.runsWithStores, 0);
  assert.equal(snap.lastWizardId, null);
});

test('Log ohne Rang-Block zählt trotzdem Shops', () => {
  const text = ['[PlayerRespawners] Initialized with 1 spawn points', '[StoreManager] Entering a NewSpell Store'].join('\n');
  const snap = parsePlayerLog(text, 'Player.log', 0);
  assert.deepEqual(snap.ranks, []);
  assert.deepEqual(snap.currentRun, { stores: { NewSpell: 1 }, ending: false, ranked: false });
  assert.equal(snap.runsWithStores, 1);
});

test('Run-Ende ohne laufenden Run wird ignoriert', () => {
  const snap = parsePlayerLog('[StoreManager] Not showing stores, run is ending!', 'Player.log', 0);
  assert.equal(snap.currentRun, null);
});

test('Abgeschnittene letzte Zeile wird ignoriert', () => {
  const text = `${RANK('Reginald', 2, 10)}\n${RANK('Reginald', 2, 20)}\nKeyMage | Rank: 5 | Progress to ne`;
  const snap = parsePlayerLog(text, 'Player.log', 0);
  assert.deepEqual(snap.ranks, [{ wizardId: 'reginald', rank: 2, progress: 20, prevRank: 2, prevProgress: 10 }]);
  assert.equal(snap.lastWizardId, 'reginald');
});

test('LineParser meldet den Rang-Block vor dem Shop', () => {
  const parser = new LineParser();
  assert.deepEqual(parser.feed(RANK('Reginald', 1, 5)), []);
  assert.deepEqual(parser.feed('[StoreManager] Entering a LevelUp Store'), [
    { type: 'rankBlock', entries: [{ wizardId: 'reginald', rank: 1, progress: 5 }] },
    { type: 'store', kind: 'LevelUp' },
  ]);
  assert.deepEqual(parser.flush(), []);
});

test('LineParser beginnt bei wiederholtem Zauberer einen neuen Block', () => {
  const parser = new LineParser();
  parser.feed(RANK('Reginald', 1, 5));
  assert.deepEqual(parser.feed(RANK('Reginald', 1, 6)), [
    { type: 'rankBlock', entries: [{ wizardId: 'reginald', rank: 1, progress: 5 }] },
  ]);
  assert.deepEqual(parser.flush(), [{ type: 'rankBlock', entries: [{ wizardId: 'reginald', rank: 1, progress: 6 }] }]);
});

test('LineParser meldet unbekannte Zauberer, ohne den Block zu beenden', () => {
  const parser = new LineParser();
  parser.feed(RANK('Reginald', 1, 5));
  assert.deepEqual(parser.feed(RANK('FutureMage', 1, 0)), [{ type: 'unknownWizard', name: 'FutureMage' }]);
  assert.deepEqual(parser.flush(), [{ type: 'rankBlock', entries: [{ wizardId: 'reginald', rank: 1, progress: 5 }] }]);
});

test('Standard-Regeln: 15 Zauberer, Eugenie fehlt in 1.0.2.16727', () => {
  assert.equal(DEFAULT_RULES.gameVersion, '1.0.2.16727');
  assert.equal(DEFAULT_RULES.wizardNames.size, 15);
  assert.ok(DEFAULT_RULES.missingWizards.has('eugenie'));
});

test('compileRules lehnt ungültige Regeln ab', () => {
  const clone = (): Record<string, unknown> => JSON.parse(JSON.stringify(rawRules)) as Record<string, unknown>;

  const badWizard = clone();
  badWizard.wizardNames = { Reginald: 'gibt-es-nicht' };
  assert.throws(() => compileRules(badWizard), /unbekannte Zauberer-ID/);

  const badRegex = clone();
  badRegex.patterns = { ...(rawRules.patterns as Record<string, string>), rankLine: '(' };
  assert.throws(() => compileRules(badRegex), /kein gültiger regulärer Ausdruck/);

  const both = clone();
  both.missingWizards = ['reginald'];
  assert.throws(() => compileRules(both), /zugleich/);

  assert.throws(() => compileRules(null), /Objekt erwartet/);
});