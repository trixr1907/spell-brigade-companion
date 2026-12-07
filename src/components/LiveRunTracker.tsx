import { Crosshair, ListChecks, StickyNote } from 'lucide-react';
import { getBuild } from '../data/builds';
import { ELEMENTS, combineElements } from '../data/infusions';
import { SPELLS } from '../data/spells';
import { SLOT_UNLOCKS } from '../lib/constants';
import { gameLabel } from '../lib/gameLabel';
import { useNameStyle } from '../lib/nameStyle';
import { startSpellFor } from '../lib/runLogic';
import { MAX_NOTES_LENGTH } from '../lib/storage';
import { ElementPicker, InfusionName, Panel, SectionTitle } from './ui';
import type { BuildSlot, ElementId, RunState, SlotKey, SpellId, TrackedSlot } from '../types';

const SORTED_SPELLS = [...SPELLS].sort((a, b) => a.name.localeCompare(b.name, 'de'));
const OBJECTIVE_LABELS: readonly string[] = ['Objective 1', 'Objective 2', 'Objective 3', 'Objective 4'];
/** Spawn-Zeiten der Scroll-Kisten laut Spiel-Wiki (Scrolls hießen im Early Access „Relics“) */
const CHEST_LABELS: readonly string[] = ['Scroll-Kiste 1 · ab 2:00', 'Scroll-Kiste 2 · 11:00–11:59', 'Scroll-Kiste 3 · ab 19:00'];

function toSpellId(value: string): SpellId | null {
  return SPELLS.find((s) => s.id === value)?.id ?? null;
}

interface Props {
  run: RunState;
  onSlotChange: (slot: SlotKey, patch: Partial<TrackedSlot>) => void;
  onToggleObjective: (index: number) => void;
  onToggleChest: (index: number) => void;
  notes: string;
  onNotes: (notes: string) => void;
}

export function LiveRunTracker({ run, onSlotChange, onToggleObjective, onToggleChest, notes, onNotes }: Props) {
  const build = run.buildId ? getBuild(run.buildId) : undefined;
  const objectivesDone = run.objectivesDone.filter(Boolean).length;
  const chestsDone = run.chestsDone.filter(Boolean).length;

  return (
    <Panel title="Live-Run-Tracker" icon={Crosshair}>
      <ol className="stagger-in grid gap-2 sm:grid-cols-2">
        {SLOT_UNLOCKS.map((unlock) => {
          const tracked = run.slots[unlock.slot];
          const planned = build?.slots.find((s) => s.slot === unlock.slot);
          const plannedSpell =
            unlock.slot === 'start' ? startSpellFor(run.wizardId, run.outfit, build) : (planned?.spellId ?? null);
          return (
            <SlotCard
              key={unlock.slot}
              label={unlock.labelDe}
              startingLevel={unlock.startingSpellLevel}
              tracked={tracked}
              planned={planned}
              plannedSpell={plannedSpell}
              onChange={(patch) => onSlotChange(unlock.slot, patch)}
            />
          );
        })}
      </ol>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <SectionTitle>
            <ListChecks className="h-3 w-3" aria-hidden />
            Objectives {objectivesDone}/4
          </SectionTitle>
          <ul className="stagger-in grid grid-cols-2 gap-1">
            {OBJECTIVE_LABELS.map((label, i) => (
              <li key={label}>
                <CheckRow label={label} checked={run.objectivesDone[i] === true} onToggle={() => onToggleObjective(i)} />
              </li>
            ))}
          </ul>
        </div>
        <div>
          <SectionTitle>Scroll-Kisten {chestsDone}/3</SectionTitle>
          <ul className="stagger-in grid grid-cols-2 gap-1">
            {CHEST_LABELS.map((label, i) => (
              <li key={label}>
                <CheckRow label={label} checked={run.chestsDone[i] === true} onToggle={() => onToggleChest(i)} />
              </li>
            ))}
          </ul>
        </div>
      </div>

      <label className="mt-3 block">
        <SectionTitle>
          <StickyNote className="h-3 w-3" aria-hidden />
          Notizen
        </SectionTitle>
        <textarea
          value={notes}
          maxLength={MAX_NOTES_LENGTH}
          onChange={(e) => onNotes(e.target.value)}
          rows={3}
          placeholder="Eigene Notizen zum Run (wird lokal gespeichert)"
          className="w-full resize-y rounded border border-slate-line bg-obsidian px-2 py-1.5 text-xs text-slate-200 placeholder:text-slate-600 focus:border-slate-soft focus:outline-none"
        />
      </label>
    </Panel>
  );
}

interface SlotCardProps {
  label: string;
  startingLevel: number;
  tracked: TrackedSlot;
  planned: BuildSlot | undefined;
  plannedSpell: SpellId | null;
  onChange: (patch: Partial<TrackedSlot>) => void;
}

