import { getBuild } from '../data/builds';
import { ELEMENT_ORDER } from '../data/infusions';
import { REALMS } from '../data/realms';
import { COVENANTS } from '../data/scrollsAndCovenants';
import { SPELLS } from '../data/spells';
import { WIZARDS } from '../data/wizards';
import { EMPTY_SLOT } from './constants';
import { createInitialRun, withDefaultBuild } from './runLogic';
import type {
  GameMode,
  HudDensity,
  MobileTab,
  Outfit,
  RunState,
  TrackedSlot,
  UiSettings,
  UserData,
  ViewMode,
} from '../types';

export const STORAGE_KEYS = {
  run: 'sbc.run.v1',
  ui: 'sbc.ui.v1',
  user: 'sbc.user.v1',
} as const;

export const DEFAULT_UI: UiSettings = {
  density: 'standard',
  activeTab: 'build',
  viewMode: 'hud',
  setupDone: false,
  nameStyle: 'de',
};
export const DEFAULT_USER: UserData = { favoriteBuildIds: [], notes: '' };

const MAX_NOTES_LENGTH = 5000;

const WIZARD_IDS = WIZARDS.map((w) => w.id);
const REALM_IDS = REALMS.map((r) => r.id);
const COVENANT_IDS = COVENANTS.map((c) => c.id);
const SPELL_IDS = SPELLS.map((s) => s.id);
const MODES: readonly GameMode[] = ['solo', 'coop'];
const OUTFITS: readonly Outfit[] = ['standard', 'ascension'];
const DENSITIES: readonly HudDensity[] = ['standard', 'ultra'];
const VIEW_MODES: readonly ViewMode[] = ['hud', 'compact'];
const NAME_STYLES: readonly UiSettings['nameStyle'][] = ['de', 'en'];
const TABS: readonly MobileTab[] = ['build', 'infusions', 'map', 'tips'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function pickOne<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  for (const option of allowed) {
    if (option === value) return option;
  }
  return fallback;
}

function pickNullable<T extends string>(value: unknown, allowed: readonly T[]): T | null {
  for (const option of allowed) {
    if (option === value) return option;
  }
  return null;
}

function toList(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function sanitizeSlot(raw: unknown): TrackedSlot {
  if (!isRecord(raw)) return { ...EMPTY_SLOT };
  return {
    spellId: pickNullable(raw.spellId, SPELL_IDS),
    infusionLv7: pickNullable(raw.infusionLv7, ELEMENT_ORDER),
    infusionLv14: pickNullable(raw.infusionLv14, ELEMENT_ORDER),
    lv7Done: raw.lv7Done === true,
    lv14Done: raw.lv14Done === true,
  };
}

export function sanitizeRun(raw: unknown): RunState {
  const base = createInitialRun();
  if (!isRecord(raw)) return base;

  const wizardId = pickOne(raw.wizardId, WIZARD_IDS, base.wizardId);
  const rawBuildId = raw.buildId;
  const buildId =
    typeof rawBuildId === 'string' && getBuild(rawBuildId)?.wizardId === wizardId ? rawBuildId : null;
  const covenantList = toList(raw.covenants);
  const objectives = toList(raw.objectivesDone);
  const chests = toList(raw.chestsDone);
  const rawSlots: Record<string, unknown> = isRecord(raw.slots) ? raw.slots : {};

  const run: RunState = {
    wizardId,
    mode: pickOne(raw.mode, MODES, base.mode),
    playerCount: raw.playerCount === 3 ? 3 : raw.playerCount === 4 ? 4 : 2,
    outfit: pickOne(raw.outfit, OUTFITS, base.outfit),
    realmId: pickOne(raw.realmId, REALM_IDS, base.realmId),
    covenants: COVENANT_IDS.filter((id) => covenantList.includes(id)),
    buildId,
    slots: {
      start: sanitizeSlot(rawSlots.start),
      lv5: sanitizeSlot(rawSlots.lv5),
      lv13: sanitizeSlot(rawSlots.lv13),
      lv20: sanitizeSlot(rawSlots.lv20),
    },
    objectivesDone: [objectives[0] === true, objectives[1] === true, objectives[2] === true, objectives[3] === true],
    chestsDone: [chests[0] === true, chests[1] === true, chests[2] === true],
  };

  return withDefaultBuild(run);
}

export function sanitizeUi(raw: unknown): UiSettings {
  if (!isRecord(raw)) return DEFAULT_UI;
  return {
    density: pickOne(raw.density, DENSITIES, DEFAULT_UI.density),
    activeTab: pickOne(raw.activeTab, TABS, DEFAULT_UI.activeTab),
    viewMode: pickOne(raw.viewMode, VIEW_MODES, DEFAULT_UI.viewMode),
    // Ältere gespeicherte Einstellungen kennen den Wert nicht: Diese Nutzer sind schon eingerichtet.
    setupDone: typeof raw.setupDone === 'boolean' ? raw.setupDone : true,
    nameStyle: pickOne(raw.nameStyle, NAME_STYLES, DEFAULT_UI.nameStyle),
  };
}

export function sanitizeUser(raw: unknown): UserData {
  if (!isRecord(raw)) return DEFAULT_USER;
  const favorites = toList(raw.favoriteBuildIds).filter(
    (id): id is string => typeof id === 'string' && getBuild(id) !== undefined,
  );
  return {
    favoriteBuildIds: favorites,
    notes: typeof raw.notes === 'string' ? raw.notes.slice(0, MAX_NOTES_LENGTH) : '',
  };
}

export { MAX_NOTES_LENGTH };