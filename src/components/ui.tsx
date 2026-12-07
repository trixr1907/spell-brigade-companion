import type { ReactNode } from 'react';
import { Droplet, Flame, Moon, Snowflake, Zap } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { gameNameDe } from '../data/gameNamesDe';
import { useNameStyle } from '../lib/nameStyle';
import { ELEMENTS, ELEMENT_ORDER } from '../data/infusions';
import { INFUSION_TAG_LABELS, RISK_COLORS, VERDICT_LABELS } from '../lib/constants';
import { SOURCE_LABELS, VERDICT_COLORS } from '../lib/labels';
import type { AdvancedInfusion, DataSource, ElementId, InfusionTag, RiskLevel, Tier, Verdict } from '../types';

export const ELEMENT_ICONS: Record<ElementId, LucideIcon> = {
  fire: Flame,
  lightning: Zap,
  acid: Droplet,
  ice: Snowflake,
  dark: Moon,
};

const TIER_CLASSES: Record<Tier, string> = {
  S: 'bg-tier-s text-obsidian',
  A: 'bg-tier-a text-obsidian',
  B: 'bg-tier-b text-white',
};

export function TierBadge({ tier, title }: { tier: Tier; title?: string }) {
  return (
    <span
      className={`inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded px-1 font-mono text-[11px] font-bold leading-none ${TIER_CLASSES[tier]}`}
      title={title ?? `Tier ${tier}`}
    >
      {tier}
    </span>
  );
}

export function VerdictBadge({ verdict }: { verdict: Verdict }) {
  const color = VERDICT_COLORS[verdict];
  return (
    <span
      className="inline-flex shrink-0 items-center rounded border px-1.5 text-[11px] font-semibold leading-5"
      style={{ color, borderColor: `${color}66`, backgroundColor: `${color}14` }}
    >
      {VERDICT_LABELS[verdict]}
    </span>
  );
}

export function OrigBadge({ children }: { children: ReactNode }) {
  const style = useNameStyle();
  const de = style === 'de' && typeof children === 'string' ? gameNameDe(children) : undefined;
  return (
    <span
      className="orig-badge"
      title={de ? `Deutscher Spielname · englisches Original: ${String(children)}` : 'Originaler In-Game-Name'}
    >
      {de ?? children}
      {de ? <span className="font-normal opacity-70"> · {children}</span> : null}
    </span>
  );
}

/**
 * Originaler In-Game-Name mit dem deutschen Namen aus der Spiel-Lokalisierung daneben.
 * Zeigt nur den Originalnamen, wenn das Spiel keinen abweichenden deutschen Namen kennt.
 */
export function GameName({ name, className = '' }: { name: string; className?: string }) {
  const style = useNameStyle();
  const de = style === 'de' ? gameNameDe(name) : undefined;
  return (
    <span className={`inline-flex min-w-0 items-baseline gap-1 ${className}`}>
      <span className="truncate">{de ?? name}</span>
      {de ? (
        <span className="truncate text-[10px] font-normal text-slate-500" title="Englischer Originalname">
          {name}
        </span>
      ) : null}
    </span>
  );
}

const SOURCE_TITLES: Record<DataSource, string> = {
  spielwert: 'Feste Spielmechanik',
  community: 'Community-Meta-Empfehlung, kein harter Spielwert',
  unverifiziert: 'Nicht gegen eine Quelle geprüft',
};

