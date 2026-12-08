/**
 * TypeScript-Typen für SpellSight Live Protocol v1.
 * Quelle der Wahrheit: protocol/schema.json. Änderungen dort müssen hier nachgezogen werden.
 */

/* ------------------------------------------------------------------ */
/* Grundtypen                                                          */
/* ------------------------------------------------------------------ */

/** Nicht verfügbarer oder rein host-seitiger Datenpunkt. Wird nie geschätzt. */
export interface Unavailable {
  status: 'unavailable' | 'host-only';
}

/** Wert oder Unavailable-Marker. */
export type Maybe<T> = T | Unavailable;

/** Dezimalstring, weil ulong die sichere Ganzzahlgrenze von JavaScript überschreitet. */
export type ClientId = string;

export interface Vec2 {
  x: number;
  y: number;
}

export type ElementType =
  | 'None'
  | 'Fire'
  | 'FireDouble'
  | 'Lightning'
  | 'LightningDouble'
  | 'FireLightning'
  | 'Acid'
  | 'AcidDouble'
  | 'AcidFire'
  | 'AcidLightning'
  | 'Ice'
  | 'IceDouble'
  | 'FireIce'
  | 'AcidIce'
  | 'IceLightning'
  | 'Dark'
  | 'DarkDouble'
  | 'DarkFire'
  | 'DarkLightning'
  | 'AcidDark'
  | 'DarkIce';

export type SpellType =
  | 'Orb'
  | 'Boomerang'
  | 'EnergyZone'
  | 'Laser'
  | 'Proximity'
  | 'Shotgun'
  | 'Rifle'
  | 'Smg'
  | 'Trail'
  | 'BombLauncher'
  | 'FallingStar'
  | 'Mine'
  | 'Fence'
  | 'Beam'
  | 'Arrow'
  | 'Plant'
  | 'Summon'
  | 'Slash'
  | 'Meteor'
  | 'Book'
  | 'Bell';

export type PlayerStatus = 'Down' | 'Alive' | 'Respawning';

export type StoreGenerationType = 'Improvement' | 'NewSpell' | 'Infusion' | 'Variant' | 'Artifact';

export type RunEndReason = 'HostQuit' | 'Disconnect' | 'AllPlayersDied' | 'BossDefeated';

export type RunState = 'IsSuccessful' | 'IsFailure' | 'IsAbandoned';

/** Herkunft des Streams. Nur 'game' enthält echte Spieldaten. */
export type Source = 'game' | 'mock' | 'replay';

export type CapabilityKey =
  | 'players'
  | 'spells'
  | 'combatEvents'
  | 'friendlyFire'
  | 'draft'
  | 'entities'
  | 'bosses'
  | 'objectives'
  | 'challenges'
  | 'statusTimers'
  | 'arena';

export type CapabilityState = 'available' | 'unavailable' | 'host-only';

/** Je Datenbereich: ob der Sensor ihn liefert. */
export type Capabilities = Partial<Record<CapabilityKey, CapabilityState>>;

export type EntityKind =
  | 'scroll'
  | 'potion'
  | 'magnet'
  | 'artifact'
  | 'boss'
  | 'objective'
  | 'revive_core'
  | 'friendly_fire_zone'
  | 'enemy';

/* ------------------------------------------------------------------ */
/* Datenobjekte                                                        */
/* ------------------------------------------------------------------ */

export interface SpellState {
  spell: Maybe<SpellType>;
  element: ElementType;
  level: number;
  infusions: number;
  totalDamage: number;
  dps: number;
}

export interface PlayerState {
  id: ClientId;
  name: string;
  color?: string;
  status: PlayerStatus;
  revivesPerformed?: number;
  pos?: Maybe<Vec2>;
  spells?: SpellState[];
}

/** Teilaktualisierung. Fehlende Felder bleiben unverändert. 'spells' ersetzt die Liste komplett. */
export interface PlayerPatch {
  id: ClientId;
  name?: string;
  color?: string;
  status?: PlayerStatus;
  revivesPerformed?: number;
  pos?: Maybe<Vec2>;
  spells?: SpellState[];
}

export interface Entity {
  id: string;
  kind: EntityKind;
  pos: Vec2;
  radius?: number;
  /** Anteil zwischen 0 und 1. */
  hpFraction?: number;
}

export interface DraftOffer {
  index: number;
  generationType: StoreGenerationType;
  titleEntry: string;
  descriptionEntry: string;
  spell?: Maybe<SpellType>;
  element?: Maybe<ElementType>;
}

/* ------------------------------------------------------------------ */
/* Nachrichten                                                         */
/* ------------------------------------------------------------------ */

interface Envelope<TType extends string, TData> {
  v: 1;
  type: TType;
  seq: number;
  t: number;
  data: TData;
}

export type HelloMessage = Envelope<
  'hello',
  {
    protocolVersion: 1;
    pluginVersion: string;
    gameVersion: string;
    source: Source;
    isHost: Maybe<boolean>;
    map: Maybe<string>;
    wizard: Maybe<string>;
    capabilities: Capabilities;
  }
>;

export type StateSnapshotMessage = Envelope<
  'state_snapshot',
  {
    runActive: boolean;
    wave: Maybe<number>;
    partyLevel: Maybe<number>;
    experience?: Maybe<number>;
    players: PlayerState[];
    entities: Entity[];
  }
>;

export type TickDeltaMessage = Envelope<
  'tick_delta',
  {
    wave?: Maybe<number>;
    partyLevel?: Maybe<number>;
    experience?: Maybe<number>;
    players?: PlayerPatch[];
    playersRemoved?: ClientId[];
    entitiesUpserted?: Entity[];
    entitiesRemoved?: string[];
  }
>;

export type CombatEventMessage = Envelope<
  'combat_event',
  {
    kind: 'damage' | 'friendly_fire' | 'heal' | 'kill' | 'death' | 'revive';
    sourceId: ClientId;
    targetId?: ClientId;
    targetType?: Maybe<string>;
    spell?: Maybe<SpellType>;
    element?: Maybe<ElementType>;
    amount: number;
    isCrit: boolean;
    isDot?: Maybe<boolean>;
    isBoss?: Maybe<boolean>;
    isFriendlyFire?: Maybe<boolean>;
    pos?: Maybe<Vec2>;
  }
>;

export type DraftStateMessage = Envelope<
  'draft_state',
  {
    open: boolean;
    storeType: Maybe<StoreGenerationType>;
    offers: DraftOffer[];
    rerollsLeft: Maybe<number>;
    playersLeftToChoose: Maybe<number>;
    chosenIndex: number | null;
  }
>;

export type RunLifecycleMessage = Envelope<
  'run_lifecycle',
  {
    event: 'run_start' | 'wave_start' | 'boss_spawn' | 'boss_defeated' | 'run_end';
    wave?: number;
    endReason?: RunEndReason;
    runState?: RunState;
    map?: Maybe<string>;
    wizard?: Maybe<string>;
  }
>;

export type HelloPayload = HelloMessage['data'];

/** Jede gültige Nachricht des Protokolls v1. */
export type ProtocolMessage =
  | HelloMessage
  | StateSnapshotMessage
  | TickDeltaMessage
  | CombatEventMessage
  | DraftStateMessage
  | RunLifecycleMessage;

/* ------------------------------------------------------------------ */
/* Hilfsfunktionen                                                     */
/* ------------------------------------------------------------------ */

/** Prüft, ob ein Datenpunkt als Unavailable-Marker vorliegt. */
export function isUnavailable<T>(value: Maybe<T> | undefined): value is Unavailable {
  return typeof value === 'object' && value !== null && 'status' in value;
}