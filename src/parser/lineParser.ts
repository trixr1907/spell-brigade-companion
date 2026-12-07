import type { WizardId } from '../types';
import { DEFAULT_RULES } from './rules';
import type { ParserRules } from './rules';

export interface RankValue {
  wizardId: WizardId;
  rank: number;
  /** Fortschritt zum nächsten Rang in Prozent (0–100). */
  progress: number;
}

export type LogEvent =
  | { type: 'rankBlock'; entries: readonly RankValue[] }
  | { type: 'unknownWizard'; name: string }
  | { type: 'runStart' }
  | { type: 'store'; kind: string }
  | { type: 'runEnding' };

/**
 * Zustandsbehafteter Parser für Player.log, eine Zeile pro Aufruf.
 * Ein Rang-Block wird erst gemeldet, wenn er endet: bei einer Shop-Zeile, einem Run-Start,
 * einem erneut genannten Zauberer oder bei flush().
 */
export class LineParser {
  private readonly rules: ParserRules;
  private current = new Map<WizardId, RankValue>();

  constructor(rules: ParserRules = DEFAULT_RULES) {
    this.rules = rules;
  }

  feed(raw: string): LogEvent[] {
    const line = raw.trim();
    if (line === '') return [];
    const out: LogEvent[] = [];

    const rank = this.rules.rankLine.exec(line);
    if (rank) {
      const name = rank[1] ?? '';
      const wizardId = this.rules.wizardNames.get(name);
      if (!wizardId) {
        out.push({ type: 'unknownWizard', name });
        return out;
      }
      const value = Number(rank[2]);
      const progress = Number(rank[3]);
      if (!Number.isFinite(value) || !Number.isFinite(progress)) return out;
      if (this.current.has(wizardId)) this.endBlock(out);
      this.current.set(wizardId, { wizardId, rank: value, progress });
      return out;
    }

    const store = this.rules.storeLine.exec(line);
    if (store) {
      this.endBlock(out);
      out.push({ type: 'store', kind: store[1] ?? 'Unbekannt' });
      return out;
    }

    if (line.startsWith(this.rules.runStartPrefix)) {
      this.endBlock(out);
      out.push({ type: 'runStart' });
      return out;
    }

    if (line.includes(this.rules.runEndingContains)) out.push({ type: 'runEnding' });
    return out;
  }

  /** Schließt einen offenen Rang-Block ab, z. B. am Dateiende. */
  flush(): LogEvent[] {
    const out: LogEvent[] = [];
    this.endBlock(out);
    return out;
  }

  /** Einträge des noch offenen Rang-Blocks, ohne ihn abzuschließen. */
  pending(): RankValue[] {
    return [...this.current.values()];
  }

  /** Verwirft den Zustand, z. B. wenn das Log neu beginnt. */
  reset(): void {
    this.current = new Map();
  }

  private endBlock(out: LogEvent[]): void {
    if (this.current.size === 0) return;
    out.push({ type: 'rankBlock', entries: [...this.current.values()] });
    this.current = new Map();
  }
}