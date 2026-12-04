import type { Realm, RealmId } from '../types';

/**
 * Die 5 Realms. Hazards der ersten vier stammen aus der Projektvorgabe,
 * The Sinking Murk aus den Steam-Patchnotes vom 25.11. und 30.11.2026 (Version 1.3.2).
 */
export const REALMS: readonly Realm[] = [
  {
    id: 'verdant-meadows',
    name: 'Verdant Meadows',
    color: '#22C55E',
    hazards: [{ name: 'Roads', effectDe: 'Straßen geben einen anhaltenden Speed-Boost.' }],
    tacticsDe: [
      'Wellen über Straßen kiten: du bist schneller als die Gegner.',
      'Zwischen Objectives über Straßen reisen, das spart Zeit.',
    ],
    source: 'spielwert',
  },
  {
    id: 'frozen-ancients',
    name: 'Frozen Ancients',
    color: '#38BDF8',
    hazards: [
      { name: 'Ice Patches', effectDe: 'Auf Eisflächen rutschst du.' },
      { name: 'Frost Branches', effectDe: 'Verlangsamen; durch mehrfaches Betreten plattgelaufen, dann schwächerer Slow.' },
      { name: 'Geysers', effectDe: 'Knockback plus prozentualer Schaden an Nicht-Bossen.' },
    ],
    tacticsDe: [
      'Wellen über Geysire ziehen: prozentualer Schaden trifft auch dicke Gegner.',
      'Frost Branches auf deinen Laufwegen früh plattlaufen.',
      'Eisflächen nur betreten, wenn die Rutschrichtung frei ist.',
    ],
    source: 'spielwert',
  },
  {
    id: 'pyrestorm-pit',
    name: 'Pyrestorm Pit',
    color: '#EF4444',
    hazards: [
      { name: 'Lava', effectDe: 'Tick-Schaden, der mit der Zeit steigt: kurze Sprünge sind wenig tödlich.' },
      { name: 'Tornados', effectDe: 'Übernehmen das Element der Zauber, die sie treffen.' },
    ],
    tacticsDe: [
      'Tornados mit deinem Hauptelement treffen: sie tragen den Status in die Welle.',
      'Lava nur kurz queren, nie darin stehen bleiben.',
      'Im Co-Op absprechen, wer Tornados infundiert, damit sie nicht ständig wechseln.',
    ],
    source: 'spielwert',
  },
  {
    id: 'astral-riftlands',
    name: 'Astral Riftlands',
    color: '#A855F7',
    hazards: [
      { name: 'Currents', effectDe: 'Strömungen bewegen dich und Pickups wie Scrolls und Pilze.' },
    ],
    tacticsDe: [
      'Pickups in der Strömung früh einsammeln, bevor sie wegtreiben.',
      'Gegen die Strömung laufen geht, kostet aber Tempo: Fluchtweg mit der Strömung planen.',
    ],
    source: 'spielwert',
  },
  {
    id: 'sinking-murk',
    name: 'The Sinking Murk',
    color: '#A16207',
    hazards: [
      {
        name: 'Mud',
        effectDe:
          'Du sinkst im Schlamm ein und musst dich herauswinden. Seit Patch 1.3.2 nachsichtiger für Spieler und härter für Gegner.',
      },
      {
        name: 'Ritual Sites',
        effectDe: 'Lösen zufällige gute oder schlechte Auren aus, für Zauberer und Monster.',
      },
      {
        name: 'Infected Enemies',
        effectDe: 'Flesh Crabs, Shamans und Hermit Crabs sind infiziert und verhalten sich anders als in anderen Realms.',
      },
    ],
    tacticsDe: [
      'Seit Patch 1.3.2 bremst Schlamm Gegner stärker als dich: Wellen durch den Schlamm ziehen.',
      'Ritual Sites sind ein Glücksspiel: nur auslösen, wenn du eine schlechte Aura überleben kannst.',
      'Das Realm hat drei Map-Varianten: Laufwege nicht auswendig planen, sondern beim Start prüfen.',
    ],
    source: 'spielwert',
  },
];

export function getRealm(id: RealmId): Realm {
  const found = REALMS.find((r) => r.id === id);
  if (!found) {
    throw new Error(`Unbekanntes Realm: ${id}`);
  }
  return found;
}