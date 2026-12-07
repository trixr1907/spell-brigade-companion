import type {
  BanPin,
  DataSource,
  ModeFit,
  OutfitFit,
  SearchKind,
  SpellArchetype,
  Tier,
  TipCategory,
  Verdict,
} from '../types';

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

export const BAN_PIN_LABELS: Record<BanPin, string> = {
  pin: 'Pin',
  ban: 'Ban',
  situativ: 'Situativ',
};

export const TIER_RANK: Record<Tier, number> = { S: 0, A: 1, B: 2 };

export const VERDICT_COLORS: Record<Verdict, string> = {
  top: '#F59E0B',
  situativ: '#38BDF8',
  meiden: '#EF4444',
};

export function tierToVerdict(tier: Tier): Verdict {
  return tier === 'S' ? 'top' : 'situativ';
}