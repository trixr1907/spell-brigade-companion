/**
 * Audit-Skript für Phase 4: prüft Vollständigkeit und Konsistenz der Spieldaten.
 * Start: npm run audit
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { getBuild, getBuildsForWizard } from '../src/data/builds';
import { ELEMENT_ORDER, INFUSIONS, combineElements } from '../src/data/infusions';
import { BOSSES, OBJECTIVES } from '../src/data/objectivesAndBosses';
import { REALMS } from '../src/data/realms';
import { COVENANTS, SCROLLS, getScroll } from '../src/data/scrollsAndCovenants';
import { SPELLS, getSpell } from '../src/data/spells';
import { WIZARDS } from '../src/data/wizards';
import { applyConfig, createInitialRun, effectiveStatPriority, rankBuilds, startSpellFor } from '../src/lib/runLogic';
import { searchEntries } from '../src/lib/search';
import type { ElementId, GameMode, Outfit, SpellId } from '../src/types';

const errors: string[] = [];
const warnings: string[] = [];
let checks = 0;

function check(condition: boolean, message: string): void {
  checks += 1;
  if (!condition) errors.push(message);
}

function safe<T>(fn: () => T): T | undefined {
  try {
    return fn();
  } catch {
    return undefined;
  }
}

function spellName(id: SpellId | null | undefined): string | undefined {
  if (!id) return undefined;
  return safe(() => getSpell(id).name);
}

/* ---------------- Zauberer ---------------- */

const ROSTER: ReadonlyArray<{ id: string; standard?: string; ascension?: string }> = [
  { id: 'reginald', standard: 'Astral Orbs', ascension: 'Bell March' },
  { id: 'sun-mage', standard: 'Solar Pulse', ascension: 'Chthonic Charge' },
  { id: 'moon-mage', standard: 'Moonerang', ascension: 'Scepter Mesh' },
  { id: 'ludwig', standard: 'Arcane Broadsword', ascension: 'Talon Slash' },
  { id: 'aldric', standard: 'Aether Beam', ascension: 'Solar Pulse' },
  { id: 'wizard-king', standard: 'Magic Missile', ascension: 'Spear Barrage' },
  { id: 'kavin', standard: 'Rocky Road', ascension: 'Necro Whirl' },
  { id: 'maggie', standard: 'Aurora Wings', ascension: 'Vengeful Sprout' },
  { id: 'hatti', standard: 'Cardinal Runes', ascension: 'Swirl Sickle' },
  { id: 'balthazar', standard: 'Talon Slash', ascension: 'Aether Beam' },
  { id: 'star-mage', standard: 'Falling Stars', ascension: 'Cardinal Runes' },
  { id: 'bryony', standard: 'Vengeful Sprout', ascension: 'Arcane Broadsword' },
  { id: 'campanelli', standard: 'Phantom Blades', ascension: 'Hex Bomb' },
  { id: 'pipwick', standard: 'Impish Havoc', ascension: 'Aurora Wings' },
  { id: 'knelly', standard: 'Bell March', ascension: 'Rocky Road' },
  { id: 'eugenie', standard: 'Seismic Slam', ascension: 'Impish Havoc' },
];

check(WIZARDS.length === 16, `Erwartet 16 Zauberer, gefunden ${WIZARDS.length}`);
check(new Set(WIZARDS.map((w) => w.id)).size === WIZARDS.length, 'Doppelte Zauberer-IDs');

const SLOT_KEYS = ['start', 'lv5', 'lv13', 'lv20'];
const MODES: readonly GameMode[] = ['solo', 'coop'];
const OUTFITS: readonly Outfit[] = ['standard', 'ascension'];

