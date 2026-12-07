/**
 * Strikte Domänentypen für Spellsight (Companion-App für The Spell Brigade).
 * Alle Spieldaten in src/data/ müssen diese Interfaces erfüllen.
 */

/* ------------------------------------------------------------------ */
/* Datenherkunft                                                       */
/* ------------------------------------------------------------------ */

/**
 * Herkunft eines Datenpunkts, damit die UI harte Spielwerte von
 * Community-Meinungen und ungeprüften Angaben unterscheiden kann.
 * - "spielwert": feste Spielmechanik laut Projektvorgabe, Spiel-Wiki (wiki.gg) oder offiziellen Steam-Patchnotes
 * - "community": Meta-Empfehlung / Erfahrungswert
 * - "unverifiziert": Angabe konnte nicht gegen eine Quelle geprüft werden
 */
export type DataSource = 'spielwert' | 'community' | 'unverifiziert';

/* ------------------------------------------------------------------ */
/* Bewertungen                                                         */
/* ------------------------------------------------------------------ */

export type Tier = 'S' | 'A' | 'B';

/** Schnellurteil für die Command-Palette */
export type Verdict = 'top' | 'situativ' | 'meiden';

export type RiskLevel = 1 | 2 | 3 | 4 | 5;

/* ------------------------------------------------------------------ */
/* Elemente & Infusionen                                               */
/* ------------------------------------------------------------------ */

export type ElementId = 'fire' | 'lightning' | 'acid' | 'ice' | 'dark';

export interface ElementInfo {
  id: ElementId;
  /** Originaler In-Game-Name, z. B. "Fire" */
  name: string;
  nameDe: string;
  /** Originaler Statuseffekt, z. B. "Afterburn" */
  status: string;
  statusDe: string;
  /** Hex-Farbcode für die Darstellung */
  color: string;
}

export type AdvancedInfusionId =
  | 'wildfire'
  | 'plasma'
  | 'brimstone'
  | 'frostbite'
  | 'hellfire'
  | 'thunder'
  | 'flux'
  | 'glint'
  | 'shadowbolt'
  | 'corrosion'
  | 'miasma'
  | 'blight'
  | 'frost'
  | 'wither'
  | 'void';

export type InfusionTag =
  | 'boss-killer'
  | 'crowd-control'
  | 'crit-scaling'
  | 'friendly-fire'
  | 'coop-strong';

/** Zauber-Archetypen, für die eine Infusion besonders gut passt */
export type SpellArchetype = 'multi-hit' | 'high-base' | 'aoe' | 'dot' | 'single-target' | 'melee';

export interface AdvancedInfusion {
  id: AdvancedInfusionId;
  /** Originaler In-Game-Name, z. B. "Brimstone" */
  name: string;
  /** Unsortiertes Element-Paar; die Kombination ist symmetrisch */
  elements: readonly [ElementId, ElementId];
  effectDe: string;
  tags: readonly InfusionTag[];
  archetypes: readonly SpellArchetype[];
  warningsDe: readonly string[];
  tier: Tier;
  tipDe: string;
  source: DataSource;
}

/* ------------------------------------------------------------------ */
/* Zauber & Augmentations                                              */
/* ------------------------------------------------------------------ */

export type SpellId =
  | 'astral-orbs'
  | 'bell-march'
  | 'chthonic-charge'
  | 'scepter-mesh'
  | 'arcane-broadsword'
  | 'talon-slash'
  | 'aether-beam'
  | 'solar-pulse'
  | 'spear-barrage'
  | 'necro-whirl'
  | 'vengeful-sprout'
  | 'swirl-sickle'
  | 'falling-stars'
  | 'cardinal-runes'
  | 'hex-bomb'
  | 'aurora-wings'
  | 'rocky-road'
  | 'seismic-slam'
  | 'moonerang'
  | 'phantom-blades'
  | 'impish-havoc'
  | 'magic-missile'
  | 'clobbery'
  | 'gilded-arbalest';

