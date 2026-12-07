import { Fragment, useMemo, useState } from 'react';
import { LayoutGrid, ShieldAlert, Skull } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { ELEMENTS, ELEMENT_ORDER, combineElements } from '../data/infusions';
import { BOSSES } from '../data/objectivesAndBosses';
import { ARCHETYPE_LABELS, TIER_RANK } from '../lib/labels';
import { ELEMENT_ICONS, ElementChip, GameName, InfusionName, InfusionTagBadge, Panel, SectionTitle, SourceBadge, TierBadge } from './ui';
import { ELEMENT_TOKENS, accentStyle, pairTokens, tokenForInfusion } from '../lib/elementTokens';
import { spotlightMove } from '../lib/spotlight';
import type { AdvancedInfusion, ElementId, GameMode } from '../types';

function rankScore(infusion: AdvancedInfusion, mode: GameMode): number {
  const ffPenalty = mode === 'coop' && infusion.tags.includes('friendly-fire') ? 1 : 0;
  const coopBonus = mode === 'coop' && infusion.tags.includes('coop-strong') ? -1 : 0;
  return TIER_RANK[infusion.tier] * 3 + ffPenalty + coopBonus;
}

export function InfusionMatrix({ mode }: { mode: GameMode }) {
  const [pair, setPair] = useState<readonly [ElementId, ElementId]>(['fire', 'lightning']);
  const [base, setBase] = useState<ElementId | null>(null);
  const selected = combineElements(pair[0], pair[1]);
  const coop = mode === 'coop';

  const suggestions = useMemo(() => {
    if (!base) return [];
    return ELEMENT_ORDER.map((second) => ({ second, infusion: combineElements(base, second) })).sort(
      (a, b) => rankScore(a.infusion, mode) - rankScore(b.infusion, mode),
    );
  }, [base, mode]);

  const bossFits = BOSSES.filter((boss) => boss.bestInfusions.includes(selected.id));

  return (
    <Panel title="Infusions-Matrix 5×5" icon={LayoutGrid}>
      <p className="mb-2 text-[11px] text-slate-500">Zeile antippen = „Ich habe dieses Element“. Feld antippen = Details.</p>

      <div className="grid grid-cols-[2rem_repeat(5,minmax(0,1fr))] gap-1">
        <span aria-hidden />
        {ELEMENT_ORDER.map((col) => {
          const Icon = ELEMENT_ICONS[col];
          return (
            <span key={col} className="flex justify-center py-0.5" title={ELEMENTS[col].name}>
              <Icon className="h-4 w-4" style={{ color: ELEMENTS[col].color }} aria-hidden />
              <span className="sr-only">{ELEMENTS[col].name}</span>
            </span>
          );
        })}

        {ELEMENT_ORDER.map((row) => {
          const RowIcon = ELEMENT_ICONS[row];
          const rowActive = base === row;
          return (
            <Fragment key={row}>
              <button
                type="button"
                aria-pressed={rowActive}
                onClick={() => setBase((b) => (b === row ? null : row))}
                title={`Ich habe ${ELEMENTS[row].name}: Was passt als 2. Infusion?`}
                className="chip-accent flex items-center justify-center rounded border transition active:scale-95"
                style={accentStyle(ELEMENT_TOKENS[row])}
              >
                <RowIcon className="h-4 w-4" style={{ color: ELEMENTS[row].color }} aria-hidden />
                <span className="sr-only">{ELEMENTS[row].name} als Basis wählen</span>
              </button>
              {ELEMENT_ORDER.map((col) => {
                const infusion = combineElements(row, col);
                const active = infusion.id === selected.id;
                const dimmed = base !== null && base !== row && base !== col;
                const ffWarn = coop && infusion.tags.includes('friendly-fire');
                return (
                  <button
                    key={col}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPair([row, col])}
                    title={`${ELEMENTS[row].name} + ${ELEMENTS[col].name} = ${infusion.name}`}
                    data-active={active}
                    onPointerMove={spotlightMove}
                    className={`accent-card relative flex min-w-0 items-center justify-between gap-0.5 rounded px-1 py-1 text-left ${
                      dimmed ? 'opacity-30' : ''
                    }`}
                    style={{
                      ...accentStyle(tokenForInfusion(infusion.id) ?? pairTokens(row, col)),
                      background: `linear-gradient(135deg, ${ELEMENTS[row].color}2E 50%, ${ELEMENTS[col].color}2E 50%)`,
                    }}
                  >
                    <span className="truncate text-[11px] font-semibold text-slate-100">{infusion.name}</span>
                    <TierBadge tier={infusion.tier} />
                    {ffWarn ? (
                      <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-red-500" title="Friendly-Fire-Gefahr im Co-Op" />
                    ) : null}
                  </button>
                );
              })}
            </Fragment>
          );
        })}
      </div>

      <AnimatePresence initial={false}>
        {base ? (
          <motion.div
            key="suggestions"
            className="mt-3"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
          >
          <SectionTitle>2. Infusion zu {ELEMENTS[base].name}: beste Wahl zuerst</SectionTitle>
          <ol className="flex flex-wrap gap-1">
            {suggestions.map(({ second, infusion }, i) => (
              <motion.li
                key={`${base}-${second}`}
                layout
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.18, delay: Math.min(i * 0.03, 0.15) }}
              >
                <button
                  type="button"
                  onClick={() => setPair([base, second])}
                  className="chip chip-accent text-slate-200"
                  style={accentStyle(pairTokens(base, second))}
                >
                  <span className="font-mono text-[10px] tabular-nums text-slate-500">{i + 1}.</span>
                  <ElementChip id={second} compact />
                  <GameName name={infusion.name} />
                  <TierBadge tier={infusion.tier} />
                </button>
              </motion.li>
            ))}
          </ol>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <div
        className="surface-2 mt-3 rounded border border-white/10 p-2"
        style={{ borderColor: pairTokens(selected.elements[0], selected.elements[1]).border }}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <InfusionName infusion={selected} />
          <TierBadge tier={selected.tier} />
          <ElementChip id={selected.elements[0]} />
          <span className="text-slate-500">+</span>
          <ElementChip id={selected.elements[1]} />
          <SourceBadge source={selected.source} />
        </div>
        <p className="mt-1 text-xs text-slate-200">{selected.effectDe}</p>
        {selected.tags.length > 0 ? (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {selected.tags.map((tag) => (
              <InfusionTagBadge key={tag} tag={tag} />
            ))}
          </div>
        ) : null}
        <p className="mt-1.5 text-[11px] text-slate-400">
          <span className="text-slate-500">Ideal für: </span>
          {selected.archetypes.map((a) => ARCHETYPE_LABELS[a]).join(' · ')}
        </p>
        {selected.warningsDe.map((warning) => (
          <p key={warning} className="mt-1 flex items-start gap-1 text-[11px] text-amber-300">
            <ShieldAlert className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
            {warning}
          </p>
        ))}
        {coop && selected.tags.includes('friendly-fire') ? (
          <p className="mt-1 flex items-start gap-1 text-[11px] text-red-300">
            <ShieldAlert className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
            Co-Op aktiv: Diese Infusion erhöht das Friendly-Fire-Risiko für dein Team.
          </p>
        ) : null}
        <p className="mt-1 text-xs text-slate-300">{selected.tipDe}</p>
        {bossFits.length > 0 ? (
          <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-400">
            <Skull className="h-3 w-3" aria-hidden />
            Stark gegen: {bossFits.map((b) => b.name).join(', ')}
          </p>
        ) : null}
      </div>
    </Panel>
  );
}