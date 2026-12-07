import { WIZARDS } from '../data/wizards';
import { LineParser } from '../parser/lineParser';
import type { LogEvent, RankValue } from '../parser/lineParser';
import { DEFAULT_RULES } from '../parser/rules';
import type { ParserRules } from '../parser/rules';
import type { WizardId } from '../types';

/**
 * Liest den Fortschritt aus Player.log von The Spell Brigade.
 * Die Spielstände (save_meta, save_slot_*) sind verschlüsselt. Das Unity-Log enthält dagegen
 * Rang und Rang-Fortschritt aller Zauberer sowie jeden Shop eines Runs im Klartext.
 * Player.log deckt nur die laufende Spielsitzung ab; beim Spielstart wird es zu Player-prev.log.
 * Muster und Namenszuordnung stehen in src/parser/rules/, das Zeilen-Parsing in src/parser/lineParser.ts.
 */

export const PROGRESS_STORAGE_KEY = 'sbc.progress.v1';
export const PLAYER_LOG_DIR = '%USERPROFILE%\\AppData\\LocalLow\\BoltBlasterGames\\TheSpellBrigade';

/** Spielversion, für die die aktiven Parser-Regeln geschrieben sind. */
export const GAME_VERSION = DEFAULT_RULES.gameVersion;

/** true, wenn es den Zauberer in der unterstützten Spielversion nicht gibt. */
export function isMissingWizard(wizardId: WizardId): boolean {
  return DEFAULT_RULES.missingWizards.has(wizardId);
}

/** Anzeigereihenfolge der Shop-Arten; unbekannte Arten folgen alphabetisch. */
export const STORE_ORDER: readonly string[] = ['LevelUp', 'NewSpell', 'Improvement', 'Variant', 'Infusion', 'Artifact'];

const STORE_LABELS = new Map<string, string>([
  ['LevelUp', 'Level-ups'],
  ['NewSpell', 'Neue Zauber'],
  ['Improvement', 'Verbesserungen'],
  ['Variant', 'Varianten'],
  ['Infusion', 'Infusionen'],
  ['Artifact', 'Artefakte'],
]);

export function storeLabel(kind: string): string {
  return STORE_LABELS.get(kind) ?? kind;
}

export interface RankEntry {
  wizardId: WizardId;
  rank: number;
  /** Fortschritt zum nächsten Rang in Prozent (0–100). */
  progress: number;
  /** Werte aus dem letzten abweichenden Rang-Block dieser Sitzung, null ohne Vergleich. */
  prevRank: number | null;
  prevProgress: number | null;
}

export interface CurrentRun {
  /** Shops seit dem letzten Run-Start, nach Art (z. B. LevelUp, NewSpell). */
  stores: Record<string, number>;
  /** Das Spiel hat "run is ending" gemeldet. */
  ending: boolean;
  /** Nach dem Run-Start wurde ein neuer Rang-Block geschrieben, der Run ist also vorbei. */
  ranked: boolean;
}

export interface ProgressSnapshot {
  ranks: RankEntry[];
  unknownNames: string[];
  runsWithStores: number;
  currentRun: CurrentRun | null;
  lastWizardId: WizardId | null;
  fileName: string;
  fileModified: number;
  importedAt: number;
  /** Viele Zeilen gelesen, aber kein Rang-Block, Run oder Zauberer erkannt: wahrscheinlich ein neues Log-Format. */
  formatUnknown: boolean;
}

const MAX_UNKNOWN_NAMES = 50;

/** Ab so vielen nicht leeren Zeilen ohne ein erkanntes Muster meldet Spellsight ein unbekanntes Log-Format. */
const FORMAT_CHECK_LINES = 2000;

type RankBlock = Map<WizardId, { rank: number; progress: number }>;

function hasStores(run: CurrentRun): boolean {
  return Object.keys(run.stores).length > 0;
}

function sameBlock(a: RankBlock, b: RankBlock): boolean {
  if (a.size !== b.size) return false;
  for (const [id, value] of a) {
    const other = b.get(id);
    if (!other || other.rank !== value.rank || other.progress !== value.progress) return false;
  }
  return true;
}

function toBlock(entries: readonly RankValue[]): RankBlock {
  return new Map(entries.map((e) => [e.wizardId, { rank: e.rank, progress: e.progress }] as const));
}

/**
 * Nimmt einen neuen Rang-Block auf. prev bleibt der letzte Block, der vom aktuellen abweicht,
 * damit ein unveränderter Block den Vergleich nicht auf null setzt.
 */
function advance(last: RankBlock | null, prev: RankBlock | null, block: RankBlock): [RankBlock, RankBlock | null] {
  if (last === null) return [block, null];
  return sameBlock(block, last) ? [block, prev] : [block, last];
}

function rankGain(entry: RankEntry): number | null {
  if (entry.prevRank === null || entry.prevProgress === null) return null;
  return (entry.rank - entry.prevRank) * 100 + entry.progress - entry.prevProgress;
}

/**
 * Verfolgt den Fortschritt Zeile für Zeile, z. B. beim Live-Mitlesen.
 * Speicher bleibt konstant: Es werden nur der letzte und der letzte abweichende Rang-Block gehalten.
 * snapshot() berücksichtigt auch einen noch offenen Rang-Block, ohne ihn abzuschließen.
 */
export class ProgressTracker {
  private readonly parser: LineParser;
  private last: RankBlock | null = null;
  private prev: RankBlock | null = null;
  private unknown = new Set<string>();
  private run: CurrentRun | null = null;
  private finishedRunsWithStores = 0;
  private linesRead = 0;
  private formatKnown = false;

  constructor(rules: ParserRules = DEFAULT_RULES) {
    this.parser = new LineParser(rules);
  }

