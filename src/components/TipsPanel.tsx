import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { Variants } from 'motion/react';
import { Lightbulb, ShieldAlert } from 'lucide-react';
import { getCovenant } from '../data/scrollsAndCovenants';
import { TIP_CATEGORY_LABELS } from '../lib/labels';
import { filterTips } from '../lib/runLogic';
import { GameName, Panel, SourceBadge } from './ui';
import type { RunState, TipCategory } from '../types';

type CategoryFilter = TipCategory | 'all';

const PRIORITY_COLORS: Record<1 | 2 | 3, string> = {
  1: '#EF4444',
  2: '#EAB308',
  3: '#64748B',
};

const STAGGER: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.04 } } };
const FADE_UP: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.22, ease: 'easeOut' } },
};

export function TipsPanel({ run }: { run: RunState }) {
  const [category, setCategory] = useState<CategoryFilter>('all');
  const tips = useMemo(() => filterTips(run), [run]);
  const categories = useMemo(() => {
    const present = new Set(tips.map((t) => t.category));
    return (Object.keys(TIP_CATEGORY_LABELS) as TipCategory[]).filter((c) => present.has(c));
  }, [tips]);
  const visible = category === 'all' ? tips : tips.filter((t) => t.category === category);
  const covenants = run.covenants.map((id) => getCovenant(id));

  return (
    <Panel title={`Run-Tipps (${visible.length})`} icon={Lightbulb}>
      {covenants.length > 0 ? (
        <div className="mb-3 space-y-1.5 rounded border border-red-500/60 bg-red-500/10 p-2">
          {covenants.map((covenant) => (
            <div key={covenant.id}>
              <p className="flex items-center gap-1 text-xs font-bold text-red-200">
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden />
                <GameName name={covenant.name} />
                {covenant.effectDe ? <span className="font-normal text-red-300/80">· {covenant.effectDe}</span> : null}
              </p>
              <ul className="mt-0.5 space-y-0.5 text-xs text-red-100">
                {covenant.emergencyTipsDe.map((tip) => (
                  <li key={tip}>› {tip}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : null}

      <div className="mb-2 flex flex-wrap gap-1" role="group" aria-label="Kategorie filtern">
        {(['all', ...categories] as const).map((c) => {
          const active = c === category;
          return (
            <button
              key={c}
              type="button"
              aria-pressed={active}
              onClick={() => setCategory(c)}
              className={`chip ${active ? 'border-el-ice/70 bg-el-ice/10 text-white' : 'border-slate-line text-slate-400 hover:text-slate-200'}`}
            >
              {c === 'all' ? 'Alle' : TIP_CATEGORY_LABELS[c]}
            </button>
          );
        })}
      </div>

      {visible.length === 0 ? (
        <p className="text-xs text-slate-500">Keine passenden Tipps für diesen Run.</p>
      ) : (
        <AnimatePresence mode="popLayout">
          <motion.ul key={category} className="grid gap-1.5" variants={STAGGER} initial="hidden" animate="show">
            {visible.map((tip) => (
              <motion.li
                key={tip.id}
                variants={FADE_UP}
                className="rounded border border-l-4 border-slate-line bg-obsidian/60 px-2 py-1.5"
                style={{ borderLeftColor: PRIORITY_COLORS[tip.priority] }}
              >
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  {TIP_CATEGORY_LABELS[tip.category]}
                </span>
                <span className="font-display text-xs font-semibold text-slate-100">{tip.titleDe}</span>
                <SourceBadge source={tip.source} />
              </div>
              <p className="mt-0.5 text-xs text-slate-300">{tip.textDe}</p>
              </motion.li>
            ))}
          </motion.ul>
        </AnimatePresence>
      )}
    </Panel>
  );
}