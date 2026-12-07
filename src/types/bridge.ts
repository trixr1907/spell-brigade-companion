/**
 * Typen fuer die WebSocket-Bridge zwischen dem BepInEx-Plugin und SpellSight.
 * Das Plugin sendet JSON-Nachrichten, die hier typisiert werden.
 */

import type { SpellId, WizardId, RealmId, ElementId } from './index';

/* ------------------------------------------------------------------ */
/* Eingehende Nachrichten vom Plugin                                   */
/* ------------------------------------------------------------------ */

export interface PluginSpell {
  /** Slot-Index 0-3 (0 = Start, 1 = Lv 5, 2 = Lv 13, 3 = Lv 20) */
  slot: number;
  /** C#-Typname, z. B. "FallingStarSpell" */
  typeName: string;
  /** Lesbarer Name, z. B. "Falling Stars" (falls erkannt) */
  name: string | null;
  /** Aktuelles Zauberlevel */
  level: number;
}

export interface PluginElement {
  /** Slot-Index 0-3 */
  slot: number;
  /** Element-Name wie im Spiel, z. B. "Fire" */
  primary: string | null;
  secondary: string | null;
}

/** Kompletter Spielstatus, wie er vom Plugin gesendet wird. */
export interface PluginGameState {
  /** C#-Typname des Zauberers, z. B. "StarMage" */
  wizard: string | null;
  /** Outfit-Index (0 = Standard, 1 = Ascension) */
  outfit: number;
  /** true wenn ein Run aktiv ist */
  inRun: boolean;
  /** Aktuelle Phase, z. B. "Gameplay", "Store", "BossPhase" */
  phase: string | null;
  /** C#-Typname des Realms, z. B. "FrozenAncients" */
  realm: string | null;
  /** Partylevel */
  partyLevel: number;
  /** Spieleranzahl im Run */
  playerCount: number;
  /** Ausgeruestete Zauber */
  spells: PluginSpell[];
  /** Infusionselemente pro Slot */
  elements: PluginElement[];
  /** Felder, die der Reader nicht zuordnen konnte */
  raw: Record<string, string>;
}

/* ------------------------------------------------------------------ */
/* Tauri-Event                                                         */
/* ------------------------------------------------------------------ */

export type BridgeEvent =
  | { type: 'connected' }
  | { type: 'disconnected' }
  | { type: 'state'; data: PluginGameState };

/* ------------------------------------------------------------------ */
/* Namens-Mapping: Spiel-Typnamen -> SpellSight-IDs                    */
/* ------------------------------------------------------------------ */

const WIZARD_MAP: Record<string, WizardId> = {
  Reginald: 'reginald',
  SunMage: 'sun-mage',
  MoonMage: 'moon-mage',
  Ludwig: 'ludwig',
  Aldric: 'aldric',
  WizardKing: 'wizard-king',
  Kavin: 'kavin',
  Maggie: 'maggie',
  Hatti: 'hatti',
  Balthazar: 'balthazar',
  StarMage: 'star-mage',
  Bryony: 'bryony',
  Campanelli: 'campanelli',
  Pipwick: 'pipwick',
  Knelly: 'knelly',
  Eugenie: 'eugenie',
};

const SPELL_MAP: Record<string, SpellId> = {
  AstralOrbsSpell: 'astral-orbs',
  BookSpell: 'astral-orbs',
  BellMarchSpell: 'bell-march',
  BellSpell: 'bell-march',
  ChthonicChargeSpell: 'chthonic-charge',
  ScepterMeshSpell: 'scepter-mesh',
  ArcaneBroadswordSpell: 'arcane-broadsword',
  TalonSlashSpell: 'talon-slash',
  AetherBeamSpell: 'aether-beam',
  BeamSpell: 'aether-beam',
  LaserSpell: 'aether-beam',
  SolarPulseSpell: 'solar-pulse',
  TargetedSpell: 'solar-pulse',
  SpearBarrageSpell: 'spear-barrage',
  ArrowSpell: 'spear-barrage',
  NecroWhirlSpell: 'necro-whirl',
  VengefulSproutSpell: 'vengeful-sprout',
  PlantSpell: 'vengeful-sprout',
  SwirlSickleSpell: 'swirl-sickle',
  BoomerangSpell: 'swirl-sickle',
  FallingStarSpell: 'falling-stars',
  FallingStarsSpell: 'falling-stars',
  CardinalRunesSpell: 'cardinal-runes',
  ProximitySpell: 'cardinal-runes',
  EnergyZoneSpell: 'cardinal-runes',
  HexBombSpell: 'hex-bomb',
  BombLauncherSpell: 'hex-bomb',
  MineSpell: 'hex-bomb',
  AuroraWingsSpell: 'aurora-wings',
  RockyRoadSpell: 'rocky-road',
  TrailSpell: 'rocky-road',
  SeismicSlamSpell: 'seismic-slam',
  MeteorSpell: 'seismic-slam',
  MoonerangSpell: 'moonerang',
  PhantomBladesSpell: 'phantom-blades',
  ShotgunSpell: 'phantom-blades',
  ImpishHavocSpell: 'impish-havoc',
  SummonSpell: 'impish-havoc',
  MagicMissileSpell: 'magic-missile',
  ProjectileSpell: 'magic-missile',
  SmgSpell: 'magic-missile',
  ClobberySpell: 'clobbery',
  SlashSpell: 'clobbery',
  GildedArbalestSpell: 'gilded-arbalest',
  FenceSpell: 'gilded-arbalest',
};

const REALM_MAP: Record<string, RealmId> = {
  VerdantMeadows: 'verdant-meadows',
  FrozenAncients: 'frozen-ancients',
  PyrestormPit: 'pyrestorm-pit',
  AstralRiftlands: 'astral-riftlands',
  SinkingMurk: 'sinking-murk',
};

const ELEMENT_MAP: Record<string, ElementId> = {
  Fire: 'fire',
  Lightning: 'lightning',
  Acid: 'acid',
  Ice: 'ice',
  Dark: 'dark',
};

/** Wandelt einen C#-Wizard-Typnamen in die SpellSight-WizardId um. */
export function toWizardId(raw: string | null): WizardId | null {
  if (!raw) return null;
  return WIZARD_MAP[raw] ?? null;
}

/** Wandelt einen C#-Spell-Typnamen in die SpellSight-SpellId um. */
export function toSpellId(raw: string | null): SpellId | null {
  if (!raw) return null;
  return SPELL_MAP[raw] ?? null;
}

/** Wandelt einen C#-Realm-Typnamen in die SpellSight-RealmId um. */
export function toRealmId(raw: string | null): RealmId | null {
  if (!raw) return null;
  return REALM_MAP[raw] ?? null;
}

/** Wandelt einen C#-Element-Namen in die SpellSight-ElementId um. */
export function toElementId(raw: string | null): ElementId | null {
  if (!raw) return null;
  return ELEMENT_MAP[raw] ?? null;
}