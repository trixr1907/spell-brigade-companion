import type { BuildTag, InfusionTag, RiskLevel, RunState, SlotKey, SlotUnlock, StatId, TrackedSlot, Verdict } from '../types';

export const SLOT_UNLOCKS: readonly SlotUnlock[] = [
  { slot: 'start', labelDe: 'Start', unlockLevel: 1, startingSpellLevel: 1 },
  { slot: 'lv5', labelDe: 'Lv 5', unlockLevel: 5, startingSpellLevel: 1 },
  { slot: 'lv13', labelDe: 'Lv 13', unlockLevel: 13, startingSpellLevel: 3 },
  { slot: 'lv20', labelDe: 'Lv 20', unlockLevel: 20, startingSpellLevel: 4 },
];

export const SLOT_ORDER: readonly SlotKey[] = ['start', 'lv5', 'lv13', 'lv20'];

export const STAT_LABELS: Record<StatId, string> = {
  cooldown: 'Cooldown',
  'spell-size': 'Spell Size',
  damage: 'Damage',
  'crit-chance': 'Crit Chance',
  'crit-damage': 'Crit Damage',
  'move-speed': 'Move Speed',
  'max-health': 'Max Health',
  'pickup-range': 'Pickup Range',
  duration: 'Duration',
};

export const BUILD_TAG_LABELS: Record<BuildTag, string> = {
  'meta-dps': 'Meta-DPS',
  'coop-safe': 'Co-Op Safe',
  support: 'Support',
  'boss-melter': 'Boss-Schmelzer',
  ascension: 'Ascension-Build',
  'crowd-control': 'Crowd Control',
  'covenant-proof': 'Covenant-fest',
};

const BUILD_TAG_LABELS_EN: Record<BuildTag, string> = {
  'meta-dps': 'Meta-DPS',
  'coop-safe': 'Co-Op Safe',
  support: 'Support',
  'boss-melter': 'Boss Melter',
  ascension: 'Ascension Build',
  'crowd-control': 'Crowd Control',
  'covenant-proof': 'Covenant-Proof',
};

export function buildTagLabels(locale: 'de' | 'en'): Record<BuildTag, string> {
  return locale === 'en' ? BUILD_TAG_LABELS_EN : BUILD_TAG_LABELS;
}

export const INFUSION_TAG_LABELS: Record<InfusionTag, string> = {
  'boss-killer': 'Boss-Killer',
  'crowd-control': 'Crowd Control',
  'crit-scaling': 'Crit-Skalierung',
  'friendly-fire': 'Friendly-Fire-Gefahr',
  'coop-strong': 'Co-Op-Stark',
};

const INFUSION_TAG_LABELS_EN: Record<InfusionTag, string> = {
  'boss-killer': 'Boss-Killer',
  'crowd-control': 'Crowd Control',
  'crit-scaling': 'Crit Scaling',
  'friendly-fire': 'Friendly Fire Risk',
  'coop-strong': 'Co-Op Strong',
};

export function infusionTagLabels(locale: 'de' | 'en'): Record<InfusionTag, string> {
  return locale === 'en' ? INFUSION_TAG_LABELS_EN : INFUSION_TAG_LABELS;
}

export const VERDICT_LABELS: Record<Verdict, string> = {
  top: 'S-Tier',
  situativ: 'Situativ',
  meiden: 'Meiden',
};

const VERDICT_LABELS_EN: Record<Verdict, string> = {
  top: 'S-Tier',
  situativ: 'Situational',
  meiden: 'Avoid',
};

export function verdictLabels(locale: 'de' | 'en'): Record<Verdict, string> {
  return locale === 'en' ? VERDICT_LABELS_EN : VERDICT_LABELS;
}

export const RISK_COLORS: Record<RiskLevel, string> = {
  1: '#22C55E',
  2: '#84CC16',
  3: '#EAB308',
  4: '#F97316',
  5: '#EF4444',
};

export const EMPTY_SLOT: TrackedSlot = {
  spellId: null,
  infusionLv7: null,
  infusionLv14: null,
  lv7Done: false,
  lv14Done: false,
};

export const DEFAULT_RUN: RunState = {
  wizardId: 'reginald',
  mode: 'solo',
  playerCount: 2,
  outfit: 'standard',
  realmId: 'verdant-meadows',
  covenants: [],
  buildId: null,
  slots: {
    start: EMPTY_SLOT,
    lv5: EMPTY_SLOT,
    lv13: EMPTY_SLOT,
    lv20: EMPTY_SLOT,
  },
  objectivesDone: [false, false, false, false],
  chestsDone: [false, false, false],
};