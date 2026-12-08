/**
 * Debrief-Store: Typen und Tauri-Command-Wrapper für die Live-Run-Historie (SQLite).
 *
 * Im Browser-Vite-Dev-Modus (kein Tauri-Backend) fallen alle Writes still durch;
 * Reads geben ein leeres Array zurück.
 */

import type { RunEndReason, RunState, PlayerState, SpellState } from '../types/protocol';

/* ------------------------------------------------------------------ */
/* Typen                                                               */
/* ------------------------------------------------------------------ */

/** Ein gespeicherter Spieler-Snapshot am Run-Ende. */
export interface RunPlayer {
  id: string;
  name: string;
  color?: string;
  status: string;
  revivesPerformed: number;
  spells: SpellState[];
  totalDamage: number;
  dps: number;
}

/** Freundliches-Feuer-Eintrag. */
export interface FriendlyFireEntry {
  sourceId: string;
  targetId: string;
  amount: number;
  spellElement?: string;
}

/** Vollständiger Run-Record wie er in SQLite gespeichert und an das Frontend zurückgegeben wird. */
export interface LiveRunRecord {
  id: number;
  startedAt: number;
  endedAt: number;
  durationSec: number;
  gameVersion: string;
  map: string | null;
  wizard: string | null;
  wavesReached: number | null;
  endReason: RunEndReason | null;
  runState: RunState | null;
  partyDps: number;
  totalDamage: number;
  players: RunPlayer[];
  friendlyFire: FriendlyFireEntry[];
  /** Vollständige Sequenz aller Draft-Entscheidungen im Run (Titel, Element, Typ). */
  draftHistory: DraftChoice[];
}

export interface DraftChoice {
  storeType: string | null;
  chosenTitle: string;
  chosenElement: string | null;
}

/** Payload für `live_run_save`. */
export interface NewLiveRun {
  startedAt: number;
  endedAt: number;
  gameVersion: string;
  map: string | null;
  wizard: string | null;
  wavesReached: number | null;
  endReason: RunEndReason | null;
  runState: RunState | null;
  partyDps: number;
  totalDamage: number;
  players: RunPlayer[];
  friendlyFire: FriendlyFireEntry[];
  draftHistory: DraftChoice[];
}

/* ------------------------------------------------------------------ */
/* Tauri-Invoke-Wrapper (Browser-safe)                                 */
/* ------------------------------------------------------------------ */

type TauriInvoke = (cmd: string, args?: Record<string, unknown>) => Promise<unknown>;

function getInvoke(): TauriInvoke | null {
  if (
    typeof window !== 'undefined' &&
    '__TAURI_INTERNALS__' in window
  ) {
    // Tauri v2
    return (window as unknown as { __TAURI_INTERNALS__: { invoke: TauriInvoke } })
      .__TAURI_INTERNALS__.invoke;
  }
  return null;
}

/**
 * Speichert einen abgeschlossenen Run in SQLite.
 * Gibt die vergebene ID zurück, oder null wenn kein Tauri-Backend vorhanden.
 */
export async function saveRun(run: NewLiveRun): Promise<number | null> {
  const invoke = getInvoke();
  if (!invoke) return null;
  try {
    const id = await invoke('live_run_save', { run });
    return typeof id === 'number' ? id : null;
  } catch (e) {
    console.warn('[debriefStore] live_run_save fehlgeschlagen:', e);
    return null;
  }
}

/**
 * Lädt die letzten `limit` Runs aus SQLite (neueste zuerst).
 * Gibt leeres Array zurück wenn kein Tauri-Backend vorhanden oder Fehler.
 */
export async function listRuns(limit = 50): Promise<LiveRunRecord[]> {
  const invoke = getInvoke();
  if (!invoke) return [];
  try {
    const rows = await invoke('live_run_list', { limit });
    if (!Array.isArray(rows)) return [];
    return rows as LiveRunRecord[];
  } catch (e) {
    console.warn('[debriefStore] live_run_list fehlgeschlagen:', e);
    return [];
  }
}

/**
 * Löscht einen Run nach ID. Gibt true zurück bei Erfolg.
 */
export async function deleteRun(id: number): Promise<boolean> {
  const invoke = getInvoke();
  if (!invoke) return false;
  try {
    await invoke('live_run_delete', { id });
    return true;
  } catch (e) {
    console.warn('[debriefStore] live_run_delete fehlgeschlagen:', e);
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* Hilfsfunktionen                                                     */
/* ------------------------------------------------------------------ */

/** Konvertiert PlayerState (aus liveStore) + aggregierte Damage-Map in RunPlayer. */
export function toRunPlayer(
  p: PlayerState,
  totalDamage: number,
  dps: number,
): RunPlayer {
  return {
    id: p.id,
    name: p.name,
    color: p.color,
    status: p.status,
    revivesPerformed: p.revivesPerformed ?? 0,
    spells: p.spells ?? [],
    totalDamage,
    dps,
  };
}

/** Formatiert eine Dauer in Sekunden als mm:ss. */
export function formatDuration(sec: number): string {
  if (!isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

/** Gibt ein kurzes Ergebnis-Label (Sieg/Niederlage/Abbruch) zurück. */
export function runStateLabel(state: RunState | null): string {
  switch (state) {
    case 'IsSuccessful': return 'Sieg';
    case 'IsFailure':    return 'Niederlage';
    case 'IsAbandoned':  return 'Abbruch';
    default:             return '—';
  }
}

/** Farbe für runStateLabel. */
export function runStateColor(state: RunState | null): string {
  switch (state) {
    case 'IsSuccessful': return '#4ADE80';
    case 'IsFailure':    return '#F87171';
    case 'IsAbandoned':  return '#94A3B8';
    default:             return '#64748B';
  }
}