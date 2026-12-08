/**
 * Adapter-Schicht zwischen dem Live-Protokoll v1 (protocol/schema.json) und der UI.
 *
 * Alles hier ist rein funktional und ohne React, Tauri oder Zeitquellen, damit es
 * deterministisch testbar ist. Der Hook `useBridge` ruft nur `parseProtocolMessage`
 * und `applyMessage` auf.
 *
 * Annahmen:
 * - Der Sensor sendet pro Verbindung zuerst `hello`. `hello` setzt den Zustand zurück.
 * - Ein `tick_delta` gilt nur relativ zum letzten `state_snapshot` derselben Verbindung.
 * - Fehlende Felder in einem Delta bedeuten "unverändert", nicht "leer".
 * - `null` in LiveState bedeutet "noch nicht gemeldet". Ein `Unavailable`-Marker bedeutet,
 *   dass der Sensor den Datenpunkt ausdrücklich nicht liefern kann. Es wird nichts geschätzt.
 */

import type {
  ClientId,
  CombatEventMessage,
  DraftStateMessage,
  Entity,
  HelloPayload,
  Maybe,
  PlayerPatch,
  PlayerState,
  ProtocolMessage,
  RunLifecycleMessage,
} from '../types/protocol';

/* ------------------------------------------------------------------ */
/* Typen                                                               */
/* ------------------------------------------------------------------ */

export type ConnectionStatus = 'LIVE' | 'REPLAY' | 'MANUAL' | 'WAITING FOR GAME';

export type CombatEventData = CombatEventMessage['data'];
export type DraftData = DraftStateMessage['data'];
export type RunLifecycleData = RunLifecycleMessage['data'];

export interface StampedCombatEvent {
  seq: number;
  t: number;
  data: CombatEventData;
}

export interface StampedLifecycle {
  seq: number;
  t: number;
  data: RunLifecycleData;
}

export interface LiveState {
  /** WebSocket zum Sensor steht. */
  connected: boolean;
  /** Letztes `hello` dieser Verbindung. */
  hello: HelloPayload | null;
  lastSeq: number | null;
  /** Sensor-Zeitstempel der letzten Nachricht, in Sekunden. */
  lastT: number | null;
  /** Lokaler Empfangszeitpunkt der letzten Nachricht in ms. */
  receivedAt: number | null;
  /** Anzahl der Lücken in der seq-Folge. Nur Diagnose. */
  seqGaps: number;
  runActive: boolean;
  wave: Maybe<number> | null;
  partyLevel: Maybe<number> | null;
  experience: Maybe<number> | null;
  players: Record<ClientId, PlayerState>;
  entities: Record<string, Entity>;
  draft: DraftData | null;
  lastLifecycle: StampedLifecycle | null;
  /** Begrenzter Ringpuffer der jüngsten Kampfereignisse (älteste zuerst). */
  recentCombat: StampedCombatEvent[];
}

/** Obergrenze für `recentCombat`. Die Langzeit-Aggregation gehört in die Telemetrie-Schicht. */
export const MAX_RECENT_COMBAT = 200;

export const INITIAL_LIVE_STATE: LiveState = {
  connected: false,
  hello: null,
  lastSeq: null,
  lastT: null,
  receivedAt: null,
  seqGaps: 0,
  runActive: false,
  wave: null,
  partyLevel: null,
  experience: null,
  players: {},
  entities: {},
  draft: null,
  lastLifecycle: null,
  recentCombat: [],
};

/* ------------------------------------------------------------------ */
/* Laufzeitprüfung an der Vertrauensgrenze                             */
/* ------------------------------------------------------------------ */

const MESSAGE_TYPES: ReadonlySet<string> = new Set([
  'hello',
  'state_snapshot',
  'tick_delta',
  'combat_event',
  'draft_state',
  'run_lifecycle',
]);

/**
 * Flache Prüfung des Umschlags. Die vollständige Schema-Validierung läuft in
 * `tools/check-protocol.mjs`. Der Reducer ist zusätzlich defensiv gegenüber fehlenden Arrays.
 */
export function parseProtocolMessage(raw: unknown): ProtocolMessage | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const m = raw as Record<string, unknown>;
  if (m.v !== 1) return null;
  if (typeof m.type !== 'string' || !MESSAGE_TYPES.has(m.type)) return null;
  if (typeof m.seq !== 'number' || typeof m.t !== 'number') return null;
  if (typeof m.data !== 'object' || m.data === null) return null;
  return raw as ProtocolMessage;
}

/* ------------------------------------------------------------------ */
/* Verbindungsereignisse                                               */
/* ------------------------------------------------------------------ */

/** Neue Verbindung: alter Zustand ist veraltet, `hello` steht noch aus. */
export function onConnected(): LiveState {
  return { ...INITIAL_LIVE_STATE, connected: true };
}

/** Verbindung weg: veraltete Radar- und Spielerdaten werden nicht weiter angezeigt. */
export function onDisconnected(): LiveState {
  return INITIAL_LIVE_STATE;
}

/* ------------------------------------------------------------------ */
/* Reducer                                                             */
/* ------------------------------------------------------------------ */

function asArray<T>(value: readonly T[] | undefined | null): readonly T[] {
  return Array.isArray(value) ? value : [];
}