  feed(line: string): LogEvent[] {
    if (line.trim() !== '') this.linesRead++;
    return this.apply(this.parser.feed(line));
  }

  flush(): LogEvent[] {
    return this.apply(this.parser.flush());
  }

  /** Verwirft alles, z. B. wenn das Spiel neu gestartet und das Log neu angelegt wurde. */
  reset(): void {
    this.parser.reset();
    this.last = null;
    this.prev = null;
    this.unknown = new Set();
    this.run = null;
    this.finishedRunsWithStores = 0;
    this.linesRead = 0;
    this.formatKnown = false;
  }

  snapshot(fileName: string, fileModified: number): ProgressSnapshot {
    let last = this.last;
    let prev = this.prev;
    const run: CurrentRun | null = this.run ? { ...this.run, stores: { ...this.run.stores } } : null;
    const pending = this.parser.pending();
    if (pending.length > 0) {
      [last, prev] = advance(last, prev, toBlock(pending));
      if (run) run.ranked = true;
    }

    const ranks: RankEntry[] = [];
    if (last) {
      for (const [wizardId, value] of last) {
        const before = prev?.get(wizardId);
        ranks.push({
          wizardId,
          rank: value.rank,
          progress: value.progress,
          prevRank: before?.rank ?? null,
          prevProgress: before?.progress ?? null,
        });
      }
    }

    let lastWizardId: WizardId | null = null;
    let best = 0.001;
    for (const entry of ranks) {
      const gain = rankGain(entry);
      if (gain !== null && gain > best) {
        best = gain;
        lastWizardId = entry.wizardId;
      }
    }

    return {
      ranks,
      unknownNames: [...this.unknown],
      runsWithStores: this.finishedRunsWithStores + (run && hasStores(run) ? 1 : 0),
      currentRun: run,
      lastWizardId,
      fileName,
      fileModified,
      formatUnknown: this.linesRead >= FORMAT_CHECK_LINES && !this.formatKnown && pending.length === 0,
      importedAt: Date.now(),
    };
  }

  private apply(events: LogEvent[]): LogEvent[] {
    for (const event of events) {
      if (event.type !== 'runEnding') this.formatKnown = true;
      switch (event.type) {
        case 'rankBlock':
          [this.last, this.prev] = advance(this.last, this.prev, toBlock(event.entries));
          if (this.run) this.run.ranked = true;
          break;
        case 'unknownWizard':
          if (this.unknown.size < MAX_UNKNOWN_NAMES) this.unknown.add(event.name);
          break;
        case 'store': {
          const run: CurrentRun = this.run ?? { stores: {}, ending: false, ranked: false };
          run.stores[event.kind] = (run.stores[event.kind] ?? 0) + 1;
          this.run = run;
          break;
        }
        case 'runStart':
          if (this.run && hasStores(this.run)) this.finishedRunsWithStores++;
          this.run = { stores: {}, ending: false, ranked: false };
          break;
        case 'runEnding':
          if (this.run) this.run.ending = true;
          break;
      }
    }
    return events;
  }
}

/** Liest ein vollständiges Log auf einmal ein. */
export function parsePlayerLog(
  text: string,
  fileName: string,
  fileModified: number,
  rules: ParserRules = DEFAULT_RULES,
): ProgressSnapshot {
  const tracker = new ProgressTracker(rules);
  for (const line of text.split(/\r?\n/)) tracker.feed(line);
  tracker.flush();
  return tracker.snapshot(fileName, fileModified);
}

const WIZARD_IDS: readonly WizardId[] = WIZARDS.map((w) => w.id);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finite(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function wizardIdOf(value: unknown): WizardId | null {
  for (const id of WIZARD_IDS) {
    if (id === value) return id;
  }
  return null;
}

/** Prüft den gespeicherten Stand aus localStorage; ungültige Einträge werden verworfen. */
export function sanitizeSnapshot(raw: unknown): ProgressSnapshot | null {
  if (!isRecord(raw) || !Array.isArray(raw.ranks)) return null;

  const ranks: RankEntry[] = [];
  for (const item of raw.ranks) {
    if (!isRecord(item)) continue;
    const wizardId = wizardIdOf(item.wizardId);
    const rank = finite(item.rank);
    const progress = finite(item.progress);
    if (!wizardId || rank === null || progress === null) continue;
    ranks.push({ wizardId, rank, progress, prevRank: finite(item.prevRank), prevProgress: finite(item.prevProgress) });
  }

  let currentRun: CurrentRun | null = null;
  const rawRun = raw.currentRun;
  if (isRecord(rawRun)) {
    const stores: Record<string, number> = {};
    const rawStores = rawRun.stores;
    if (isRecord(rawStores)) {
      for (const [kind, value] of Object.entries(rawStores)) {
        const n = finite(value);
        if (n !== null && n >= 0 && kind !== '__proto__' && /^\w+$/.test(kind)) stores[kind] = Math.floor(n);
      }
    }
    currentRun = { stores, ending: rawRun.ending === true, ranked: rawRun.ranked === true };
  }

  const unknownNames = Array.isArray(raw.unknownNames)
    ? raw.unknownNames.filter((n): n is string => typeof n === 'string').slice(0, MAX_UNKNOWN_NAMES)
    : [];

  return {
    ranks,
    unknownNames,
    runsWithStores: Math.max(0, Math.floor(finite(raw.runsWithStores) ?? 0)),
    currentRun,
    lastWizardId: wizardIdOf(raw.lastWizardId),
    fileName: typeof raw.fileName === 'string' ? raw.fileName.slice(0, 260) : 'Player.log',
    fileModified: finite(raw.fileModified) ?? 0,
    importedAt: finite(raw.importedAt) ?? 0,
    formatUnknown: raw.formatUnknown === true,
  };
}