for (const entry of ROSTER) {
  const wizard = WIZARDS.find((w) => w.id === entry.id);
  check(wizard !== undefined, `Zauberer fehlt: ${entry.id}`);
  if (!wizard) continue;

  const stdName = spellName(wizard.standardSpell);
  const ascName = spellName(wizard.ascensionSpell);
  if (entry.standard) check(stdName === entry.standard, `${wizard.name}: Standard-Startzauber "${stdName}" statt "${entry.standard}"`);
  else if (!stdName) warnings.push(`${wizard.name}: Standard-Startzauber nicht verifiziert (Vorgabe nennt keinen)`);
  if (entry.ascension) check(ascName === entry.ascension, `${wizard.name}: Ascension-Startzauber "${ascName}" statt "${entry.ascension}"`);
  else if (!ascName) warnings.push(`${wizard.name}: Ascension-Startzauber nicht verifiziert (Vorgabe nennt keinen)`);

  const builds = getBuildsForWizard(wizard.id);
  check(builds.length >= 2, `${wizard.name}: nur ${builds.length} Build(s), mindestens 2 gefordert`);

  for (const build of builds) {
    const tag = `${wizard.name} / ${build.id}`;
    check(build.slots.length === 4, `${tag}: ${build.slots.length} statt 4 Spell-Slots`);
    check(SLOT_KEYS.every((k) => build.slots.some((s) => s.slot === k)), `${tag}: Slot-Schlüssel unvollständig`);
    for (const slot of build.slots) {
      check(spellName(slot.spellId) !== undefined, `${tag}: unbekannter Zauber ${slot.spellId}`);
      for (const fb of slot.fallbacks) check(spellName(fb) !== undefined, `${tag}: unbekannter Fallback ${fb}`);
      check(ELEMENT_ORDER.includes(slot.infusionLv7), `${tag}/${slot.slot}: Lv-7-Element ungültig`);
      check(ELEMENT_ORDER.includes(slot.infusionLv14), `${tag}/${slot.slot}: Lv-14-Element ungültig`);
      check(slot.reasonDe.trim().length > 0, `${tag}/${slot.slot}: Begründung fehlt`);
    }
    check(build.augmentsMust.length > 0, `${tag}: keine Must-Have Augmentations`);
    check(effectiveStatPriority(build, []).length >= 3, `${tag}: Stat-Priorität kürzer als 3`);
    check(build.scrollsPin.length > 0, `${tag}: keine Pin-Scrolls`);
    for (const id of [...build.scrollsPin, ...build.scrollsBan]) {
      check(safe(() => getScroll(id)) !== undefined, `${tag}: unbekannter Scroll ${id}`);
    }
    check(build.friendlyFireRisk >= 1 && build.friendlyFireRisk <= 5, `${tag}: FF-Risiko außerhalb 1–5`);
    check(build.friendlyFireTipDe.trim().length > 0, `${tag}: FF-Gegen-Tipp fehlt`);
    check(build.tipsDe.length > 0, `${tag}: keine Build-Tipps`);
  }

  for (const mode of MODES) {
    for (const outfit of OUTFITS) {
      check(rankBuilds(wizard.id, mode, outfit).length > 0, `${wizard.name}: keine Builds für ${mode}/${outfit}`);
    }
  }

  if (wizard.standardSpell && wizard.ascensionSpell && wizard.standardSpell !== wizard.ascensionSpell) {
    const first = builds[0];
    check(
      startSpellFor(wizard.id, 'standard', first) !== startSpellFor(wizard.id, 'ascension', first),
      `${wizard.name}: startSpellFor unterscheidet die Outfits nicht`,
    );
    for (const mode of MODES) {
      const std = applyConfig(applyConfig(createInitialRun(), { wizardId: wizard.id, mode }), { outfit: 'standard' });
      const asc = applyConfig(std, { outfit: 'ascension' });
      check(
        std.slots.start.spellId === wizard.standardSpell || getBuild(std.buildId ?? '')?.outfit === 'standard',
        `${wizard.name}/${mode}: Standard-Outfit setzt falschen Startzauber`,
      );
      check(
        asc.slots.start.spellId === wizard.ascensionSpell || getBuild(asc.buildId ?? '')?.outfit === 'ascension',
        `${wizard.name}/${mode}: Ascension-Outfit setzt falschen Startzauber`,
      );
      check(
        std.slots.start.spellId !== asc.slots.start.spellId,
        `${wizard.name}/${mode}: Outfit-Wechsel im Run ändert den Startzauber nicht`,
      );
    }
  }
}

/* ---------------- Infusionen ---------------- */

const EXPECTED_INFUSIONS: ReadonlyArray<[ElementId, ElementId, string]> = [
  ['fire', 'fire', 'Wildfire'],
  ['fire', 'lightning', 'Plasma'],
  ['fire', 'acid', 'Brimstone'],
  ['fire', 'ice', 'Frostbite'],
  ['fire', 'dark', 'Hellfire'],
  ['lightning', 'lightning', 'Thunder'],
  ['lightning', 'acid', 'Flux'],
  ['lightning', 'ice', 'Glint'],
  ['lightning', 'dark', 'Shadowbolt'],
  ['acid', 'acid', 'Corrosion'],
  ['acid', 'ice', 'Miasma'],
  ['acid', 'dark', 'Blight'],
  ['ice', 'ice', 'Frost'],
  ['ice', 'dark', 'Wither'],
  ['dark', 'dark', 'Void'],
];

check(INFUSIONS.length === 15, `Erwartet 15 Advanced Infusions, gefunden ${INFUSIONS.length}`);
check(new Set(INFUSIONS.map((i) => i.id)).size === INFUSIONS.length, 'Doppelte Infusions-IDs');
for (const [a, b, name] of EXPECTED_INFUSIONS) {
  const ab = safe(() => combineElements(a, b));
  const ba = safe(() => combineElements(b, a));
  check(ab?.name === name, `${a}+${b} ergibt "${ab?.name}" statt "${name}"`);
  check(ab !== undefined && ab.id === ba?.id, `${a}+${b} ist nicht symmetrisch`);
  check((ab?.effectDe.trim().length ?? 0) > 0, `${name}: Effekttext fehlt`);
}