function mergePlayer(base: PlayerState, patch: PlayerPatch): PlayerState {
  const next: PlayerState = { ...base };
  if (patch.name !== undefined) next.name = patch.name;
  if (patch.color !== undefined) next.color = patch.color;
  if (patch.status !== undefined) next.status = patch.status;
  if (patch.revivesPerformed !== undefined) next.revivesPerformed = patch.revivesPerformed;
  if (patch.pos !== undefined) next.pos = patch.pos;
  if (patch.spells !== undefined) next.spells = patch.spells;
  return next;
}

function applyTickDelta(
  state: LiveState,
  data: Extract<ProtocolMessage, { type: 'tick_delta' }>['data'],
): LiveState {
  let players = state.players;
  const patches = asArray(data.players);
  const removedPlayers = asArray(data.playersRemoved);
  if (patches.length > 0 || removedPlayers.length > 0) {
    players = { ...state.players };
    for (const patch of patches) {
      const existing = players[patch.id];
      if (existing) {
        players[patch.id] = mergePlayer(existing, patch);
      } else if (patch.name !== undefined && patch.status !== undefined) {
        // Unbekannte Spieler lassen sich nur anlegen, wenn die Pflichtfelder im Patch stehen.
        players[patch.id] = mergePlayer({ id: patch.id, name: patch.name, status: patch.status }, patch);
      }
    }
    for (const id of removedPlayers) delete players[id];
  }

  let entities = state.entities;
  const upserted = asArray(data.entitiesUpserted);
  const removedEntities = asArray(data.entitiesRemoved);
  if (upserted.length > 0 || removedEntities.length > 0) {
    entities = { ...state.entities };
    for (const entity of upserted) entities[entity.id] = entity;
    for (const id of removedEntities) delete entities[id];
  }

  return {
    ...state,
    wave: data.wave !== undefined ? data.wave : state.wave,
    partyLevel: data.partyLevel !== undefined ? data.partyLevel : state.partyLevel,
    experience: data.experience !== undefined ? data.experience : state.experience,
    players,
    entities,
  };
}

/**
 * Wendet eine Protokollnachricht auf den Zustand an. `now` ist der lokale Empfangszeitpunkt in ms.
 * Gibt bei Kampfereignissen und Deltas ein neues Objekt zurück, der Eingabezustand bleibt unverändert.
 */
export function applyMessage(state: LiveState, msg: ProtocolMessage, now: number): LiveState {
  if (msg.type === 'hello') {
    return {
      ...INITIAL_LIVE_STATE,
      connected: true,
      hello: msg.data,
      lastSeq: msg.seq,
      lastT: msg.t,
      receivedAt: now,
    };
  }

  const gap = state.lastSeq !== null && msg.seq !== state.lastSeq + 1 ? 1 : 0;
  const base: LiveState = {
    ...state,
    connected: true,
    lastSeq: msg.seq,
    lastT: msg.t,
    receivedAt: now,
    seqGaps: state.seqGaps + gap,
  };

  switch (msg.type) {
    case 'state_snapshot': {
      const players: Record<ClientId, PlayerState> = {};
      for (const p of asArray(msg.data.players)) players[p.id] = p;
      const entities: Record<string, Entity> = {};
      for (const e of asArray(msg.data.entities)) entities[e.id] = e;
      return {
        ...base,
        runActive: msg.data.runActive,
        wave: msg.data.wave,
        partyLevel: msg.data.partyLevel,
        experience: msg.data.experience !== undefined ? msg.data.experience : null,
        players,
        entities,
      };
    }
    case 'tick_delta':
      return applyTickDelta(base, msg.data);
    case 'combat_event': {
      const next = [...base.recentCombat, { seq: msg.seq, t: msg.t, data: msg.data }];
      return {
        ...base,
        recentCombat: next.length > MAX_RECENT_COMBAT ? next.slice(next.length - MAX_RECENT_COMBAT) : next,
      };
    }
    case 'draft_state':
      return { ...base, draft: msg.data };
    case 'run_lifecycle': {
      const lifecycle: StampedLifecycle = { seq: msg.seq, t: msg.t, data: msg.data };
      switch (msg.data.event) {
        case 'run_start':
          return { ...base, runActive: true, draft: null, recentCombat: [], lastLifecycle: lifecycle };
        case 'run_end':
          // Ein Store kann bis zum Run-Ende offen bleiben (im Runtime-Dump belegt:
          // store_open direkt gefolgt von run_end). Ohne Schließen bliebe der Kontext auf DRAFT.
          return {
            ...base,
            runActive: false,
            draft: base.draft !== null && base.draft.open ? { ...base.draft, open: false } : base.draft,
            lastLifecycle: lifecycle,
          };
        case 'wave_start':
          return {
            ...base,
            wave: msg.data.wave !== undefined ? msg.data.wave : base.wave,
            lastLifecycle: lifecycle,
          };
        default:
          return { ...base, lastLifecycle: lifecycle };
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Abgeleitete Werte                                                   */
/* ------------------------------------------------------------------ */

/**
 * Verbindungsstatus für die Anzeige. `manual` ist die ausdrückliche Wahl des Nutzers
 * und hat Vorrang, damit die bestehenden manuellen Modi als Fallback erhalten bleiben.
 * `mock` und `replay` erscheinen beide als REPLAY. Die genaue Herkunft steht in `hello.source`.
 */
export function deriveStatus(state: LiveState, manual: boolean): ConnectionStatus {
  if (manual) return 'MANUAL';
  if (!state.connected || state.hello === null) return 'WAITING FOR GAME';
  return state.hello.source === 'game' ? 'LIVE' : 'REPLAY';
}