import type { Outfit, SpellId, Wizard, WizardId } from '../types';

/**
 * Alle 16 Zauberer. Start- und Ascension-Zauber stammen aus der Projektvorgabe und
 * den Zauberer-Seiten auf thespellbrigade.wiki.gg (Archiv Mai 2026 und Wiki-API Dezember 2026).
 * Signature-Boni gelten laut Wiki nur für den Signature-Zauber des Zauberers.
 * Nicht belegte Startzauber und Passives sind null, bis sie verifiziert sind.
 * Die UI zeigt null als "nicht verifiziert" an.
 */
export const WIZARDS: readonly Wizard[] = [
  {
    id: 'reginald',
    name: 'Reginald',
    color: '#60A5FA',
    standardSpell: 'astral-orbs',
    ascensionSpell: 'bell-march',
    passiveDe:
      'Passiv: +2 Luck, +10 % Chance auf Heiltränke und Magnete. Signature-Bonus auf Astral Orbs: +25 % Spell Size, −12 % Cooldown.',
    roleDe: 'Flächen-Allrounder mit Glück-Bonus',
    source: 'spielwert',
  },
  {
    id: 'sun-mage',
    name: 'Sun Mage',
    color: '#FBBF24',
    standardSpell: 'solar-pulse',
    ascensionSpell: 'chthonic-charge',
    passiveDe:
      'Passiv: +7 % Dodge, +7 % Move Speed auf Straßen und Umweltgefahren, −25 % Hitbox. Signature-Bonus auf Solar Pulse: +33 % Spell Size.',
    roleDe: 'Flächenpuls; Ascension: Ansturm mit hohem Einzeltreffer',
    source: 'spielwert',
  },
  {
    id: 'moon-mage',
    name: 'Moon Mage',
    color: '#C4B5FD',
    standardSpell: 'moonerang',
    ascensionSpell: 'scepter-mesh',
    passiveDe: 'Signature-Bonus auf Moonerang: +25 % Spell Size, +12 % Range.',
    roleDe: 'Mehrfachtreffer; Ascension: Flächenkontrolle',
    source: 'spielwert',
  },
  {
    id: 'ludwig',
    name: 'Ludwig',
    color: '#F87171',
    standardSpell: 'arcane-broadsword',
    ascensionSpell: 'talon-slash',
    passiveDe:
      'Passiv: immun gegen Elementareffekte, +25 % Hitbox, +12 Armor, −10 % Move Speed. Signature-Bonus auf Arcane Broadsword: +25 % Spell Size, −8 % Cooldown.',
    roleDe: 'Nahkampf-Schadensquelle',
    source: 'spielwert',
  },
  {
    id: 'aldric',
    name: 'Aldric',
    color: '#2DD4BF',
    standardSpell: 'aether-beam',
    ascensionSpell: 'solar-pulse',
    passiveDe:
      'Passiv: +60 % Revive Speed, +1 Health Regeneration, +25 % Heal Efficiency. Signature-Bonus auf Aether Beam: +8 % Damage, −4 % Cooldown.',
    roleDe: 'Strahl-Schaden auf Distanz',
    source: 'spielwert',
  },
  {
    id: 'wizard-king',
    name: 'Wizard King',
    color: '#F59E0B',
    standardSpell: 'magic-missile',
    ascensionSpell: 'spear-barrage',
    passiveDe:
      'Passiv: +10 % Critical Chance. Signature-Bonus auf Magic Missile: +20 % Duration, −8 % Cooldown, +8 % Spell Size.',
    roleDe: 'Crit-Projektile; Ascension: Salven-Schaden',
    source: 'spielwert',
  },
  {
    id: 'kavin',
    name: 'Kavin',
    color: '#4ADE80',
    standardSpell: 'rocky-road',
    ascensionSpell: 'necro-whirl',
    passiveDe:
      'Passiv: erhält XP, wenn er Schaden nimmt (+0,025 % pro Schadenspunkt). Signature-Bonus auf Rocky Road: +33 % Spell Size, +8 % Damage.',
    roleDe: 'Schadensspur & XP durch Selbstschaden; Ascension: Nahbereichs-Wirbel',
    source: 'spielwert',
  },
  {
    id: 'maggie',
    name: 'Maggie',
    color: '#F472B6',
    standardSpell: 'aurora-wings',
    ascensionSpell: 'vengeful-sprout',
    passiveDe:
      'Signature-Bonus auf Aurora Wings: −12 % Cooldown. Passiv: findet Objectives schneller und kennt die Position von Heiltränken, Magneten und Relics.',
    roleDe: 'Erkundung & Mehrfachtreffer; Ascension: Schaden über Zeit',
    source: 'spielwert',
  },
  {
    id: 'hatti',
    name: 'Hatti',
    color: '#FB923C',
    standardSpell: 'cardinal-runes',
    ascensionSpell: 'swirl-sickle',
    passiveDe:
      'Signature-Bonus auf Cardinal Runes (früher „Rune Burst“): +20 % Spell Size, +12 % Duration, −8 % Cooldown. Passiv: +6 % Damage, −300 Max Health, nimmt 15 % mehr Elementarschaden.',
    roleDe: 'Glaskanone; Ascension: Mehrfachtreffer',
    source: 'spielwert',
  },
  {
    id: 'balthazar',
    name: 'Balthazar',
    color: '#818CF8',
    standardSpell: 'talon-slash',
    ascensionSpell: 'aether-beam',
    passiveDe:
      'Signature-Bonus auf Talon Slash: +35 % Spell Size, +12 % Damage. Passiv: Signature-Zauber hat Lifesteal; kann Mitspieler wiederbeleben, während er selbst am Boden liegt.',
    roleDe: 'Nahkampf mit Lifesteal; Ascension: Strahl auf Distanz',
    source: 'spielwert',
  },
  {
    id: 'star-mage',
    name: 'Star Mage',
    color: '#FDE047',
    standardSpell: 'falling-stars',
    ascensionSpell: 'cardinal-runes',
    passiveDe: 'Passiv: +15 % Elementarschaden. Signature-Bonus auf Falling Stars: −12 % Cooldown.',
    roleDe: 'Flächen-Bombardement',
    source: 'spielwert',
  },
  {
    id: 'bryony',
    name: 'Bryony',
    color: '#A3E635',
    standardSpell: 'vengeful-sprout',
    ascensionSpell: 'arcane-broadsword',
    passiveDe: 'Signature-Bonus auf Vengeful Sprout: +25 % Spell Size, +12 % Damage Rate.',
    roleDe: 'Schaden über Zeit; Ascension: Nahkampf-Schadensquelle',
    source: 'spielwert',
  },
  {
    id: 'campanelli',
    name: 'Campanelli',
    color: '#E879F9',
    standardSpell: 'phantom-blades',
    ascensionSpell: 'hex-bomb',
    passiveDe: 'Signature-Bonus auf Phantom Blades: +25 % Spell Size, −12 % Cooldown.',
    roleDe: 'Klingen-Mehrfachtreffer; Ascension: Explosiver Flächenschaden',
    source: 'spielwert',
  },
  {
    id: 'pipwick',
    name: 'Pipwick',
    color: '#67E8F9',
    standardSpell: 'impish-havoc',
    ascensionSpell: 'aurora-wings',
    passiveDe: 'Signature-Bonus auf Impish Havoc: +12 % Spell Duration.',
    roleDe: 'Chaos-Mehrfachtreffer; Ascension: Flächen-Mehrfachtreffer',
    source: 'spielwert',
  },
  {
    id: 'knelly',
    name: 'Knelly',
    color: '#FCA5A5',
    standardSpell: 'bell-march',
    ascensionSpell: 'rocky-road',
    passiveDe:
      'Passiv: wirft Schaden auf den Angreifer zurück und explodiert beim Tod. Signature-Bonus auf Bell March: +12 % Cast Speed.',
    roleDe: 'Zonen-Kontrolle mit Schadensrückwurf',
    source: 'spielwert',
  },
  {
    id: 'eugenie',
    name: 'Eugenie',
    color: '#94A3B8',
    standardSpell: 'seismic-slam',
    ascensionSpell: 'impish-havoc',
    passiveDe:
      'Passiv laut Wiki: +25 % Spell Size, +10 % Damage. Signature-Bonus auf Seismic Slam: ebenfalls +25 % Spell Size, +10 % Damage (im Wiki doppelt eingetragen). Ascension-Outfit Imp Whisperer Eugenie startet mit Impish Havoc.',
    roleDe: 'Nahbereichs-Flächenschaden',
    source: 'spielwert',
  },
];

const WIZARD_BY_ID: ReadonlyMap<WizardId, Wizard> = new Map(WIZARDS.map((w) => [w.id, w]));

export function getWizard(id: WizardId): Wizard {
  const found = WIZARD_BY_ID.get(id);
  if (!found) {
    throw new Error(`Unbekannter Zauberer: ${id}`);
  }
  return found;
}

/** Startzauber für das gewählte Outfit; null, wenn nicht verifiziert */
export function getStartSpell(wizard: Wizard, outfit: Outfit): SpellId | null {
  return outfit === 'ascension' ? wizard.ascensionSpell : wizard.standardSpell;
}