export interface Spell {
  id: SpellId;
  /** Originaler In-Game-Name */
  name: string;
  descriptionDe: string;
  archetypes: readonly SpellArchetype[];
  /** Friendly-Fire-Gefahr des Zaubers selbst, 1 (harmlos) bis 5 (sehr gefährlich) */
  friendlyFireRisk: RiskLevel;
  tier: Tier;
  source: DataSource;
}

export interface Augmentation {
  id: string;
  /** Originaler In-Game-Name */
  name: string;
  descriptionDe: string;
  /** Nur im Co-Op im Pool (z. B. Healing Beam / Healing Slam) */
  coopOnly: boolean;
  /** Zauber, auf den die Augmentation wirkt; null = allgemein */
  spellId: SpellId | null;
  source: DataSource;
}

/* ------------------------------------------------------------------ */
/* Zauberer                                                            */
/* ------------------------------------------------------------------ */

export type WizardId =
  | 'reginald'
  | 'sun-mage'
  | 'moon-mage'
  | 'ludwig'
  | 'aldric'
  | 'wizard-king'
  | 'kavin'
  | 'maggie'
  | 'hatti'
  | 'balthazar'
  | 'star-mage'
  | 'bryony'
  | 'campanelli'
  | 'pipwick'
  | 'knelly'
  | 'eugenie';

export type Outfit = 'standard' | 'ascension';

export interface Wizard {
  id: WizardId;
  /** Originaler In-Game-Name */
  name: string;
  /** Farbcode für Grid & Akzente */
  color: string;
  /** Standard-Startzauber; null, wenn nicht verifiziert */
  standardSpell: SpellId | null;
  /** Ascension-Outfit-Startzauber; null, wenn nicht verifiziert */
  ascensionSpell: SpellId | null;
  /** Passive bzw. Bonus-Stats; null, wenn nicht verifiziert */
  passiveDe: string | null;
  roleDe: string;
  source: DataSource;
}

/* ------------------------------------------------------------------ */
/* Builds                                                              */
/* ------------------------------------------------------------------ */

export type SlotKey = 'start' | 'lv5' | 'lv13' | 'lv20';

export interface SlotUnlock {
  slot: SlotKey;
  labelDe: string;
  /** Charakterlevel, auf dem der Slot freigeschaltet wird */
  unlockLevel: number;
  /** Zauberlevel, mit dem der neue Zauber startet */
  startingSpellLevel: number;
}

export type StatId =
  | 'cooldown'
  | 'spell-size'
  | 'damage'
  | 'crit-chance'
  | 'crit-damage'
  | 'move-speed'
  | 'max-health'
  | 'pickup-range'
  | 'duration';

export type BuildTag =
  | 'meta-dps'
  | 'coop-safe'
  | 'support'
  | 'boss-melter'
  | 'ascension'
  | 'crowd-control'
  | 'covenant-proof';

export type ModeFit = 'solo' | 'coop' | 'beide';
export type OutfitFit = Outfit | 'beide';

export interface BuildSlot {
  slot: SlotKey;
  spellId: SpellId;
  /** Ausweichzauber, falls der Wunschzauber nicht angeboten wird */
  fallbacks: readonly SpellId[];
  infusionLv7: ElementId;
  infusionLv14: ElementId;
  /** Begründung in einem Satz */
  reasonDe: string;
}

export interface Build {
  id: string;
  wizardId: WizardId;
  titleDe: string;
  tier: Tier;
  tags: readonly BuildTag[];
  mode: ModeFit;
  outfit: OutfitFit;
  /** Genau 4 Slots in der Reihenfolge start, lv5, lv13, lv20 */
  slots: readonly [BuildSlot, BuildSlot, BuildSlot, BuildSlot];
  augmentsMust: readonly string[];
  augmentsAvoid: readonly string[];
  statPriority: readonly StatId[];
  scrollsPin: readonly ScrollId[];
  scrollsBan: readonly ScrollId[];
  friendlyFireRisk: RiskLevel;
  friendlyFireTipDe: string;
  tipsDe: readonly string[];
  source: DataSource;
}

