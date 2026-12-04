import { getBuild, getBuildsForWizard } from '../data/builds';
import { getCovenant } from '../data/scrollsAndCovenants';
import { TIPS } from '../data/tips';
import { getStartSpell, getWizard } from '../data/wizards';
import { DEFAULT_RUN, EMPTY_SLOT } from './constants';
import { TIER_RANK } from './labels';
import type {
  Build,
  CovenantId,
  GameMode,
  Outfit,
  RunState,
  SlotKey,
  SpellId,
  StatId,
  Tip,
  TrackedSlot,
  WizardId,
} from '../types';

export type ConfigPatch = Partial<
  Pick<RunState, 'wizardId' | 'mode' | 'outfit' | 'playerCount' | 'realmId' | 'covenants'>
>;

type Bool4 = RunState['objectivesDone'];
type Bool3 = RunState['chestsDone'];

const NO_OBJECTIVES: Bool4 = [false, false, false, false];
const NO_CHESTS: Bool3 = [false, false, false];

export function buildFits(build: Build, mode: GameMode, outfit: Outfit): boolean {
  const modeOk = build.mode === 'beide' || build.mode === mode;
  const outfitOk = build.outfit === 'beide' || build.outfit === outfit;
  return modeOk && outfitOk;
}

/** Builds eines Zauberers: passende zuerst, exakte Modus-Treffer vor "beide", dann nach Tier. */
export function rankBuilds(wizardId: WizardId, mode: GameMode, outfit: Outfit): Build[] {
  return [...getBuildsForWizard(wizardId)].sort((a, b) => {
    const fitA = buildFits(a, mode, outfit) ? 0 : 1;
    const fitB = buildFits(b, mode, outfit) ? 0 : 1;
    if (fitA !== fitB) return fitA - fitB;
    const exactA = a.mode === mode ? 0 : 1;
    const exactB = b.mode === mode ? 0 : 1;
    if (exactA !== exactB) return exactA - exactB;
    return TIER_RANK[a.tier] - TIER_RANK[b.tier];
  });
}

/** Ein Build für genau dieses Outfit legt den Startzauber fest, sonst gilt der Startzauber des Outfits. */
export function startSpellFor(wizardId: WizardId, outfit: Outfit, build: Build | undefined): SpellId | null {
  if (build && build.outfit === outfit) {
    return build.slots[0].spellId;
  }
  return getStartSpell(getWizard(wizardId), outfit) ?? build?.slots[0].spellId ?? null;
}

function slotsFromBuild(build: Build | undefined, startSpell: SpellId | null): Record<SlotKey, TrackedSlot> {
  const slots: Record<SlotKey, TrackedSlot> = {
    start: { ...EMPTY_SLOT, spellId: startSpell },
    lv5: { ...EMPTY_SLOT },
    lv13: { ...EMPTY_SLOT },
    lv20: { ...EMPTY_SLOT },
  };
  if (!build) return slots;
  for (const buildSlot of build.slots) {
    slots[buildSlot.slot] = {
      spellId: buildSlot.slot === 'start' ? (startSpell ?? buildSlot.spellId) : buildSlot.spellId,
      infusionLv7: buildSlot.infusionLv7,
      infusionLv14: buildSlot.infusionLv14,
      lv7Done: false,
      lv14Done: false,
    };
  }
  return slots;
}

function createRunWithBuild(base: RunState, build: Build | undefined): RunState {
  return {
    ...base,
    buildId: build?.id ?? null,
    slots: slotsFromBuild(build, startSpellFor(base.wizardId, base.outfit, build)),
  };
}

export function withDefaultBuild(run: RunState): RunState {
  if (run.buildId) return run;
  const build = rankBuilds(run.wizardId, run.mode, run.outfit)[0];
  const hasTrackedSpells = Object.values(run.slots).some((slot) => slot.spellId !== null);
  return hasTrackedSpells ? { ...run, buildId: build?.id ?? null } : createRunWithBuild(run, build);
}

export function createInitialRun(): RunState {
  return withDefaultBuild(DEFAULT_RUN);
}

