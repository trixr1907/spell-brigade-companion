import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { motion } from 'motion/react';
import { getSpell } from '../data/spells';
import { WIZARDS, getWizard } from '../data/wizards';
import { gameLabel } from '../lib/gameLabel';
import { normalize } from '../lib/search';
import { AssetImage, assetUrl } from './AssetImage';
import { Crest } from './Crest';
import type { SpellId, Wizard, WizardId } from '../types';

function initials(name: string): string {
  return name
    .split(' ')
    .map((part) => part.charAt(0))
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function spellLabel(id: SpellId | null): string {
  return id ? getSpell(id).name : '–';
}

/** Zauberer-Porträt aus public/assets/wizards/<id>.webp; ohne Bild erscheint ein Wappen in der Zauberer-Farbe. */
export function WizardAvatar({ wizard, size = 'md' }: { wizard: Wizard; size?: 'sm' | 'md' }) {
  const px = size === 'sm' ? 24 : 28;
  const dims = size === 'sm' ? 'h-6 w-6' : 'h-7 w-7';
  return (
    <AssetImage
      src={assetUrl('wizards', wizard.id)}
      className={`shrink-0 rounded ring-1 ring-white/10 ${dims}`}
      fallback={<Crest color={wizard.color} initials={initials(wizard.name)} size={px} shape="shield" />}
    />
  );
}

interface Props {
  value: WizardId;
  onChange: (id: WizardId) => void;
}

export function WizardPicker({ value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const current = getWizard(value);

  useEffect(() => {
    if (!open) return undefined;
    inputRef.current?.focus();
    const onPointerDown = (event: MouseEvent) => {
      if (rootRef.current && event.target instanceof Node && !rootRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const filtered = useMemo(() => {
    const q = normalize(query.trim());
    if (!q) return WIZARDS;
    return WIZARDS.filter((wizard) => {
      const haystack = `${gameLabel(wizard.name)} ${wizard.roleDe} ${gameLabel(spellLabel(wizard.standardSpell))} ${gameLabel(spellLabel(wizard.ascensionSpell))}`;
      return normalize(haystack).includes(q);
    });
  }, [query]);

  const choose = (id: WizardId) => {
    onChange(id);
    setOpen(false);
    setQuery('');
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex max-w-[13rem] items-center gap-2 rounded border border-slate-line bg-slate-hud py-1 pl-1 pr-2 transition-colors hover:border-slate-soft"
        title="Zauberer wählen"
      >
        <WizardAvatar wizard={current} />
        <span className="truncate text-sm font-semibold text-white">{current.name}</span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Zauberer wählen"
          className="absolute left-0 top-full z-40 mt-1 w-[min(92vw,36rem)] rounded-md border border-slate-line bg-slate-hud p-2 shadow-2xl shadow-black/60"
        >
          <label className="mb-2 flex items-center gap-2 rounded border border-slate-line bg-obsidian px-2">
            <Search className="h-3.5 w-3.5 text-slate-500" aria-hidden />
            <span className="sr-only">Zauberer suchen</span>
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                const first = filtered[0];
                if (e.key === 'Enter' && first) choose(first.id);
              }}
              placeholder="Name oder Startzauber …"
              className="w-full bg-transparent py-1.5 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none"
            />
          </label>
          <motion.ul layout className="grid max-h-[60vh] grid-cols-2 gap-1 overflow-y-auto sm:grid-cols-4">
            {filtered.map((wizard, index) => {
              const active = wizard.id === value;
              return (
                <motion.li
                  key={wizard.id}
                  layout
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(index * 0.015, 0.2) }}
                >
                  <button
                    type="button"
                    onClick={() => choose(wizard.id)}
                    aria-current={active ? 'true' : undefined}
                    className={`flex w-full items-center gap-2 rounded border p-1.5 text-left transition-colors ${
                      active ? 'border-slate-soft bg-slate-soft/60' : 'border-transparent hover:border-slate-line hover:bg-obsidian'
                    }`}
                  >
                    <WizardAvatar wizard={wizard} size="sm" />
                    <span className="min-w-0">
                      <span className="block truncate font-display text-xs font-semibold text-slate-100">{wizard.name}</span>
                      <span className="block truncate text-[10px] text-slate-500">
                        {spellLabel(wizard.standardSpell)} / {spellLabel(wizard.ascensionSpell)}
                      </span>
                    </span>
                  </button>
                </motion.li>
              );
            })}
          </motion.ul>
          {filtered.length === 0 ? <p className="px-1 py-2 text-xs text-slate-500">Kein Zauberer gefunden.</p> : null}
        </div>
      ) : null}
    </div>
  );
}