/* ------------------------------------------------------------------ */
/* Realms, Objectives, Bosse                                           */
/* ------------------------------------------------------------------ */

export type RealmId =
  | 'verdant-meadows'
  | 'frozen-ancients'
  | 'pyrestorm-pit'
  | 'astral-riftlands'
  | 'sinking-murk';

export interface RealmHazard {
  /** Originaler Name, z. B. "Geyser" */
  name: string;
  effectDe: string;
}

export interface Realm {
  id: RealmId;
  /** Originaler In-Game-Name */
  name: string;
  color: string;
  hazards: readonly RealmHazard[];
  tacticsDe: readonly string[];
  source: DataSource;
}

export type ObjectiveId =
  | 'rifts'
  | 'shrines'
  | 'bewitched-fungi'
  | 'golden-crabs'
  | 'statues'
  | 'spell-cores'
  | 'soul-sludge'
  | 'mana-beasts'
  | 'braziers';

export interface ObjectiveVariant {
  name: string;
  tipDe: string;
}

export interface Objective {
  id: ObjectiveId;
  /** Originaler In-Game-Name */
  name: string;
  summaryDe: string;
  variants: readonly ObjectiveVariant[];
  tipsDe: readonly string[];
  source: DataSource;
}

export type BossId = 'solphish' | 'mulgath' | 'broodmaw';

export interface Boss {
  id: BossId;
  /** Originaler In-Game-Name */
  name: string;
  summaryDe: string;
  dosDe: readonly string[];
  dontsDe: readonly string[];
  bestInfusions: readonly AdvancedInfusionId[];
  source: DataSource;
}

/* ------------------------------------------------------------------ */
/* Scrolls & Covenants                                                 */
/* ------------------------------------------------------------------ */

export type ScrollId =
  | 'alchemic-overload'
  | 'attunement'
  | 'blood-speed'
  | 'bountiful-quests'
  | 'bulwark'
  | 'cauldron-of-power'
  | 'delayed-fate'
  | 'drinking-buddies'
  | 'elixir-permanence'
  | 'evasion-mend'
  | 'fight-or-flight'
  | 'fist-of-support'
  | 'go-getters-grace'
  | 'hard-lessons'
  | 'healthy-growth'
  | 'humble-refinement'
  | 'hunting-trophy'
  | 'lucky-scroll'
  | 'magician-collision'
  | 'mana-siphon'
  | 'offensive-defense'
  | 'parting-gift'
  | 'passive-income'
  | 'power-of-friendship'
  | 'savory-potion'
  | 'second-breath'
  | 'spicy-mana'
  | 'thick-skin'
  | 'vital-strike';

export type BanPin = 'pin' | 'ban' | 'situativ';

export interface Scroll {
  id: ScrollId;
  /** Originaler In-Game-Name */
  name: string;
  /** Effekt; null, wenn nicht verifiziert */
  effectDe: string | null;
  verdict: Verdict;
  banPinSolo: BanPin;
  banPinCoop: BanPin;
  /** Nur im Co-Op im Pool bzw. sinnvoll */
  coopOnly: boolean;
  /** Von Anfang an freigeschaltet (sonst über Quests) */
  defaultUnlocked: boolean;
  /** Teil des Brotato-Brigado-DLC (Patch 1.3.0) */
  brotatoDlc: boolean;
  tipDe: string;
  source: DataSource;
}

export type CovenantId =
  | 'harmony'
  | 'eternity'
  | 'abstinence'
  | 'onslaught'
  | 'denial'
  | 'discipline'
  | 'mana-drought'
  | 'torment'
  | 'diminution'
  | 'purity'
  | 'mortality';

