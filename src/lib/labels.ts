import type {
  BanPin,
  DataSource,
  ModeFit,
  NameStyle,
  OutfitFit,
  SearchKind,
  SpellArchetype,
  Tier,
  TipCategory,
  Verdict,
} from '../types';

/* ---- Deutsche Labels (Standard) -------------------------------------- */

export const ARCHETYPE_LABELS: Record<SpellArchetype, string> = {
  'multi-hit': 'Multi-Hit',
  'high-base': 'Hoher Grundschaden',
  aoe: 'Flächenschaden (AoE)',
  dot: 'Schaden über Zeit',
  'single-target': 'Einzelziel',
  melee: 'Nahkampf',
};

export const MODE_FIT_LABELS: Record<ModeFit, string> = {
  solo: 'Solo',
  coop: 'Co-Op',
  beide: 'Solo & Co-Op',
};

export const OUTFIT_FIT_LABELS: Record<OutfitFit, string> = {
  standard: 'Standard',
  ascension: 'Ascension',
  beide: 'Beide Outfits',
};

export const SOURCE_LABELS: Record<DataSource, string> = {
  spielwert: 'Spielwert',
  community: 'Community-Meta',
  unverifiziert: 'Unverifiziert',
};

export const TIP_CATEGORY_LABELS: Record<TipCategory, string> = {
  wizard: 'Zauberer',
  realm: 'Realm',
  objective: 'Objectives',
  boss: 'Bosse',
  coop: 'Solo/Co-Op',
  covenant: 'Covenants',
};

/* ---- Englische Labels ------------------------------------------------ */

const ARCHETYPE_LABELS_EN: Record<SpellArchetype, string> = {
  'multi-hit': 'Multi-Hit',
  'high-base': 'High Base Damage',
  aoe: 'Area Damage (AoE)',
  dot: 'Damage over Time',
  'single-target': 'Single Target',
  melee: 'Melee',
};

const MODE_FIT_LABELS_EN: Record<ModeFit, string> = {
  solo: 'Solo',
  coop: 'Co-Op',
  beide: 'Solo & Co-Op',
};

const OUTFIT_FIT_LABELS_EN: Record<OutfitFit, string> = {
  standard: 'Standard',
  ascension: 'Ascension',
  beide: 'Both Outfits',
};

const SOURCE_LABELS_EN: Record<DataSource, string> = {
  spielwert: 'Game Value',
  community: 'Community Meta',
  unverifiziert: 'Unverified',
};

const TIP_CATEGORY_LABELS_EN: Record<TipCategory, string> = {
  wizard: 'Wizard',
  realm: 'Realm',
  objective: 'Objectives',
  boss: 'Bosses',
  coop: 'Solo/Co-Op',
  covenant: 'Covenants',
};

/* ---- Locale-Accessors ------------------------------------------------ */

export function archetypeLabels(locale: NameStyle): Record<SpellArchetype, string> {
  return locale === 'en' ? ARCHETYPE_LABELS_EN : ARCHETYPE_LABELS;
}

export function modeFitLabels(locale: NameStyle): Record<ModeFit, string> {
  return locale === 'en' ? MODE_FIT_LABELS_EN : MODE_FIT_LABELS;
}

export function outfitFitLabels(locale: NameStyle): Record<OutfitFit, string> {
  return locale === 'en' ? OUTFIT_FIT_LABELS_EN : OUTFIT_FIT_LABELS;
}

export function sourceLabels(locale: NameStyle): Record<DataSource, string> {
  return locale === 'en' ? SOURCE_LABELS_EN : SOURCE_LABELS;
}

export function tipCategoryLabels(locale: NameStyle): Record<TipCategory, string> {
  return locale === 'en' ? TIP_CATEGORY_LABELS_EN : TIP_CATEGORY_LABELS;
}

export const SEARCH_KIND_LABELS: Record<SearchKind, string> = {
  wizard: 'Zauberer',
  spell: 'Zauber',
  infusion: 'Infusion',
  element: 'Element',
  scroll: 'Scroll',
  covenant: 'Covenant',
  boss: 'Boss',
  realm: 'Realm',
  objective: 'Objective',
  build: 'Build',
  command: 'Befehl',
};

const SEARCH_KIND_LABELS_EN: Record<SearchKind, string> = {
  wizard: 'Wizard',
  spell: 'Spell',
  infusion: 'Infusion',
  element: 'Element',
  scroll: 'Scroll',
  covenant: 'Covenant',
  boss: 'Boss',
  realm: 'Realm',
  objective: 'Objective',
  build: 'Build',
  command: 'Command',
};

export const BAN_PIN_LABELS: Record<BanPin, string> = {
  pin: 'Pin',
  ban: 'Ban',
  situativ: 'Situativ',
};

const BAN_PIN_LABELS_EN: Record<BanPin, string> = {
  pin: 'Pin',
  ban: 'Ban',
  situativ: 'Situational',
};

export function searchKindLabels(locale: NameStyle): Record<SearchKind, string> {
  return locale === 'en' ? SEARCH_KIND_LABELS_EN : SEARCH_KIND_LABELS;
}

export function banPinLabels(locale: NameStyle): Record<BanPin, string> {
  return locale === 'en' ? BAN_PIN_LABELS_EN : BAN_PIN_LABELS;
}

export const TIER_RANK: Record<Tier, number> = { S: 0, A: 1, B: 2 };

export const VERDICT_COLORS: Record<Verdict, string> = {
  top: '#F59E0B',
  situativ: '#38BDF8',
  meiden: '#EF4444',
};

export function tierToVerdict(tier: Tier): Verdict {
  return tier === 'S' ? 'top' : 'situativ';
}