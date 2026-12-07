import { Ban, HeartPulse, Lightbulb, Pin, ShieldAlert, Sparkles, Star, Swords } from 'lucide-react';
import { motion } from 'motion/react';
import type { Variants } from 'motion/react';
import { AUGMENTATIONS, isCoopOnlyAugment } from '../data/augmentations';
import { getBuild } from '../data/builds';
import { combineElements } from '../data/infusions';
import { getScroll } from '../data/scrollsAndCovenants';
import { getSpell } from '../data/spells';
import { getWizard } from '../data/wizards';
import { BUILD_TAG_LABELS, RISK_COLORS, SLOT_UNLOCKS, STAT_LABELS } from '../lib/constants';
import { MODE_FIT_LABELS, OUTFIT_FIT_LABELS } from '../lib/labels';
import { buildFits, effectiveStatPriority, startSpellFor } from '../lib/runLogic';
import { ElementChip, GameName, InfusionName, OrigBadge, Panel, RiskMeter, SectionTitle, SourceBadge, TierBadge } from './ui';
import { NEUTRAL_TOKENS, accentStyle, pairTokens } from '../lib/elementTokens';
import type { ElementTokens } from '../lib/elementTokens';
import { spotlightMove } from '../lib/spotlight';
import type { Build, RunState } from '../types';

/** Akzent eines Builds: Mischfarbe der beiden Infusionen im ersten Slot. */
function buildTokens(build: Build): ElementTokens {
  const first = build.slots[0];
  return first ? pairTokens(first.infusionLv7, first.infusionLv14) : NEUTRAL_TOKENS;
}

const BUILD_LIST_VARIANTS: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.035 } },
};

const BUILD_ITEM_VARIANTS: Variants = {
  hidden: { opacity: 0, y: 6 },
  show: { opacity: 1, y: 0, transition: { duration: 0.2, ease: 'easeOut' } },
};

const PRIO_COLORS: readonly string[] = ['#22C55E', '#84CC16', '#EAB308'];
const PRIO_FALLBACK = '#8E9AB0';

interface Props {
  run: RunState;
  builds: readonly Build[];
  favorites: readonly string[];
  onToggleFavorite: (id: string) => void;
  onSelectBuild: (id: string) => void;
}

export function BuildPanel({ run, builds, favorites, onToggleFavorite, onSelectBuild }: Props) {
  const wizard = getWizard(run.wizardId);
  const build = run.buildId ? getBuild(run.buildId) : undefined;
  const standard = wizard.standardSpell ? getSpell(wizard.standardSpell).name : 'nicht verifiziert';
  const ascension = wizard.ascensionSpell ? getSpell(wizard.ascensionSpell).name : 'nicht verifiziert';

  return (
    <Panel title={`Builds · ${wizard.name}`} icon={Swords} actions={<SourceBadge source={wizard.source} />}>
      <dl className="mb-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-0.5 text-xs">
        <dt className="text-slate-500">Rolle</dt>
        <dd className="text-slate-200">{wizard.roleDe}</dd>
        <dt className={run.outfit === 'standard' ? 'font-semibold text-el-ice' : 'text-slate-500'}>Standard</dt>
        <dd className="min-w-0 text-slate-200">
          <GameName name={standard} />
        </dd>
        <dt className={run.outfit === 'ascension' ? 'font-semibold text-el-ice' : 'text-slate-500'}>Ascension</dt>
        <dd className="min-w-0 text-slate-200">
          <GameName name={ascension} />
        </dd>
        <dt className="text-slate-500">Passivfähigkeit</dt>
        <dd className={wizard.passiveDe ? 'text-slate-200' : 'text-slate-500'}>{wizard.passiveDe ?? 'nicht verifiziert'}</dd>
      </dl>

      <motion.ul
        key={run.wizardId}
        className="mb-3 flex flex-wrap gap-1.5"
        aria-label="Builds"
        variants={BUILD_LIST_VARIANTS}
        initial="hidden"
        animate="show"
      >
        {builds.map((b) => {
          const active = b.id === run.buildId;
          const fits = buildFits(b, run.mode, run.outfit);
          const favorite = favorites.includes(b.id);
          return (
            <motion.li key={b.id} layout variants={BUILD_ITEM_VARIANTS} className="flex">
              <button
                type="button"
                aria-pressed={active}
                onClick={() => onSelectBuild(b.id)}
                data-active={active}
                onPointerMove={spotlightMove}
                style={accentStyle(buildTokens(b))}
                className={`accent-card flex items-center gap-1.5 rounded-l px-2 py-1 text-left text-xs ${
                  active ? 'text-white' : 'text-slate-300'
                } ${fits ? '' : 'opacity-60'}`}
              >
                <TierBadge tier={b.tier} />
                <span className="font-display font-medium">{b.titleDe}</span>
                {fits ? null : (
                  <span className="text-[10px] text-slate-500">
                    ({MODE_FIT_LABELS[b.mode]}, {OUTFIT_FIT_LABELS[b.outfit]})
                  </span>
                )}
              </button>
              <button
                type="button"
                aria-pressed={favorite}
                aria-label={favorite ? `${b.titleDe} aus Favoriten entfernen` : `${b.titleDe} als Favorit markieren`}
                onClick={() => onToggleFavorite(b.id)}
                className="surface-2 rounded-r border border-l-0 border-white/10 px-1.5 transition active:scale-95 hover:border-white/30"
              >
                <Star className={`h-3.5 w-3.5 ${favorite ? 'fill-amber-400 text-amber-400' : 'text-slate-500'}`} aria-hidden />
              </button>
            </motion.li>
          );
        })}
      </motion.ul>

      {build ? (
        <BuildDetail build={build} run={run} />
      ) : (
        <p className="text-sm text-slate-500">Für diesen Zauberer ist kein Build hinterlegt.</p>
      )}
    </Panel>
  );
}