/** "trial" = Trial Covenant (gibt Devotion), "standard" = normaler Covenant */
export type CovenantKind = 'trial' | 'standard';

export interface Covenant {
  id: CovenantId;
  /** Originaler In-Game-Name */
  name: string;
  kind: CovenantKind;
  /** Devotion pro Stack laut Wiki, z. B. [1, 2, 4]; leer bei normalen Covenants */
  devotion: readonly number[];
  /** Effekt; null, wenn nicht verifiziert */
  effectDe: string | null;
  emergencyTipsDe: readonly string[];
  /** Stats, die unter diesem Covenant höher priorisiert werden sollten */
  statShift: readonly StatId[];
  source: DataSource;
}

/* ------------------------------------------------------------------ */
/* Kontext-Tipps                                                       */
/* ------------------------------------------------------------------ */

export type TipCategory = 'wizard' | 'realm' | 'objective' | 'boss' | 'coop' | 'covenant';

export type GameMode = 'solo' | 'coop';

/** Filter: ein fehlendes Feld bedeutet "gilt immer" */
export interface TipFilter {
  wizardIds?: readonly WizardId[];
  mode?: GameMode;
  realmIds?: readonly RealmId[];
  covenantIds?: readonly CovenantId[];
}

export interface Tip {
  id: string;
  category: TipCategory;
  titleDe: string;
  textDe: string;
  /** 1 = wichtigste Stufe, wird oben einsortiert */
  priority: 1 | 2 | 3;
  filter: TipFilter;
  source: DataSource;
}

/* ------------------------------------------------------------------ */
/* Run-Status & UI-Einstellungen (localStorage)                        */
/* ------------------------------------------------------------------ */

export interface TrackedSlot {
  spellId: SpellId | null;
  infusionLv7: ElementId | null;
  infusionLv14: ElementId | null;
  lv7Done: boolean;
  lv14Done: boolean;
}

export interface RunState {
  wizardId: WizardId;
  mode: GameMode;
  playerCount: 2 | 3 | 4;
  outfit: Outfit;
  realmId: RealmId;
  covenants: readonly CovenantId[];
  buildId: string | null;
  slots: Record<SlotKey, TrackedSlot>;
  objectivesDone: readonly [boolean, boolean, boolean, boolean];
  chestsDone: readonly [boolean, boolean, boolean];
}

export type HudDensity = 'standard' | 'ultra';

/** `hud` zeigt alle Spalten, `compact` nur aktuellen Run, aktiven Zauberer und nächsten Rang. */
export type ViewMode = 'hud' | 'compact';

export type MobileTab = 'build' | 'infusions' | 'map' | 'tips';

export interface UiSettings {
  density: HudDensity;
  activeTab: MobileTab;
  viewMode: ViewMode;
  /** false nur bei frischer Installation: Dann erscheint der Einrichtungsassistent. */
  setupDone: boolean;
  nameStyle: NameStyle;
}

/** `de` zeigt den deutschen Spielnamen mit englischem Original, `en` nur das englische Original. */
export type NameStyle = 'de' | 'en';

export interface UserData {
  favoriteBuildIds: readonly string[];
  notes: string;
}

/* ------------------------------------------------------------------ */
/* Command-Palette                                                     */
/* ------------------------------------------------------------------ */

export type SearchKind =
  | 'wizard'
  | 'spell'
  | 'infusion'
  | 'element'
  | 'scroll'
  | 'covenant'
  | 'boss'
  | 'realm'
  | 'objective'
  | 'build'
  | 'command';

export interface SearchEntry {
  key: string;
  kind: SearchKind;
  /** Originaler Name (primärer Suchbegriff) */
  title: string;
  subtitleDe: string;
  verdict: Verdict;
  tipDe: string;
  /** Zusätzliche Suchbegriffe, z. B. deutsche Synonyme */
  keywords: readonly string[];
}