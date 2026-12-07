import { BUILDS, getBuildsForWizard } from '../data/builds';
import { gameNameDe } from '../data/gameNamesDe';
import { ELEMENTS, ELEMENT_ORDER, INFUSIONS } from '../data/infusions';
import { BOSSES, OBJECTIVES } from '../data/objectivesAndBosses';
import { REALMS } from '../data/realms';
import { COVENANTS, SCROLLS } from '../data/scrollsAndCovenants';
import { SPELLS, getSpell } from '../data/spells';
import { WIZARDS, getWizard } from '../data/wizards';
import { BUILD_TAG_LABELS, INFUSION_TAG_LABELS } from './constants';
import { BAN_PIN_LABELS, TIER_RANK, tierToVerdict } from './labels';
import type { SearchEntry, SpellId } from '../types';

/** Kleinschreibung, ohne Akzente und Apostrophe: "Mul'gath" findet man auch mit "mulgath". */
export function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’`´]/g, '')
    .replace(/\s+/g, ' ');
}

function spellName(id: SpellId | null): string {
  return id ? getSpell(id).name : 'nicht verifiziert';
}

function buildIndex(): SearchEntry[] {
  const entries: SearchEntry[] = [];

  for (const wizard of WIZARDS) {
    const bestTier = getBuildsForWizard(wizard.id)
      .map((b) => b.tier)
      .sort((x, y) => TIER_RANK[x] - TIER_RANK[y])[0];
    entries.push({
      key: `wizard:${wizard.id}`,
      kind: 'wizard',
      title: wizard.name,
      subtitleDe: wizard.roleDe,
      verdict: bestTier ? tierToVerdict(bestTier) : 'situativ',
      tipDe: `Start: ${spellName(wizard.standardSpell)} · Ascension: ${spellName(wizard.ascensionSpell)}`,
      keywords: [spellName(wizard.standardSpell), spellName(wizard.ascensionSpell)],
    });
  }

  for (const spell of SPELLS) {
    entries.push({
      key: `spell:${spell.id}`,
      kind: 'spell',
      title: spell.name,
      subtitleDe: `Friendly-Fire-Risiko ${spell.friendlyFireRisk}/5`,
      verdict: tierToVerdict(spell.tier),
      tipDe: spell.descriptionDe,
      keywords: [],
    });
  }

  for (const infusion of INFUSIONS) {
    const [a, b] = infusion.elements;
    entries.push({
      key: `infusion:${infusion.id}`,
      kind: 'infusion',
      title: infusion.name,
      subtitleDe: `${ELEMENTS[a].name} + ${ELEMENTS[b].name} · ${infusion.effectDe}`,
      verdict: tierToVerdict(infusion.tier),
      tipDe: infusion.tipDe,
      keywords: [ELEMENTS[a].nameDe, ELEMENTS[b].nameDe, ...infusion.tags.map((t) => INFUSION_TAG_LABELS[t])],
    });
  }

  for (const id of ELEMENT_ORDER) {
    const element = ELEMENTS[id];
    entries.push({
      key: `element:${id}`,
      kind: 'element',
      title: element.name,
      subtitleDe: `${element.nameDe} · Status: ${element.status}`,
      verdict: 'situativ',
      tipDe: element.statusDe,
      keywords: [element.nameDe, element.status],
    });
  }

  for (const scroll of SCROLLS) {
    entries.push({
      key: `scroll:${scroll.id}`,
      kind: 'scroll',
      title: scroll.name,
      subtitleDe: scroll.effectDe ?? 'Effekt nicht verifiziert',
      verdict: scroll.verdict,
      tipDe: `Solo: ${BAN_PIN_LABELS[scroll.banPinSolo]} · Co-Op: ${BAN_PIN_LABELS[scroll.banPinCoop]} · ${scroll.tipDe}`,
      keywords: ['scroll', 'relic'],
    });
  }

  for (const covenant of COVENANTS) {
    entries.push({
      key: `covenant:${covenant.id}`,
      kind: 'covenant',
      title: covenant.name,
      subtitleDe: covenant.effectDe ?? 'Effekt nicht verifiziert',
      verdict: 'situativ',
      tipDe: covenant.emergencyTipsDe[0] ?? covenant.effectDe ?? 'Effekt nicht verifiziert.',
      keywords: ['trial', 'covenant', 'devotion'],
    });
  }

  for (const boss of BOSSES) {
    entries.push({
      key: `boss:${boss.id}`,
      kind: 'boss',
      title: boss.name,
      subtitleDe: boss.summaryDe,
      verdict: 'situativ',
      tipDe: boss.dosDe[0] ?? boss.summaryDe,
      keywords: ['boss', 'endboss'],
    });
  }

  for (const realm of REALMS) {
    entries.push({
      key: `realm:${realm.id}`,
      kind: 'realm',
      title: realm.name,
      subtitleDe: realm.hazards.map((h) => h.name).join(' · '),
      verdict: 'situativ',
      tipDe: realm.tacticsDe[0] ?? '',
      keywords: ['map', 'karte', ...realm.hazards.map((h) => h.name)],
    });
  }

  for (const objective of OBJECTIVES) {
    entries.push({
      key: `objective:${objective.id}`,
      kind: 'objective',
      title: objective.name,
      subtitleDe: objective.summaryDe,
      verdict: 'situativ',
      tipDe: objective.tipsDe[0] ?? objective.summaryDe,
      keywords: objective.variants.map((v) => v.name),
    });
  }

  for (const build of BUILDS) {
    const wizard = getWizard(build.wizardId);
    entries.push({
      key: `build:${build.id}`,
      kind: 'build',
      title: build.titleDe,
      subtitleDe: `${wizard.name} · ${build.tags.map((t) => BUILD_TAG_LABELS[t]).join(', ')}`,
      verdict: tierToVerdict(build.tier),
      tipDe: build.tipsDe[0] ?? build.friendlyFireTipDe,
      keywords: [wizard.name, ...build.slots.map((s) => getSpell(s.spellId).name)],
    });
  }

  // Befehle der Oberfläche; App.tsx führt sie in onPick aus.
  entries.push({
    key: 'command:toggle-compact',
    kind: 'command',
    title: 'Kompaktmodus umschalten',
    subtitleDe: 'Wechselt zwischen voller HUD-Ansicht und Kompaktmodus',
    verdict: 'situativ',
    tipDe: 'Kompakt zeigt nur aktuellen Run, aktiven Zauberer und nächsten Rang.',
    keywords: ['Kompakt', 'Compact', 'HUD', 'Ansicht', 'Modus', 'Fenster'],
  });
  entries.push({
    key: 'command:setup',
    kind: 'command',
    title: 'Einrichtung erneut öffnen',
    subtitleDe: 'Zeigt den Einrichtungsassistenten vom ersten Start',
    verdict: 'situativ',
    tipDe: 'Prüft den Pfad zu Player.log und lässt dich die Ansicht wählen.',
    keywords: ['Einrichtung', 'Setup', 'Assistent', 'Player.log', 'Log', 'Start'],
  });
  entries.push({
    key: 'command:toggle-names',
    kind: 'command',
    title: 'Spielnamen umschalten',
    subtitleDe: 'Wechselt zwischen deutschem Namen mit Original und nur englischem Original',
    verdict: 'situativ',
    tipDe: 'Die Suche findet Einträge weiterhin in beiden Sprachen.',
    keywords: ['Sprache', 'Language', 'Deutsch', 'Englisch', 'Namen', 'Spielnamen'],
  });
  entries.push({
    key: 'command:stats',
    kind: 'command',
    title: 'Statistik öffnen',
    subtitleDe: 'Zeigt Runs, Zuwachs und Rang-Verlauf pro Zauberer',
    verdict: 'situativ',
    tipDe: 'Die Werte stammen aus dem gespeicherten Verlauf. Klick auf einen Namen zeigt den Rang-Verlauf.',
    keywords: ['Statistik', 'Stats', 'Verlauf', 'History', 'Ränge', 'Rang', 'Auswertung'],
  });

  return entries;
}

/** Ergänzt die deutschen In-Game-Namen zu Titel und Stichworten, damit z. B. "Schwefel" Brimstone findet. */
function withGameNamesDe(entry: SearchEntry): SearchEntry {
  const extra = [entry.title, ...entry.keywords]
    .map((name) => gameNameDe(name))
    .filter((de): de is string => de !== undefined);
  if (extra.length === 0) return entry;
  return { ...entry, keywords: [...new Set([...entry.keywords, ...extra])] };
}

export const SEARCH_INDEX: readonly SearchEntry[] = buildIndex().map(withGameNamesDe);

export function searchEntries(query: string, limit = 12): SearchEntry[] {
  const q = normalize(query.trim());
  if (!q) return [];

  const scored: { entry: SearchEntry; score: number }[] = [];
  for (const entry of SEARCH_INDEX) {
    const title = normalize(entry.title);
    let score = -1;
    if (title === q) score = 0;
    else if (title.startsWith(q)) score = 1;
    else if (title.includes(q)) score = 2;
    else if (entry.keywords.some((k) => normalize(k).includes(q))) score = 3;
    else if (normalize(entry.subtitleDe).includes(q)) score = 4;
    if (score >= 0) scored.push({ entry, score });
  }

  scored.sort((a, b) => a.score - b.score || a.entry.title.localeCompare(b.entry.title, 'de'));
  return scored.slice(0, limit).map((s) => s.entry);
}