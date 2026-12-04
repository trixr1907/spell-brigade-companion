import type { Boss, BossId, Objective } from '../types';

/** Objectives und Varianten laut Projektvorgabe; Lösungstipps sind Einschätzungen. */
export const OBJECTIVES: readonly Objective[] = [
  {
    id: 'rifts',
    name: 'Rifts',
    summaryDe: 'Rift verteidigen, bis der Fortschritt voll ist.',
    variants: [
      { name: 'Shrinking Rift', tipDe: 'Der Rift schrumpft mit dem Fortschritt: am Ende eng zusammenstehen.' },
      { name: 'Multiple Small Rifts', tipDe: 'Im Co-Op aufteilen, solo den nächsten Rift zuerst.' },
    ],
    tipsDe: ['Flächenzauber vorher auf die Zone ausrichten.'],
    source: 'spielwert',
  },
  {
    id: 'shrines',
    name: 'Sacrifice & Death Shrine',
    summaryDe: 'Schreine, die einen Einsatz verlangen.',
    variants: [
      { name: 'Sacrifice Shrine', tipDe: 'Nur aktivieren, wenn genug Leben übrig ist.' },
      { name: 'Death Shrine', tipDe: 'Mit vollem Leben und freiem Fluchtweg starten.' },
    ],
    tipsDe: ['Unter Torment oder Mortality Schreine nur mit Plan angehen.'],
    source: 'spielwert',
  },
  {
    id: 'bewitched-fungi',
    name: 'Bewitched Fungi',
    summaryDe: 'Verzauberte Pilze einsammeln oder zerstören.',
    variants: [
      { name: 'Fleeing Mushrooms', tipDe: 'Mit Slow-Infusions (Ice) einbremsen, dann einsammeln.' },
      { name: 'Explosive Mushrooms', tipDe: 'Aus der Distanz auslösen, im Co-Op vorher ansagen.' },
    ],
    tipsDe: ['In Astral Riftlands treiben Pilze mit der Strömung.'],
    source: 'spielwert',
  },
  {
    id: 'golden-crabs',
    name: 'Golden Crabs',
    summaryDe: 'Goldene Krabben jagen.',
    variants: [
      { name: 'Crablodon', tipDe: 'Großes Ziel: Boss-Infusions wie Thunder oder Wildfire nutzen.' },
      { name: 'Mothercrab', tipDe: 'Kleine Krabben zuerst mit Flächenzaubern räumen.' },
    ],
    tipsDe: ['Krabben fliehen: mit Slow einbremsen.'],
    source: 'spielwert',
  },
  {
    id: 'statues',
    name: 'Statues',
    summaryDe: 'Statuen aktivieren.',
    variants: [],
    tipsDe: ['Welle vorher klären, dann ungestört aktivieren.'],
    source: 'spielwert',
  },
  {
    id: 'spell-cores',
    name: 'Spell Cores',
    summaryDe: 'Spell Cores zum Ziel bringen.',
    variants: [{ name: 'Heavy Cores', tipDe: 'Schwere Cores bremsen: Weg vorher freiräumen.' }],
    tipsDe: ['Im Co-Op trägt einer, die anderen räumen den Weg.'],
    source: 'spielwert',
  },
  {
    id: 'soul-sludge',
    name: 'Soul Sludge',
    summaryDe: 'Seelenschlamm beseitigen.',
    variants: [{ name: 'Dark Sludge', tipDe: 'Blockiert die Sicht: nicht blind hineinlaufen.' }],
    tipsDe: ['Flächenzauber räumen den Schlamm schneller.'],
    source: 'spielwert',
  },
  {
    id: 'mana-beasts',
    name: 'Mana Beasts',
    summaryDe: 'Mana-Bestien besiegen.',
    variants: [{ name: 'Lovestruck Followers', tipDe: 'Verliebte Follower begleiten die Bestie: Follower zuerst räumen.' }],
    tipsDe: ['Corruption lässt Follower aufeinander losgehen.'],
    source: 'spielwert',
  },
  {
    id: 'braziers',
    name: 'Braziers',
    summaryDe: 'Feuerschalen entzünden.',
    variants: [{ name: 'Sequence Copy', tipDe: 'Die gezeigte Reihenfolge nachmachen: erst merken, dann laufen.' }],
    tipsDe: ['Welle vorher klären, damit die Sequenz nicht unterbrochen wird.'],
    source: 'spielwert',
  },
];

/**
 * Endbosse. Für Mul'gath sind Mechaniken vorgegeben.
 * Für Sol'Phish und Broodmaw liegen keine verifizierten Mechaniken vor;
 * dort stehen nur allgemeine Boss-Regeln (z. B. erhöhte Eis-Resistenz).
 */
export const BOSSES: readonly Boss[] = [
  {
    id: 'solphish',
    name: "Sol'Phish",
    summaryDe: 'Keine verifizierten Mechanik-Details hinterlegt. Es gelten die allgemeinen Boss-Regeln.',
    dosDe: [
      'Boss-Infusions mit hohem Einzeltreffer: Thunder, Wildfire, Brimstone.',
      'Acid-Kombis senken die Resistenz für das ganze Team.',
    ],
    dontsDe: ['Frost nicht als Haupt-Infusion: Bosse haben erhöhte Eis-Resistenz.'],
    bestInfusions: ['thunder', 'wildfire', 'brimstone'],
    source: 'unverifiziert',
  },
  {
    id: 'mulgath',
    name: "Mul'gath",
    summaryDe: 'Wechselt die Resistenz je Phase; Minions heilen ihn sofort.',
    dosDe: [
      'Minions sofort fokussieren: jeder Minion heilt den Boss.',
      'Infusion an die Phasen-Resistenz anpassen und mehrere Elemente bereithalten.',
      "Dark-Infusions nutzen: Mul'gath kann korrumpiert werden.",
    ],
    dontsDe: [
      'Nicht nur auf den Boss schießen, solange Minions leben.',
      'Nicht auf ein einziges Element setzen.',
    ],
    bestInfusions: ['void', 'hellfire', 'blight', 'shadowbolt'],
    source: 'spielwert',
  },
  {
    id: 'broodmaw',
    name: 'Broodmaw',
    summaryDe: 'Keine verifizierten Mechanik-Details hinterlegt. Es gelten die allgemeinen Boss-Regeln.',
    dosDe: [
      'Boss-Infusions mit hohem Einzeltreffer: Thunder, Wildfire, Brimstone.',
      'Flächenzauber für Adds bereithalten.',
    ],
    dontsDe: ['Frost nicht als Haupt-Infusion: Bosse haben erhöhte Eis-Resistenz.'],
    bestInfusions: ['thunder', 'wildfire', 'brimstone'],
    source: 'unverifiziert',
  },
];

export function getBoss(id: BossId): Boss {
  const found = BOSSES.find((b) => b.id === id);
  if (!found) {
    throw new Error(`Unbekannter Boss: ${id}`);
  }
  return found;
}