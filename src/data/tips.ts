import type { Tip } from '../types';

/**
 * Kontext-Tipps für Zauberer, Realms und Co-Op.
 * Objective-, Boss- und Covenant-Tipps liegen in ihren eigenen Datenmodulen.
 */
export const TIPS: readonly Tip[] = [
  /* Zauberer */
  { id: 'w-reginald-1', category: 'wizard', titleDe: 'Orb vorausschicken', textDe: 'Astral Orbs auf den Weg der Welle legen, nicht auf ihre aktuelle Position.', priority: 2, filter: { wizardIds: ['reginald'] }, source: 'unverifiziert' },
  { id: 'w-reginald-2', category: 'wizard', titleDe: 'Typischer Fehler', textDe: 'Zu früh auf Crit gehen: erst Cooldown, sonst fehlt der Flächendruck.', priority: 3, filter: { wizardIds: ['reginald'] }, source: 'unverifiziert' },
  { id: 'w-sun-1', category: 'wizard', titleDe: 'Ansturm mit Ausgang', textDe: 'Chthonic Charge nur in Richtung freier Fläche, nie in eine Ecke.', priority: 1, filter: { wizardIds: ['sun-mage'] }, source: 'unverifiziert' },
  { id: 'w-sun-2', category: 'wizard', titleDe: 'Standard-Outfit', textDe: 'Der Standard-Startzauber ist hier nicht verifiziert: im Tracker per Dropdown wählen.', priority: 3, filter: { wizardIds: ['sun-mage'] }, source: 'unverifiziert' },
  { id: 'w-moon-1', category: 'wizard', titleDe: 'Netz zuerst', textDe: 'Scepter Mesh vor die Welle legen und dann durch das Netz kiten.', priority: 2, filter: { wizardIds: ['moon-mage'] }, source: 'unverifiziert' },
  { id: 'w-moon-2', category: 'wizard', titleDe: 'Standard-Outfit', textDe: 'Der Standard-Startzauber ist hier nicht verifiziert: im Tracker per Dropdown wählen.', priority: 3, filter: { wizardIds: ['moon-mage'] }, source: 'unverifiziert' },
  { id: 'w-ludwig-1', category: 'wizard', titleDe: 'Leben vor Crit', textDe: 'Ludwig steht im Getümmel: zwei Max-Health-Picks vor dem ersten Crit.', priority: 1, filter: { wizardIds: ['ludwig'] }, source: 'unverifiziert' },
  { id: 'w-ludwig-2', category: 'wizard', titleDe: 'Rückzug planen', textDe: 'Immer eine freie Seite lassen, Nahkämpfer sterben eingekesselt.', priority: 2, filter: { wizardIds: ['ludwig'] }, source: 'unverifiziert' },
  { id: 'w-aldric-1', category: 'wizard', titleDe: 'Strahl in die Mitte', textDe: 'Aether Beam auf die Mitte der Welle halten, dort treffen die meisten Ticks.', priority: 2, filter: { wizardIds: ['aldric'] }, source: 'unverifiziert' },
  { id: 'w-aldric-2', category: 'wizard', titleDe: 'Co-Op-Joker', textDe: 'Im Co-Op ist Healing Beam die stärkste Augmentation für Aldric.', priority: 1, filter: { wizardIds: ['aldric'], mode: 'coop' }, source: 'unverifiziert' },
  { id: 'w-king-1', category: 'wizard', titleDe: 'Salve bündeln', textDe: 'Nah genug an Bosse heran, damit alle Speere treffen.', priority: 2, filter: { wizardIds: ['wizard-king'] }, source: 'unverifiziert' },
  { id: 'w-king-2', category: 'wizard', titleDe: 'Standard-Outfit', textDe: 'Der Standard-Startzauber ist hier nicht verifiziert: im Tracker per Dropdown wählen.', priority: 3, filter: { wizardIds: ['wizard-king'] }, source: 'unverifiziert' },
  { id: 'w-kavin-1', category: 'wizard', titleDe: 'Rein in die Welle', textDe: 'Necro Whirl braucht Gegner um dich herum: aktiv in Gruppen laufen.', priority: 2, filter: { wizardIds: ['kavin'] }, source: 'unverifiziert' },
  { id: 'w-kavin-2', category: 'wizard', titleDe: 'Standard-Outfit', textDe: 'Der Standard-Startzauber ist hier nicht verifiziert: im Tracker per Dropdown wählen.', priority: 3, filter: { wizardIds: ['kavin'] }, source: 'unverifiziert' },
  { id: 'w-maggie-1', category: 'wizard', titleDe: 'Garten-Kiting', textDe: 'Gegner im Kreis über die Sprösslinge führen, damit der Schaden über Zeit wirkt.', priority: 2, filter: { wizardIds: ['maggie'] }, source: 'unverifiziert' },
  { id: 'w-maggie-2', category: 'wizard', titleDe: 'Standard-Outfit', textDe: 'Der Standard-Startzauber ist hier nicht verifiziert: im Tracker per Dropdown wählen.', priority: 3, filter: { wizardIds: ['maggie'] }, source: 'unverifiziert' },
  { id: 'w-hatti-1', category: 'wizard', titleDe: 'Cooldown zuerst', textDe: 'Mehr Sicheln bedeuten mehr Infusions-Treffer: Cooldown hat Vorrang.', priority: 2, filter: { wizardIds: ['hatti'] }, source: 'unverifiziert' },
  { id: 'w-hatti-2', category: 'wizard', titleDe: 'Standard-Outfit', textDe: 'Der Standard-Startzauber ist hier nicht verifiziert: im Tracker per Dropdown wählen.', priority: 3, filter: { wizardIds: ['hatti'] }, source: 'unverifiziert' },
  { id: 'w-balt-1', category: 'wizard', titleDe: 'Strahl auf Bosse', textDe: 'Thunder auf dem Strahl ist dein Boss-Schaden: Bosse nie aus dem Strahl lassen.', priority: 2, filter: { wizardIds: ['balthazar'] }, source: 'unverifiziert' },
  { id: 'w-balt-2', category: 'wizard', titleDe: 'Co-Op-Joker', textDe: 'Im Co-Op hat Healing Beam Vorrang vor jeder Schadens-Augmentation.', priority: 1, filter: { wizardIds: ['balthazar'], mode: 'coop' }, source: 'unverifiziert' },
  { id: 'w-star-1', category: 'wizard', titleDe: 'Erst bremsen, dann treffen', textDe: 'Gegner verlangsamen, bevor die Sterne fallen, sonst verpuffen Einschläge.', priority: 2, filter: { wizardIds: ['star-mage'] }, source: 'unverifiziert' },
  { id: 'w-star-2', category: 'wizard', titleDe: 'Co-Op-Gefahr', textDe: 'Falling Stars trifft Mitspieler: ohne Harmony vor dem Team stehen.', priority: 1, filter: { wizardIds: ['star-mage'], mode: 'coop' }, source: 'unverifiziert' },
  { id: 'w-bryony-1', category: 'wizard', titleDe: 'Platz schaffen', textDe: 'Erst mit Flächenzaubern räumen, dann mit der Klinge auf Bosse.', priority: 2, filter: { wizardIds: ['bryony'] }, source: 'unverifiziert' },
  { id: 'w-bryony-2', category: 'wizard', titleDe: 'Standard-Outfit', textDe: 'Der Standard-Startzauber ist hier nicht verifiziert: im Tracker per Dropdown wählen.', priority: 3, filter: { wizardIds: ['bryony'] }, source: 'unverifiziert' },
  { id: 'w-camp-1', category: 'wizard', titleDe: 'Bündeln, dann bomben', textDe: 'Gegner erst zu einer Gruppe ziehen, dann Hex Bomb auf die Mitte.', priority: 2, filter: { wizardIds: ['campanelli'] }, source: 'unverifiziert' },
  { id: 'w-camp-2', category: 'wizard', titleDe: 'Co-Op-Gefahr', textDe: 'Hex Bomb hat das höchste Friendly-Fire-Risiko: nur weit weg vom Team werfen.', priority: 1, filter: { wizardIds: ['campanelli'], mode: 'coop' }, source: 'unverifiziert' },
  { id: 'w-pip-1', category: 'wizard', titleDe: 'Früher Schaden fehlt', textDe: 'Aurora Wings allein ist schwach: Lv-5-Zauber mit hohem Grundschaden wählen.', priority: 2, filter: { wizardIds: ['pipwick'] }, source: 'unverifiziert' },
  { id: 'w-pip-2', category: 'wizard', titleDe: 'Standard-Outfit', textDe: 'Der Standard-Startzauber ist hier nicht verifiziert: im Tracker per Dropdown wählen.', priority: 3, filter: { wizardIds: ['pipwick'] }, source: 'unverifiziert' },
  { id: 'w-knelly-1', category: 'wizard', titleDe: 'Zone vorlegen', textDe: 'Bell March dorthin setzen, wo die Welle in zwei Sekunden ist.', priority: 2, filter: { wizardIds: ['knelly'] }, source: 'unverifiziert' },
  { id: 'w-knelly-2', category: 'wizard', titleDe: 'Rocky Road', textDe: 'Mit dem Ascension-Outfit in Kreisen laufen, damit Gegner der Spur folgen.', priority: 3, filter: { wizardIds: ['knelly'] }, source: 'unverifiziert' },
  { id: 'w-eug-1', category: 'wizard', titleDe: 'Schlag in die Welle', textDe: 'Seismic Slam lässt zwei Wände zusammenschlagen und trifft alles dazwischen: Gegner so ziehen, dass die Gruppe zwischen den Wänden steht.', priority: 2, filter: { wizardIds: ['eugenie'] }, source: 'unverifiziert' },
  { id: 'w-eug-2', category: 'wizard', titleDe: 'Ascension-Outfit', textDe: 'Imp Whisperer Eugenie startet mit Impish Havoc statt Seismic Slam. Im Konfigurator auf Ascension umschalten.', priority: 3, filter: { wizardIds: ['eugenie'] }, source: 'unverifiziert' },

  /* Realms */
  { id: 'r-sm-1', category: 'realm', titleDe: 'Schlamm nutzen', textDe: 'Seit Patch 1.3.2 hindert Schlamm Gegner stärker als dich: Wellen gezielt hindurchziehen.', priority: 1, filter: { realmIds: ['sinking-murk'] }, source: 'spielwert' },
  { id: 'r-sm-2', category: 'realm', titleDe: 'Ritual Sites', textDe: 'Die Aura ist zufällig gut oder schlecht und wirkt auch auf Monster: nicht mitten in einer großen Welle auslösen.', priority: 2, filter: { realmIds: ['sinking-murk'] }, source: 'unverifiziert' },
  { id: 'r-sm-3', category: 'realm', titleDe: 'Infizierte Gegner', textDe: 'Flesh Crabs, Shamans und Hermit Crabs verhalten sich hier anders: erste Begegnung mit Abstand beobachten.', priority: 2, filter: { realmIds: ['sinking-murk'] }, source: 'unverifiziert' },
  { id: 'r-vm-1', category: 'realm', titleDe: 'Straßen-Kiting', textDe: 'Auf Straßen bist du schneller als die Welle: dort kiten.', priority: 1, filter: { realmIds: ['verdant-meadows'] }, source: 'spielwert' },
  { id: 'r-fa-1', category: 'realm', titleDe: 'Geysir-Kiting', textDe: 'Wellen über Geysire ziehen: prozentualer Schaden trifft auch dicke Nicht-Boss-Gegner.', priority: 1, filter: { realmIds: ['frozen-ancients'] }, source: 'spielwert' },
  { id: 'r-fa-2', category: 'realm', titleDe: 'Frost Branches', textDe: 'Branches auf deinen Laufwegen früh mehrfach betreten, damit der Slow schwächer wird.', priority: 2, filter: { realmIds: ['frozen-ancients'] }, source: 'spielwert' },
  { id: 'r-fa-3', category: 'realm', titleDe: 'Eisflächen', textDe: 'Nur betreten, wenn die Rutschrichtung frei von Gegnern ist.', priority: 3, filter: { realmIds: ['frozen-ancients'] }, source: 'spielwert' },
  { id: 'r-pp-1', category: 'realm', titleDe: 'Tornado-Infusion', textDe: 'Tornados mit deinem Hauptelement treffen: sie übernehmen es und tragen es in die Welle.', priority: 1, filter: { realmIds: ['pyrestorm-pit'] }, source: 'spielwert' },
  { id: 'r-pp-2', category: 'realm', titleDe: 'Lava', textDe: 'Der Tick-Schaden steigt mit der Zeit: kurz queren ist okay, stehen bleiben nicht.', priority: 2, filter: { realmIds: ['pyrestorm-pit'] }, source: 'spielwert' },
  { id: 'r-pp-3', category: 'realm', titleDe: 'Tornado-Absprache', textDe: 'Im Co-Op festlegen, wer die Tornados infundiert.', priority: 2, filter: { realmIds: ['pyrestorm-pit'], mode: 'coop' }, source: 'unverifiziert' },
  { id: 'r-ar-1', category: 'realm', titleDe: 'Treibende Pickups', textDe: 'Scrolls und Pilze treiben mit der Strömung: sofort einsammeln.', priority: 1, filter: { realmIds: ['astral-riftlands'] }, source: 'spielwert' },
  { id: 'r-ar-2', category: 'realm', titleDe: 'Fluchtweg', textDe: 'Gegen die Strömung laufen geht, ist aber langsam: Flucht mit der Strömung planen.', priority: 2, filter: { realmIds: ['astral-riftlands'] }, source: 'spielwert' },

  /* Solo vs. Co-Op */
  { id: 'c-ff-1', category: 'coop', titleDe: 'Friendly Fire', textDe: 'Eigene und fremde Zauber treffen Mitspieler: Flächenzauber nie auf das Team legen.', priority: 1, filter: { mode: 'coop' }, source: 'spielwert' },
  { id: 'c-ff-2', category: 'coop', titleDe: 'Harmony', textDe: 'Mit Flächen-Builds Harmony oder Heil-Augmentations priorisieren.', priority: 1, filter: { mode: 'coop' }, source: 'spielwert' },
  { id: 'c-revive', category: 'coop', titleDe: 'Revive-Timing', textDe: 'Erst die Welle mit Slow oder Corruption bremsen, dann reviven.', priority: 2, filter: { mode: 'coop' }, source: 'unverifiziert' },
  { id: 'c-pos', category: 'coop', titleDe: 'Positionierung', textDe: 'Nahkämpfer vorne, Strahl- und Flächenzauberer seitlich versetzt.', priority: 2, filter: { mode: 'coop' }, source: 'unverifiziert' },
  { id: 'c-scrolls', category: 'coop', titleDe: 'Team-Scrolls', textDe: 'Drinking Buddies, Fist of Support und Power of Friendship im Co-Op pinnen.', priority: 2, filter: { mode: 'coop' }, source: 'spielwert' },
  { id: 'c-heal', category: 'coop', titleDe: 'Heil-Augmentations', textDe: 'Healing Beam und Healing Slam gibt es nur im Co-Op: sofort nehmen, wenn sie erscheinen.', priority: 1, filter: { mode: 'coop' }, source: 'spielwert' },
  { id: 's-scrolls', category: 'coop', titleDe: 'Solo-Bans', textDe: 'Co-Op-Scrolls wie Drinking Buddies im Solo bannen.', priority: 2, filter: { mode: 'solo' }, source: 'spielwert' },
  { id: 's-heal', category: 'coop', titleDe: 'Keine Heil-Augmentations', textDe: 'Healing Beam und Healing Slam sind im Solo nicht im Pool: nicht darauf warten.', priority: 3, filter: { mode: 'solo' }, source: 'spielwert' },
];