function SlotCard({ label, startingLevel, tracked, planned, plannedSpell, onChange }: SlotCardProps) {
  const nameStyle = useNameStyle();
  const improvised = plannedSpell !== null && tracked.spellId !== plannedSpell;
  const result =
    tracked.infusionLv7 && tracked.infusionLv14 ? combineElements(tracked.infusionLv7, tracked.infusionLv14) : null;
  const single = tracked.infusionLv7 ?? tracked.infusionLv14;
  const offPlan =
    planned !== undefined &&
    ((tracked.infusionLv7 !== null && tracked.infusionLv7 !== planned.infusionLv7) ||
      (tracked.infusionLv14 !== null && tracked.infusionLv14 !== planned.infusionLv14));

  const setInfusion = (key: 'infusionLv7' | 'infusionLv14', doneKey: 'lv7Done' | 'lv14Done', value: ElementId | null) => {
    onChange(value === null ? { [key]: null, [doneKey]: false } : { [key]: value });
  };

  return (
    <li className="rounded border border-slate-line bg-obsidian/60 p-2">
      <div className="mb-1.5 flex items-center justify-between gap-1">
        <span className="font-mono text-[11px] font-bold text-el-ice">{label}</span>
        <span className="flex items-center gap-1 text-[10px] text-slate-500">
          {startingLevel > 1 ? `Spell-Lv ${startingLevel}` : null}
          {improvised ? <span className="rounded border border-amber-800 px-1 text-amber-300">improvisiert</span> : null}
        </span>
      </div>

      <label className="block">
        <span className="sr-only">Zauber für {label}</span>
        <select
          value={tracked.spellId ?? ''}
          onChange={(e) => onChange({ spellId: toSpellId(e.target.value) })}
          className="w-full rounded border border-slate-line bg-slate-hud px-1.5 py-1 text-xs text-slate-100"
        >
          <option value="">– kein Zauber –</option>
          {SORTED_SPELLS.map((spell) => (
            <option key={spell.id} value={spell.id}>
              {gameLabel(spell.name, nameStyle)}
            </option>
          ))}
        </select>
      </label>

      <div className="mt-1.5 space-y-1">
        <InfusionRow
          label="Lv 7"
          value={tracked.infusionLv7}
          done={tracked.lv7Done}
          onPick={(v) => setInfusion('infusionLv7', 'lv7Done', v)}
          onDone={() => onChange({ lv7Done: !tracked.lv7Done })}
        />
        <InfusionRow
          label="Lv 14"
          value={tracked.infusionLv14}
          done={tracked.lv14Done}
          onPick={(v) => setInfusion('infusionLv14', 'lv14Done', v)}
          onDone={() => onChange({ lv14Done: !tracked.lv14Done })}
        />
      </div>

      <div className="mt-1.5 min-h-5 text-[11px]">
        {result ? (
          <span className="flex items-center gap-1">
            <span className="text-slate-500">Ergebnis:</span>
            <InfusionName infusion={result} />
          </span>
        ) : single ? (
          <span style={{ color: ELEMENTS[single].color }}>
            {ELEMENTS[single].name}: {ELEMENTS[single].status}
          </span>
        ) : (
          <span className="text-slate-600">Noch keine Infusion</span>
        )}
      </div>
      {offPlan && planned ? (
        <p className="text-[10px] text-amber-300/80">
          Plan: {ELEMENTS[planned.infusionLv7].name} + {ELEMENTS[planned.infusionLv14].name} ={' '}
          {combineElements(planned.infusionLv7, planned.infusionLv14).name}
        </p>
      ) : null}
    </li>
  );
}

interface InfusionRowProps {
  label: string;
  value: ElementId | null;
  done: boolean;
  onPick: (value: ElementId | null) => void;
  onDone: () => void;
}

function InfusionRow({ label, value, done, onPick, onDone }: InfusionRowProps) {
  return (
    <div className="flex items-center gap-1.5">
      <input
        type="checkbox"
        checked={done}
        onChange={onDone}
        aria-label={`${label}-Infusion gewählt`}
        className="h-3.5 w-3.5 shrink-0 accent-sky-400"
      />
      <span className={`w-9 shrink-0 text-[11px] ${done ? 'text-emerald-300' : 'text-slate-500'}`}>{label}</span>
      <ElementPicker value={value} onChange={onPick} label={`${label}-Infusion`} />
    </div>
  );
}

function CheckRow({ label, checked, onToggle }: { label: string; checked: boolean; onToggle: () => void }) {
  return (
    <label
      className={`flex cursor-pointer items-center gap-1.5 rounded border px-1.5 py-1 text-xs transition-colors ${
        checked ? 'border-emerald-700 bg-emerald-500/10 text-emerald-200 line-through' : 'border-slate-line text-slate-300 hover:border-slate-soft'
      }`}
    >
      <input type="checkbox" checked={checked} onChange={onToggle} className="h-3.5 w-3.5 accent-emerald-400" />
      {label}
    </label>
  );
}