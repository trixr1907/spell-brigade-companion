import rawRules from './rules/1.0.2.16727.json';
import { WIZARDS } from '../data/wizards';
import type { WizardId } from '../types';

/**
 * Versionierte Parser-Regeln für Player.log.
 * Muster und Namenszuordnung stehen in JSON-Dateien unter ./rules/, damit ein Spiel-Update
 * nur eine neue Regeldatei braucht und keinen Codeumbau.
 */
export interface ParserRules {
  gameVersion: string;
  /** Gruppen: 1 = interner Zauberername, 2 = Rang, 3 = Fortschritt in Prozent. */
  rankLine: RegExp;
  /** Gruppe 1 = Shop-Art (z. B. NewSpell). */
  storeLine: RegExp;
  runStartPrefix: string;
  runEndingContains: string;
  /** Interner Zauberername im Log → ID der App. */
  wizardNames: ReadonlyMap<string, WizardId>;
  /** Zauberer der App, die es in dieser Spielversion nicht gibt. */
  missingWizards: ReadonlySet<WizardId>;
}

const WIZARD_IDS: ReadonlySet<string> = new Set(WIZARDS.map((w) => w.id));

function isWizardId(value: unknown): value is WizardId {
  return typeof value === 'string' && WIZARD_IDS.has(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requireString(obj: Record<string, unknown>, key: string): string {
  const value = obj[key];
  if (typeof value !== 'string' || value === '') throw new Error(`Parser-Regeln: „${key}“ fehlt oder ist leer.`);
  return value;
}

function compileRegex(obj: Record<string, unknown>, key: string): RegExp {
  const source = requireString(obj, key);
  try {
    return new RegExp(source);
  } catch {
    throw new Error(`Parser-Regeln: „${key}“ ist kein gültiger regulärer Ausdruck.`);
  }
}

/** Prüft eine Regeldatei und wandelt sie in fertige Regeln um. Wirft bei ungültigem Inhalt. */
export function compileRules(raw: unknown): ParserRules {
  if (!isRecord(raw)) throw new Error('Parser-Regeln: Objekt erwartet.');
  const gameVersion = requireString(raw, 'gameVersion');

  const patterns = raw.patterns;
  if (!isRecord(patterns)) throw new Error('Parser-Regeln: „patterns“ fehlt.');

  const names = raw.wizardNames;
  if (!isRecord(names)) throw new Error('Parser-Regeln: „wizardNames“ fehlt.');
  const wizardNames = new Map<string, WizardId>();
  for (const [logName, id] of Object.entries(names)) {
    if (!isWizardId(id)) throw new Error(`Parser-Regeln: unbekannte Zauberer-ID „${String(id)}“ für ${logName}.`);
    wizardNames.set(logName, id);
  }

  const missingRaw = raw.missingWizards ?? [];
  if (!Array.isArray(missingRaw)) throw new Error('Parser-Regeln: „missingWizards“ muss eine Liste sein.');
  const mapped = new Set(wizardNames.values());
  const missingWizards = new Set<WizardId>();
  for (const id of missingRaw) {
    if (!isWizardId(id)) throw new Error(`Parser-Regeln: unbekannte Zauberer-ID „${String(id)}“ in missingWizards.`);
    if (mapped.has(id)) throw new Error(`Parser-Regeln: „${id}“ steht zugleich in wizardNames und missingWizards.`);
    missingWizards.add(id);
  }

  return {
    gameVersion,
    rankLine: compileRegex(patterns, 'rankLine'),
    storeLine: compileRegex(patterns, 'storeLine'),
    runStartPrefix: requireString(patterns, 'runStartPrefix'),
    runEndingContains: requireString(patterns, 'runEndingContains'),
    wizardNames,
    missingWizards,
  };
}

/** Regeln für die aktuell unterstützte Spielversion. */
export const DEFAULT_RULES: ParserRules = compileRules(rawRules);