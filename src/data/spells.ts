import type { Spell, SpellId } from '../types';

/**
 * Zauber mit Grundwerten und Augment-Namen von den Zauberseiten auf thespellbrigade.wiki.gg
 * (Wiki-API, Dezember 2026). "spielwert" bezieht sich auf Beschreibung und Zahlen.
 * Archetyp, Friendly-Fire-Risiko und Tier sind eigene Einschätzungen, kein Spielwert.
 * Clobbery und Gilded Arbalest haben noch keine Wiki-Seite und bleiben "unverifiziert".
 */
export const SPELLS: readonly Spell[] = [
  {
    id: 'clobbery',
    name: 'Clobbery',
    descriptionDe:
      'Neu seit dem Sinking-Murk-Update (25.11.2026): Fäuste nach Vorbild von Brotato. Schaden, Cast Speed und Reichweite stehen noch nicht im Wiki.',
    archetypes: ['melee', 'multi-hit'],
    friendlyFireRisk: 2,
    tier: 'B',
    source: 'unverifiziert',
  },
  {
    id: 'gilded-arbalest',
    name: 'Gilded Arbalest',
    descriptionDe:
      'Neu seit dem Sinking-Murk-Update (25.11.2026): Geschütztürme nach Vorbild von Brotato, von denen mehrere gleichzeitig stehen können (Patch 1.3.2 verbessert die Performance bei vielen Arbalests). Werte stehen noch nicht im Wiki.',
    archetypes: ['single-target', 'multi-hit'],
    friendlyFireRisk: 2,
    tier: 'B',
    source: 'unverifiziert',
  },
  {
    id: 'magic-missile',
    name: 'Magic Missile',
    descriptionDe:
      'Starkes Projektil, das Gegner durchschlägt: 140 Schaden, 0,44 Casts/s, Größe 0,98, Reichweite 9. Augments: Explosive Missile (Explosion 70 %), Missile Split, Seeking Missile. Startzauber von Wizard King.',
    archetypes: ['high-base', 'single-target'],
    friendlyFireRisk: 2,
    tier: 'A',
    source: 'spielwert',
  },
  {
    id: 'moonerang',
    name: 'Moonerang',
    descriptionDe:
      'Mondförmige Bumerangs, die immer zurückkehren und dabei zweimal treffen können: 57 Schaden, 0,53 Casts/s, Größe 0,95, Reichweite 4,85. Augments: Linger Moon, Apex Moon, Seeking Moonerang, Yoyo Moon. Startzauber von Moon Mage.',
    archetypes: ['multi-hit'],
    friendlyFireRisk: 2,
    tier: 'A',
    source: 'spielwert',
  },
  {
    id: 'phantom-blades',
    name: 'Phantom Blades',
    descriptionDe:
      'Fächer aus Dolchen nach vorne: 330 × 3 Schaden, 0,49 Casts/s, Größe 0,95, Lebensdauer 0,67 s. Augments: Healing Blades (Co-Op), Rear Blades, Multi-Blades, Blade Burst. Startzauber von Campanelli.',
    archetypes: ['high-base', 'multi-hit'],
    friendlyFireRisk: 3,
    tier: 'A',
    source: 'spielwert',
  },
  {
    id: 'impish-havoc',
    name: 'Impish Havoc',
    descriptionDe:
      'Beschwört Imps, die jeden Gegner in Reichweite angreifen: 128 Schaden, 0,21 Casts/s, Lebensdauer 4,4 s. Augments: Mult-Imp-Ly, Explosive Imps (Explosion 150 %), Impish Ambush. Startzauber von Pipwick, Ascension-Zauber von Eugenie.',
    archetypes: ['multi-hit', 'single-target'],
    friendlyFireRisk: 2,
    tier: 'A',
    source: 'spielwert',
  },
  {
    id: 'astral-orbs',
    name: 'Astral Orbs',
    descriptionDe:
      'Kugeln, die Gegner selbst ansteuern: 170 Schaden, 1,15 Casts/s, Reichweite 7,5. Augments: Orb Burst, Orb Split, Seeking Orbs (+15 % Base Damage). Startzauber von Reginald.',
    archetypes: ['single-target', 'multi-hit'],
    friendlyFireRisk: 2,
    tier: 'A',
    source: 'spielwert',
  },
  {
    id: 'bell-march',
    name: 'Bell March',
    descriptionDe:
      'Verteilt Glocken, die beim Läuten explodieren: 142 Schaden, 0,25 Casts/s, Größe 4, Lebensdauer 6,5 s, Reichweite 7. Augments: Healing Bell (Co-Op), Armored Bells, Growing Bells, Crit Bells. Startzauber von Knelly, Ascension-Zauber von Reginald.',
    archetypes: ['aoe', 'high-base'],
    friendlyFireRisk: 3,
    tier: 'A',
    source: 'spielwert',
  },
  {
    id: 'chthonic-charge',
    name: 'Chthonic Charge',
    descriptionDe:
      'Legt Energieminen, die nach Zeit oder beim Betreten explodieren: 134 Schaden, 0,6 Casts/s, Größe 1,7. Augments: Chthonic Healing (Co-Op), Chthonic Burst, Chthonic Stalking. Ascension-Zauber von Sun Mage.',
    archetypes: ['aoe', 'high-base'],
    friendlyFireRisk: 3,
    tier: 'A',
    source: 'spielwert',
  },
  {
    id: 'scepter-mesh',
    name: 'Scepter Mesh',
    descriptionDe:
      'Goldene Zepter mit Energiewänden dazwischen: bis 47 Schaden bei 3 Ticks/s, je länger die Wand, desto schwächer. Cooldown 12,5 s, Dauer 10 s. Augments: Connecting Scepters, Scepter Extension, Explosive Scepters (Explosion 200 %). Ascension-Zauber von Moon Mage (Outfit „Scepter Mage“).',
    archetypes: ['aoe', 'dot'],
    friendlyFireRisk: 3,
    tier: 'A',
    source: 'spielwert',
  },
  {
    id: 'arcane-broadsword',
    name: 'Arcane Broadsword',
    descriptionDe:
      'Großes Schwert, das um dich kreist: 128 Schaden, 0,2 Casts/s, 2 Umdrehungen, Größe 1,84. Augments: Sword Heft, Sword Brace, Sword Forge. Startzauber von Ludwig, Ascension-Zauber von Bryony.',
    archetypes: ['melee', 'aoe'],
    friendlyFireRisk: 2,
    tier: 'A',
    source: 'spielwert',
  },
  {
    id: 'talon-slash',
    name: 'Talon Slash',
    descriptionDe:
      'Kurzer, schneller Hieb mit einem Fledermausflügel: 138 Schaden, 0,75 Casts/s, Größe 3, Lebensdauer 0,5 s, Reichweite 2. Augments: Healing Talon (Co-Op), Talon Prowl, Talon Burst, Shadow Talon. Startzauber von Balthazar, Ascension-Zauber von Ludwig.',
    archetypes: ['melee', 'aoe'],
    friendlyFireRisk: 2,
    tier: 'A',
    source: 'spielwert',
  },
  {
    id: 'aether-beam',
    name: 'Aether Beam',
    descriptionDe:
      'Strahl zum nächsten Gegner mit Dauerschaden: 104 Schaden, 1,9 Casts/s, Reichweite 7,5. Augments: Healing Beam (Co-Op), Multi Beam, Seeking Beam (+35 % Schaden). Startzauber von Aldric, Ascension-Zauber von Balthazar.',
    archetypes: ['single-target', 'multi-hit'],
    friendlyFireRisk: 4,
    tier: 'S',
    source: 'spielwert',
  },
  {
    id: 'solar-pulse',
    name: 'Solar Pulse',
    descriptionDe:
      'Aura aus Sonnenenergie, die alles in Reichweite trifft: 51 Schaden, 1,8 Casts/s, Größe 2,23. Augments: Solar Healing (Co-Op), Solar Surge, Solar Cover, Solar Core. Startzauber von Sun Mage, Ascension-Zauber von Aldric.',
    archetypes: ['aoe', 'melee'],
    friendlyFireRisk: 3,
    tier: 'A',
    source: 'spielwert',
  },
  {
    id: 'spear-barrage',
    name: 'Spear Barrage',
    descriptionDe:
      'Speere schlagen in Formation auf Gegner ein: 80 Schaden, 0,53 Casts/s, Reichweite 15. Augments: Healing Spears (Co-Op), Multi Barrage, Multi-Spear, Lasting Spears. Ascension-Zauber von Wizard King.',
    archetypes: ['aoe', 'multi-hit'],
    friendlyFireRisk: 3,
    tier: 'A',
    source: 'spielwert',
  },
  {
    id: 'necro-whirl',
    name: 'Necro Whirl',
    descriptionDe:
      'Energie-Wirbel, die auf Distanz entstehen und alles darin treffen: 40 Schaden, 3 Ticks/s, 0,25 Casts/s, Größe 2, Lebensdauer 1,5 s, Reichweite 13. Augments: Healing Whirl (Co-Op), Multi-Whirl, Stalking Whirl. Ascension-Zauber von Kavin.',
    archetypes: ['aoe', 'dot'],
    friendlyFireRisk: 3,
    tier: 'A',
    source: 'spielwert',
  },
  {
    id: 'vengeful-sprout',
    name: 'Vengeful Sprout',
    descriptionDe:
      'Pflanzen, die Gegner in Reichweite angreifen: 119 Schaden, 1,35 Angriffe/s, 0,27 Casts/s, Größe 3, Lebensdauer 5 s. Augments: Healing Sprout (Co-Op), Stalking Sprout, Explosive Sprout, Growing Sprout. Startzauber von Bryony, Ascension-Zauber von Maggie.',
    archetypes: ['dot', 'multi-hit'],
    friendlyFireRisk: 2,
    tier: 'B',
    source: 'spielwert',
  },
  {
    id: 'swirl-sickle',
    name: 'Swirl Sickle',
    descriptionDe:
      'Rotierende Klingen, die um dich kreisen: 140 Schaden, 0,2 Casts/s, Größe 0,9, Lebensdauer 3 s, Reichweite 2,5. Augments: Explosive Sickle, Sickle Burst, Multi-Sickle, Yeet-Sickle. Ascension-Zauber von Hatti.',
    archetypes: ['melee', 'multi-hit'],
    friendlyFireRisk: 3,
    tier: 'A',
    source: 'spielwert',
  },
  {
    id: 'falling-stars',
    name: 'Falling Stars',
    descriptionDe:
      'Sterne fallen gezielt auf Monster: 201 Schaden, 0,87 Casts/s, Reichweite 13. Augments: Explosive Star (Explosion 50 %, kann separat critten), Multi-Star, Seeking Star (+35 % Schaden). Startzauber von Star Mage.',
    archetypes: ['high-base', 'single-target'],
    friendlyFireRisk: 4,
    tier: 'S',
    source: 'spielwert',
  },
  {
    id: 'cardinal-runes',
    name: 'Cardinal Runes',
    descriptionDe:
      'Vier Runensteine gleichzeitig in vier Richtungen: 118 × 4 Schaden, 1,46 Casts/s, Größe 0,95. Augments: Multi-Rune, Rune Burst, Rune Spiral. Startzauber von Hatti (früher „Rune Burst“ genannt), Ascension-Zauber von Star Mage.',
    archetypes: ['multi-hit', 'aoe'],
    friendlyFireRisk: 3,
    tier: 'A',
    source: 'spielwert',
  },
  {
    id: 'hex-bomb',
    name: 'Hex Bomb',
    descriptionDe:
      'Wirft eine große explosive Kugel hinter dich: 149 Schaden, 0,28 Casts/s, Größe 1,44. Augments: Healing Bomb (Co-Op), Bomb Split, Bouncing Bomb. Ascension-Zauber von Campanelli.',
    archetypes: ['aoe', 'high-base'],
    friendlyFireRisk: 5,
    tier: 'A',
    source: 'spielwert',
  },
  {
    id: 'aurora-wings',
    name: 'Aurora Wings',
    descriptionDe:
      'Vögel fliegen übers Feld und treffen mehrere Ziele: 165 Schaden, 0,4 Casts/s, Reichweite 8. Augments: Healing Wings (Co-Op), Relentless Wings, Explosive Wings (Explosion 100 %). Startzauber von Maggie, Ascension-Zauber von Pipwick.',
    archetypes: ['multi-hit', 'high-base'],
    friendlyFireRisk: 2,
    tier: 'B',
    source: 'spielwert',
  },
  {
    id: 'rocky-road',
    name: 'Rocky Road',
    descriptionDe:
      'Spur aus korrumpierten Mineralien, die alles in der Nähe trifft, auch dich selbst: 34 Schaden, 2 Ticks/s, Größe 2,3. Augments: Rocky Quake, Rocky Grind, Rocky Spike. Startzauber von Kavin, Ascension-Zauber von Knelly.',
    archetypes: ['aoe', 'dot'],
    friendlyFireRisk: 3,
    tier: 'B',
    source: 'spielwert',
  },
  {
    id: 'seismic-slam',
    name: 'Seismic Slam',
    descriptionDe:
      'Zwei Wände schlagen zusammen und zermalmen alles dazwischen: 180 Schaden, 0,35 Casts/s, Größe 3, Lebensdauer 0,2 s. Augments: Healing Slam (Co-Op), Long Slam, Spikey Slam, Wide Slam. Startzauber von Eugenie.',
    archetypes: ['aoe', 'high-base'],
    friendlyFireRisk: 4,
    tier: 'S',
    source: 'spielwert',
  },
];

const SPELL_BY_ID: ReadonlyMap<SpellId, Spell> = new Map(SPELLS.map((s) => [s.id, s]));

export function getSpell(id: SpellId): Spell {
  const found = SPELL_BY_ID.get(id);
  if (!found) {
    throw new Error(`Unbekannter Zauber: ${id}`);
  }
  return found;
}