/* ---------------- Realms, Bosse, Covenants, Scrolls ---------------- */

check(REALMS.length === 5, `Erwartet 5 Realms, gefunden ${REALMS.length}`);
for (const name of ["Sol'Phish", "Mul'gath", 'Broodmaw']) {
  check(BOSSES.some((b) => b.name === name), `Boss fehlt: ${name}`);
}
check(OBJECTIVES.length >= 9, `Nur ${OBJECTIVES.length} Objectives, 9 gefordert`);
for (const name of ['Mana Drought', 'Purity', 'Mortality', 'Abstinence', 'Denial', 'Torment', 'Onslaught', 'Discipline']) {
  check(COVENANTS.some((c) => c.name === name), `Covenant fehlt: ${name}`);
}
for (const name of ['Onslaught', 'Denial', 'Discipline', 'Mana Drought', 'Torment', 'Diminution', 'Purity', 'Mortality']) {
  const covenant = COVENANTS.find((c) => c.name === name);
  check(covenant?.kind === 'trial', `${name} muss ein Trial Covenant sein`);
  check((covenant?.devotion.length ?? 0) > 0, `${name}: Devotion-Werte fehlen`);
}
for (const name of ['Harmony', 'Eternity', 'Abstinence']) {
  const covenant = COVENANTS.find((c) => c.name === name);
  check(covenant?.kind === 'standard', `${name} muss ein normaler Covenant sein`);
  check(covenant?.devotion.length === 0, `${name} darf keine Devotion haben`);
}
check(new Set(COVENANTS.map((c) => c.id)).size === COVENANTS.length, 'Doppelte Covenant-IDs');
check(SCROLLS.length === 29, `Erwartet 29 Scrolls, gefunden ${SCROLLS.length}`);
check(new Set(SCROLLS.map((s) => s.id)).size === SCROLLS.length, 'Doppelte Scroll-IDs');
check(!SCROLLS.some((s) => /harmony/i.test(s.name)), 'Harmony ist ein Covenant, keine Scroll');
check(SCROLLS.filter((s) => s.coopOnly).length === 5, 'Laut Wiki sind genau 5 Scrolls Co-Op-exklusiv');
check(SCROLLS.filter((s) => s.brotatoDlc).length === 5, 'Laut Patch 1.3.0 gibt es genau 5 Brotato-DLC-Scrolls');
for (const scroll of SCROLLS) {
  check((scroll.effectDe?.trim().length ?? 0) > 0, `${scroll.name}: Effekttext fehlt`);
}
for (const name of [
  'Passive Income',
  'Thick Skin',
  'Drinking Buddies',
  'Second Breath',
  'Lucky Scroll',
  'Fight or Flight',
  "Go-Getter's Grace",
  'Fist of Support',
  'Power of Friendship',
]) {
  check(SCROLLS.some((s) => s.name === name), `Scroll fehlt: ${name}`);
}

/* ---------------- Run-Logik & Suche ---------------- */

const initial = createInitialRun();
const coop = applyConfig(initial, { mode: 'coop' });
check(coop.mode === 'coop', 'applyConfig setzt Co-Op nicht');
check(applyConfig(coop, { mode: 'solo' }).mode === 'solo', 'applyConfig setzt Solo nicht');
check(applyConfig(initial, { outfit: 'ascension' }).outfit === 'ascension', 'applyConfig setzt Ascension nicht');

for (const term of ['Brimstone', "Mul'gath", 'Passive Income', 'Seismic Slam', 'Aldric']) {
  check(searchEntries(term).length > 0, `Command-Palette findet "${term}" nicht`);
}
check(SPELLS.length > 0, 'Keine Zauber hinterlegt');

/* ---------------- Platzhalter-Scan ---------------- */

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const PLACEHOLDER = /\bTODO\b|\bFIXME\b|lorem ipsum|your code here|weitere .* hinzufügen/i;
for (const file of walk('src').filter((f) => /\.(ts|tsx|css)$/.test(f))) {
  readFileSync(file, 'utf8')
    .split('\n')
    .forEach((line, i) => {
      check(!PLACEHOLDER.test(line), `Platzhalter in ${file}:${i + 1}`);
    });
}

/* ---------------- Ergebnis ---------------- */

for (const w of warnings) console.log(`HINWEIS  ${w}`);
for (const e of errors) console.log(`FEHLER   ${e}`);
console.log(`\n${checks} Prüfungen, ${errors.length} Fehler, ${warnings.length} Hinweise.`);
process.exitCode = errors.length > 0 ? 1 : 0;