/** Markiert nur Daten, die keine harten Spielwerte sind. */
export function SourceBadge({ source }: { source: DataSource }) {
  if (source === 'spielwert') return null;
  const cls = source === 'community' ? 'border-sky-900 text-sky-300' : 'border-amber-900 text-amber-300';
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded border px-1 text-[10px] leading-4 ${cls}`}
      title={SOURCE_TITLES[source]}
    >
      {SOURCE_LABELS[source]}
    </span>
  );
}

export function RiskMeter({ level }: { level: RiskLevel }) {
  const color = RISK_COLORS[level];
  return (
    <span
      className="inline-flex shrink-0 items-center gap-0.5"
      role="img"
      aria-label={`Friendly-Fire-Risiko ${level} von 5`}
      title={`Friendly-Fire-Risiko ${level}/5`}
    >
      {[1, 2, 3, 4, 5].map((i) => (
        <span
          key={i}
          className="h-3 w-1.5 rounded-sm"
          style={{ backgroundColor: i <= level ? color : '#2A3447' }}
        />
      ))}
    </span>
  );
}

export function ElementChip({ id, compact = false }: { id: ElementId; compact?: boolean }) {
  const element = ELEMENTS[id];
  const Icon = ELEMENT_ICONS[id];
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1 rounded border px-1.5 text-[11px] font-medium leading-5"
      style={{ color: element.color, borderColor: `${element.color}55`, backgroundColor: `${element.color}14` }}
      title={`${element.name} (${element.nameDe}) – ${element.status}`}
    >
      <Icon className="h-3 w-3" aria-hidden />
      {compact ? <span className="sr-only">{element.name}</span> : element.name}
    </span>
  );
}

interface ElementPickerProps {
  value: ElementId | null;
  onChange: (value: ElementId | null) => void;
  label: string;
}

/** Fünf Element-Buttons; ein zweiter Klick auf das aktive Element hebt die Auswahl auf. */
export function ElementPicker({ value, onChange, label }: ElementPickerProps) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1">
      {ELEMENT_ORDER.map((id) => {
        const element = ELEMENTS[id];
        const Icon = ELEMENT_ICONS[id];
        const active = value === id;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={active}
            title={`${element.name} (${element.nameDe})`}
            onClick={() => onChange(active ? null : id)}
            className="inline-flex h-7 w-7 items-center justify-center rounded border transition hover:brightness-125"
            style={
              active
                ? { backgroundColor: element.color, borderColor: element.color, color: '#0A0D14' }
                : { borderColor: '#2A3447', color: element.color }
            }
          >
            <Icon className="h-3.5 w-3.5" aria-hidden />
            <span className="sr-only">{element.name}</span>
          </button>
        );
      })}
    </div>
  );
}

export function InfusionName({ infusion }: { infusion: AdvancedInfusion }) {
  const [a, b] = infusion.elements;
  return (
    <span className="inline-flex min-w-0 items-center gap-1 font-semibold text-slate-100">
      <span className="flex shrink-0 -space-x-0.5" aria-hidden>
        <span className="h-2.5 w-2.5 rounded-full ring-1 ring-obsidian" style={{ backgroundColor: ELEMENTS[a].color }} />
        <span className="h-2.5 w-2.5 rounded-full ring-1 ring-obsidian" style={{ backgroundColor: ELEMENTS[b].color }} />
      </span>
      <GameName name={infusion.name} />
    </span>
  );
}

const TAG_COLORS: Record<InfusionTag, string> = {
  'boss-killer': '#F59E0B',
  'crowd-control': '#38BDF8',
  'crit-scaling': '#F472B6',
  'friendly-fire': '#EF4444',
  'coop-strong': '#22C55E',
};

export function InfusionTagBadge({ tag }: { tag: InfusionTag }) {
  const color = TAG_COLORS[tag];
  return (
    <span
      className="inline-flex shrink-0 items-center rounded border px-1.5 text-[10px] font-semibold uppercase leading-4 tracking-wide"
      style={{ color, borderColor: `${color}55` }}
    >
      {INFUSION_TAG_LABELS[tag]}
    </span>
  );
}

export function tagColor(tag: InfusionTag): string {
  return TAG_COLORS[tag];
}

interface PanelProps {
  title: string;
  icon?: LucideIcon;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function Panel({ title, icon: Icon, actions, children, className = '' }: PanelProps) {
  return (
    <section className={`hud-panel min-w-0 ${className}`} aria-label={title}>
      <header className="flex items-center justify-between gap-2 border-b border-slate-line px-3 py-2">
        <h2 className="hud-title flex min-w-0 items-center gap-1.5">
          {Icon ? <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden /> : null}
          <span className="truncate">{title}</span>
        </h2>
        {actions}
      </header>
      <div className="p-3">{children}</div>
    </section>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h3 className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
      {children}
    </h3>
  );
}

export interface SegOption<T extends string> {
  value: T;
  label: string;
  icon?: LucideIcon;
}

interface SegmentedProps<T extends string> {
  options: readonly SegOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
}

export function Segmented<T extends string>({ options, value, onChange, ariaLabel }: SegmentedProps<T>) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className="inline-flex rounded border border-slate-line bg-obsidian p-0.5">
      {options.map((option) => {
        const active = option.value === value;
        const Icon = option.icon;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.value)}
            className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium transition-colors ${
              active ? 'bg-slate-soft text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {Icon ? <Icon className="h-3.5 w-3.5" aria-hidden /> : null}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}