function BuildDetail({ build, run }: { build: Build; run: RunState }) {
  const coop = run.mode === 'coop';
  const startSpell = startSpellFor(run.wizardId, run.outfit, build);
  const mustAugs = build.augmentsMust.filter((a) => coop || !isCoopOnlyAugment(a));
  const hiddenAugs = build.augmentsMust.length - mustAugs.length;
  const buildSpellIds = build.slots.map((s) => s.spellId);
  const healAugs = coop
    ? AUGMENTATIONS.filter((a) => a.coopOnly && a.spellId !== null && buildSpellIds.includes(a.spellId))
    : [];
  const stats = effectiveStatPriority(build, run.covenants);
  const pins = build.scrollsPin.map((id) => getScroll(id)).filter((s) => coop || !s.coopOnly);
  const bans = build.scrollsBan.map((id) => getScroll(id));
  const riskColor = RISK_COLORS[build.friendlyFireRisk];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1.5">
        {build.tags.map((tag) => (
          <span key={tag} className="chip border-slate-line text-slate-300">
            {BUILD_TAG_LABELS[tag]}
          </span>
        ))}
        <span className="text-[11px] text-slate-500">
          {MODE_FIT_LABELS[build.mode]} · {OUTFIT_FIT_LABELS[build.outfit]}
        </span>
        <SourceBadge source={build.source} />
      </div>

      <div>
        <SectionTitle>
          <Sparkles className="h-3 w-3" aria-hidden />
          Spells & Infusions-Fahrplan
        </SectionTitle>
        <ol className="space-y-1.5">
          {build.slots.map((slot) => {
            const unlock = SLOT_UNLOCKS.find((u) => u.slot === slot.slot);
            const spell = getSpell(slot.slot === 'start' ? (startSpell ?? slot.spellId) : slot.spellId);
            const infusion = combineElements(slot.infusionLv7, slot.infusionLv14);
            return (
              <li key={slot.slot} className="rounded border border-slate-line bg-obsidian/60 p-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="w-11 shrink-0 font-mono text-[11px] font-bold text-el-ice">{unlock?.labelDe ?? slot.slot}</span>
                  <OrigBadge>{spell.name}</OrigBadge>
                  <TierBadge tier={spell.tier} />
                  {unlock && unlock.startingSpellLevel > 1 ? (
                    <span className="text-[10px] text-slate-500">startet auf Spell-Lv {unlock.startingSpellLevel}</span>
                  ) : null}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1 text-[11px]">
                  <span className="text-slate-500">Lv 7</span>
                  <ElementChip id={slot.infusionLv7} />
                  <span className="text-slate-500">Lv 14</span>
                  <ElementChip id={slot.infusionLv14} />
                  <span className="text-slate-500" aria-hidden>
                    →
                  </span>
                  <InfusionName infusion={infusion} />
                </div>
                <p className="mt-1 text-xs text-slate-400">{slot.reasonDe}</p>
                {slot.fallbacks.length > 0 ? (
                  <p className="text-[11px] text-slate-500">
                    Fallback: {slot.fallbacks.map((id) => getSpell(id).name).join(' / ')}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ol>
      </div>

      <div>
        <SectionTitle>Level-Up-Priorität</SectionTitle>
        <ol className="flex flex-wrap items-center gap-1 text-xs">
          {stats.map((entry, i) => {
            const color = PRIO_COLORS[i] ?? PRIO_FALLBACK;
            const shifted = entry.shiftedBy.length > 0;
            return (
              <li
                key={entry.stat}
                className="inline-flex items-center gap-1 rounded border px-1.5 py-0.5"
                style={{ borderColor: `${color}66` }}
                title={shifted ? `Durch ${entry.shiftedBy.join(', ')} nach vorne gezogen` : undefined}
              >
                <span className="font-mono font-bold" style={{ color }}>
                  {i + 1}.
                </span>
                <span className="text-slate-200">{STAT_LABELS[entry.stat]}</span>
                {shifted ? <ShieldAlert className="h-3 w-3 text-red-400" aria-label="Covenant-Anpassung" /> : null}
              </li>
            );
          })}
        </ol>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <SectionTitle>Must-Have Augmentations</SectionTitle>
          <ul className="space-y-0.5 text-xs">
            {mustAugs.map((aug) => (
              <li key={aug} className="flex gap-1 text-emerald-300">
                <span aria-hidden>+</span>
                <GameName name={aug} />
              </li>
            ))}
            {healAugs.map((aug) => (
              <li key={aug.id} className="flex items-start gap-1 text-emerald-200" title={aug.descriptionDe}>
                <HeartPulse className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
                <span>
                  <OrigBadge>{aug.name}</OrigBadge> nur Co-Op
                </span>
              </li>
            ))}
          </ul>
          {hiddenAugs > 0 ? (
            <p className="mt-1 text-[11px] text-slate-500">{hiddenAugs} Co-Op-exklusive Augmentation(s) im Solo ausgeblendet.</p>
          ) : null}
        </div>
        <div>
          <SectionTitle>Meiden</SectionTitle>
          <ul className="space-y-0.5 text-xs">
            {build.augmentsAvoid.map((aug) => (
              <li key={aug} className="flex gap-1 text-red-300">
                <span aria-hidden>−</span>
                <GameName name={aug} />
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div>
        <SectionTitle>Scrolls: Pin & Ban</SectionTitle>
        <div className="flex flex-wrap gap-1">
          {pins.map((scroll) => (
            <span key={scroll.id} className="chip border-emerald-700 text-emerald-200" title={scroll.tipDe}>
              <Pin className="h-3 w-3" aria-hidden />
              <GameName name={scroll.name} />
            </span>
          ))}
          {bans.map((scroll) => (
            <span key={scroll.id} className="chip border-red-800 text-red-300" title={scroll.tipDe}>
              <Ban className="h-3 w-3" aria-hidden />
              <GameName name={scroll.name} />
            </span>
          ))}
        </div>
      </div>

      <div
        className={`rounded border p-2 ${coop ? '' : 'opacity-70'}`}
        style={{ borderColor: coop ? `${riskColor}88` : '#2A3447', backgroundColor: coop ? `${riskColor}10` : 'transparent' }}
      >
        <div className="flex items-center gap-2 text-xs font-semibold">
          <ShieldAlert className="h-3.5 w-3.5" style={{ color: riskColor }} aria-hidden />
          <span className="text-slate-200">Friendly-Fire-Risiko</span>
          <RiskMeter level={build.friendlyFireRisk} />
          <span className="font-mono" style={{ color: riskColor }}>
            {build.friendlyFireRisk}/5
          </span>
          {coop ? null : <span className="font-normal text-slate-500">nur im Co-Op relevant</span>}
        </div>
        <p className="mt-1 text-xs text-slate-300">{build.friendlyFireTipDe}</p>
      </div>

      {build.tipsDe.length > 0 ? (
        <div>
          <SectionTitle>
            <Lightbulb className="h-3 w-3" aria-hidden />
            Build-Tipps
          </SectionTitle>
          <ul className="space-y-0.5 text-xs text-slate-300">
            {build.tipsDe.map((tip) => (
              <li key={tip} className="flex gap-1">
                <span className="text-el-lightning" aria-hidden>
                  ›
                </span>
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}