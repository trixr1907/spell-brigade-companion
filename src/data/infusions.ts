import type { AdvancedInfusion, AdvancedInfusionId, ElementId, ElementInfo } from '../types';

/** Feste Reihenfolge für Matrix-Zeilen und -Spalten */
export const ELEMENT_ORDER: readonly ElementId[] = ['fire', 'lightning', 'acid', 'ice', 'dark'];

export const ELEMENTS: Record<ElementId, ElementInfo> = {
  fire: {
    id: 'fire',
    name: 'Fire',
    nameDe: 'Feuer',
    status: 'Afterburn',
    statusDe: 'Nachbrennen (Schaden über Zeit)',
    color: '#F97316',
  },
  lightning: {
    id: 'lightning',
    name: 'Lightning',
    nameDe: 'Blitz',
    status: 'Sparks',
    statusDe: 'Funken springen auf Gegner in der Nähe',
    color: '#EAB308',
  },
  acid: {
    id: 'acid',
    name: 'Acid',
    nameDe: 'Säure',
    status: 'Acid',
    statusDe: 'Senkt die Resistenz getroffener Gegner',
    color: '#84CC16',
  },
  ice: {
    id: 'ice',
    name: 'Ice',
    nameDe: 'Eis',
    status: 'Slow',
    statusDe: 'Verlangsamt Gegner',
    color: '#38BDF8',
  },
  dark: {
    id: 'dark',
    name: 'Dark',
    nameDe: 'Dunkel',
    status: 'Corruption',
    statusDe: 'Korrumpierte Gegner greifen Nicht-Korrumpierte an',
    color: '#A855F7',
  },
};

/**
 * Alle 15 Advanced Infusions. Effekte stammen aus der Projektvorgabe (spielwert).
 * Tier, Tags, Archetypen und Tipps sind Einschätzungen für die Schnellentscheidung.
 */