/**
 * Übernimmt Änderungen aus dem Run-Konfigurator.
 * Bei einem Zauberer-Wechsel startet ein frischer Run. Wechseln Modus oder Outfit, bleibt der
 * aktive Build erhalten, solange er passt; sonst wird der beste passende Build geladen.
 */
export function applyConfig(run: RunState, patch: ConfigPatch): RunState {
  const next: RunState = { ...run, ...patch };

  if (next.wizardId !== run.wizardId) {
    const build = rankBuilds(next.wizardId, next.mode, next.outfit)[0];
    return { ...createRunWithBuild(next, build), objectivesDone: NO_OBJECTIVES, chestsDone: NO_CHESTS };
  }

  if (next.mode !== run.mode || next.outfit !== run.outfit) {
    const current = run.buildId ? getBuild(run.buildId) : undefined;
    if (!current || !buildFits(current, next.mode, next.outfit)) {
      return createRunWithBuild(next, rankBuilds(next.wizardId, next.mode, next.outfit)[0]);
    }
    if (next.outfit !== run.outfit) {
      return {
        ...next,
        slots: {
          ...next.slots,
          start: { ...next.slots.start, spellId: startSpellFor(next.wizardId, next.outfit, current) },
        },
      };
    }
  }

  return next;
}

export function selectBuild(run: RunState, buildId: string): RunState {
  const build = getBuild(buildId);
  if (!build || build.wizardId !== run.wizardId) return run;
  return createRunWithBuild(run, build);
}

/** "Neuer Run": Spell-Slots aus dem aktiven Build neu laden, Checklisten leeren. */
export function resetRun(run: RunState): RunState {
  const build = (run.buildId ? getBuild(run.buildId) : undefined) ?? rankBuilds(run.wizardId, run.mode, run.outfit)[0];
  return { ...createRunWithBuild(run, build), objectivesDone: NO_OBJECTIVES, chestsDone: NO_CHESTS };
}

export interface RankedStat {
  stat: StatId;
  /** Namen der Covenants, die diesen Stat nach vorne schieben */
  shiftedBy: readonly string[];
}

export function effectiveStatPriority(build: Build, covenants: readonly CovenantId[]): RankedStat[] {
  const shifts = new Map<StatId, string[]>();
  for (const id of covenants) {
    const covenant = getCovenant(id);
    for (const stat of covenant.statShift) {
      const names = shifts.get(stat) ?? [];
      names.push(covenant.name);
      shifts.set(stat, names);
    }
  }
  const ordered: StatId[] = [...shifts.keys(), ...build.statPriority.filter((stat) => !shifts.has(stat))];
  return ordered.map((stat) => ({ stat, shiftedBy: shifts.get(stat) ?? [] }));
}

function tipMatches(tip: Tip, run: RunState): boolean {
  const { filter } = tip;
  if (filter.wizardIds && !filter.wizardIds.includes(run.wizardId)) return false;
  if (filter.mode && filter.mode !== run.mode) return false;
  if (filter.realmIds && !filter.realmIds.includes(run.realmId)) return false;
  if (filter.covenantIds && !filter.covenantIds.some((id) => run.covenants.includes(id))) return false;
  return true;
}

function tipWeight(tip: Tip, run: RunState): number {
  const covenantHit = tip.filter.covenantIds?.some((id) => run.covenants.includes(id)) ?? false;
  const specific = tip.filter.wizardIds ? 0 : 1;
  return (covenantHit ? 0 : 100) + tip.priority * 10 + specific;
}

/** Tipps passend zum Run: aktive Covenants zuerst, dann Priorität, dann zauberer-spezifische. */
export function filterTips(run: RunState): Tip[] {
  return TIPS.filter((tip) => tipMatches(tip, run)).sort((a, b) => tipWeight(a, run) - tipWeight(b, run));
}

export function toggle4(values: Bool4, index: number): Bool4 {
  return [
    index === 0 ? !values[0] : values[0],
    index === 1 ? !values[1] : values[1],
    index === 2 ? !values[2] : values[2],
    index === 3 ? !values[3] : values[3],
  ];
}

export function toggle3(values: Bool3, index: number): Bool3 {
  return [
    index === 0 ? !values[0] : values[0],
    index === 1 ? !values[1] : values[1],
    index === 2 ? !values[2] : values[2],
  ];
}