export const INFUSIONS: readonly AdvancedInfusion[] = [
  {
    id: 'wildfire',
    name: 'Wildfire',
    elements: ['fire', 'fire'],
    effectDe: 'Afterburn kann kritisch treffen und skaliert mit Crit-Damage.',
    tags: ['crit-scaling', 'boss-killer'],
    archetypes: ['high-base', 'dot'],
    warningsDe: ['Ohne Crit-Chance und Crit-Damage in der Stat-Prio bleibt der Bonus klein.'],
    tier: 'S',
    tipDe: 'Erste Wahl für Crit-Builds mit hohem Grundschaden.',
    source: 'spielwert',
  },
  {
    id: 'plasma',
    name: 'Plasma',
    elements: ['fire', 'lightning'],
    effectDe: 'Sparks übertragen Afterburn auf weitere Gegner.',
    tags: ['crowd-control'],
    archetypes: ['multi-hit', 'aoe'],
    warningsDe: [],
    tier: 'A',
    tipDe: 'Verteilt Afterburn in dichten Wellen von selbst weiter.',
    source: 'spielwert',
  },
  {
    id: 'brimstone',
    name: 'Brimstone',
    elements: ['fire', 'acid'],
    effectDe: 'Afterburn plus Corrosion plus Flächen-Splash.',
    tags: ['boss-killer', 'crowd-control', 'friendly-fire'],
    archetypes: ['aoe', 'high-base'],
    warningsDe: ['Zusätzliche Fläche: im Co-Op Abstand zu Mitspielern halten.'],
    tier: 'S',
    tipDe: 'Stark gegen Wellen und Bosse gleichzeitig.',
    source: 'spielwert',
  },
  {
    id: 'frostbite',
    name: 'Frostbite',
    elements: ['fire', 'ice'],
    effectDe: 'Afterburn plus Slow plus leichter Knockback.',
    tags: ['crowd-control'],
    archetypes: ['aoe', 'multi-hit'],
    warningsDe: ['Knockback kann Gegner aus deinen eigenen Flächenzaubern schieben.'],
    tier: 'A',
    tipDe: 'Sicherer Allrounder, wenn du Abstand zu Wellen brauchst.',
    source: 'spielwert',
  },
  {
    id: 'hellfire',
    name: 'Hellfire',
    elements: ['fire', 'dark'],
    effectDe: 'Corruption plus Afterburn; Korrumpierte übertragen Afterburn.',
    tags: ['crowd-control', 'coop-strong'],
    archetypes: ['aoe', 'dot'],
    warningsDe: [],
    tier: 'A',
    tipDe: 'Korrumpierte Gegner tragen das Feuer in die Welle.',
    source: 'spielwert',
  },
  {
    id: 'thunder',
    name: 'Thunder',
    elements: ['lightning', 'lightning'],
    effectDe: 'Sparks plus starker Blitzschlag beim Initialtreffer.',
    tags: ['boss-killer', 'friendly-fire'],
    archetypes: ['high-base', 'single-target'],
    warningsDe: ['Zusätzliche Einschläge: im Co-Op auf Positionierung achten.'],
    tier: 'S',
    tipDe: 'Belohnt seltene, harte Treffer, gut gegen Bosse.',
    source: 'spielwert',
  },
  {
    id: 'flux',
    name: 'Flux',
    elements: ['lightning', 'acid'],
    effectDe: 'Sparks plus Acid; skaliert mit Initial-Crit.',
    tags: ['crit-scaling'],
    archetypes: ['high-base', 'single-target'],
    warningsDe: ['Braucht Crit-Chance, sonst nur durchschnittlich.'],
    tier: 'A',
    tipDe: 'Senkt Resistenzen auf mehreren Zielen gleichzeitig.',
    source: 'spielwert',
  },
  {
    id: 'glint',
    name: 'Glint',
    elements: ['lightning', 'ice'],
    effectDe: 'Sparks plus Slow; skaliert mit Initial-Crit.',
    tags: ['crit-scaling', 'crowd-control'],
    archetypes: ['multi-hit', 'aoe'],
    warningsDe: ['Slow wirkt auf Bosse wegen der Eis-Resistenz schwächer.'],
    tier: 'A',
    tipDe: 'Verlangsamt ganze Wellen über die Funken.',
    source: 'spielwert',
  },
  {
    id: 'shadowbolt',
    name: 'Shadowbolt',
    elements: ['lightning', 'dark'],
    effectDe: 'Sparks plus Corruption; skaliert mit Initial-Crit.',
    tags: ['crit-scaling', 'crowd-control'],
    archetypes: ['multi-hit', 'aoe'],
    warningsDe: [],
    tier: 'A',
    tipDe: 'Verteilt Corruption schnell über die Welle.',
    source: 'spielwert',
  },
  {
    id: 'corrosion',
    name: 'Corrosion',
    elements: ['acid', 'acid'],
    effectDe: 'Acid plus Weakness: Gegner verursachen weniger Schaden.',
    tags: ['coop-strong', 'boss-killer'],
    archetypes: ['multi-hit', 'dot'],
    warningsDe: ['Unter Mortality schützt Weakness nicht, weil jeder Monstertreffer tödlich ist.'],
    tier: 'A',
    tipDe: 'Defensivste Kombi, stark im Co-Op und gegen Bosse.',
    source: 'spielwert',
  },
  {
    id: 'miasma',
    name: 'Miasma',
    elements: ['acid', 'ice'],
    effectDe: 'Acid plus Slow plus Knockback auf umliegende Gegner.',
    tags: ['crowd-control'],
    archetypes: ['aoe'],
    warningsDe: ['Knockback zerstreut Gruppen, die du gerade bündeln willst.'],
    tier: 'A',
    tipDe: 'Hält Wellen auf Abstand und senkt dabei ihre Resistenz.',
    source: 'spielwert',
  },
  {
    id: 'blight',
    name: 'Blight',
    elements: ['acid', 'dark'],
    effectDe: 'Corruption plus Acid; Korrumpierte übertragen Acid.',
    tags: ['crowd-control', 'coop-strong'],
    archetypes: ['aoe', 'dot'],
    warningsDe: [],
    tier: 'A',
    tipDe: 'Macht die ganze Welle anfällig für den Schaden des Teams.',
    source: 'spielwert',
  },
  {
    id: 'frost',
    name: 'Frost',
    elements: ['ice', 'ice'],
    effectDe: 'Starker Slow plus Chance auf Freeze.',
    tags: ['crowd-control'],
    archetypes: ['multi-hit', 'aoe'],
    warningsDe: ['Bosse haben erhöhte Eis-Resistenz: als Boss-Konter schwach.'],
    tier: 'B',
    tipDe: 'Reine Kontrolle für Wellen, nicht für Bosskämpfe.',
    source: 'spielwert',
  },
  {
    id: 'wither',
    name: 'Wither',
    elements: ['ice', 'dark'],
    effectDe: 'Corruption plus Slow; Korrumpierte übertragen Slow.',
    tags: ['crowd-control', 'coop-strong'],
    archetypes: ['aoe'],
    warningsDe: ['Slow wirkt auf Bosse wegen der Eis-Resistenz schwächer.'],
    tier: 'A',
    tipDe: 'Bremst Wellen flächig, gut zum Reviven im Co-Op.',
    source: 'spielwert',
  },
  {
    id: 'void',
    name: 'Void',
    elements: ['dark', 'dark'],
    effectDe: 'Corruption; Korrumpierte übertragen Corruption weiter.',
    tags: ['crowd-control'],
    archetypes: ['aoe', 'multi-hit'],
    warningsDe: ['Kaum Zusatzschaden: der Rest des Builds muss den Schaden liefern.'],
    tier: 'A',
    tipDe: 'Lässt Wellen sich gegenseitig zerlegen.',
    source: 'spielwert',
  },
];

const pairKey = (a: ElementId, b: ElementId): string => [a, b].sort().join('+');

const INFUSION_BY_PAIR: ReadonlyMap<string, AdvancedInfusion> = new Map(
  INFUSIONS.map((inf) => [pairKey(inf.elements[0], inf.elements[1]), inf]),
);

const INFUSION_BY_ID: ReadonlyMap<AdvancedInfusionId, AdvancedInfusion> = new Map(
  INFUSIONS.map((inf) => [inf.id, inf]),
);

/** Symmetrische Kombination: combineElements(a, b) === combineElements(b, a) */
export function combineElements(a: ElementId, b: ElementId): AdvancedInfusion {
  const found = INFUSION_BY_PAIR.get(pairKey(a, b));
  if (!found) {
    throw new Error(`Keine Advanced Infusion für ${a} + ${b} definiert`);
  }
  return found;
}

export function getInfusion(id: AdvancedInfusionId): AdvancedInfusion {
  const found = INFUSION_BY_ID.get(id);
  if (!found) {
    throw new Error(`Unbekannte Infusion: ${id}`);
  }
  return found;
}