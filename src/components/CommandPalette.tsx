import { useEffect, useMemo, useRef, useState } from 'react';
import { CornerDownLeft, Search, X } from 'lucide-react';
import { SEARCH_KIND_LABELS } from '../lib/labels';
import { searchEntries } from '../lib/search';
import { GameName, VerdictBadge } from './ui';
import type { SearchEntry } from '../types';

const EXAMPLES: readonly string[] = ['Brimstone', "Mul'gath", 'Passive Income', 'Seismic Slam', 'Aldric'];

interface Props {
  onClose: () => void;
  onPick: (entry: SearchEntry) => void;
}

/** Wird nur gemountet, solange sie offen ist; dadurch startet jede Suche leer. */
export function CommandPalette({ onClose, onPick }: Props) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const results = useMemo(() => searchEntries(query), [query]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((i) => (results.length === 0 ? 0 : (i + 1) % results.length));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((i) => (results.length === 0 ? 0 : (i - 1 + results.length) % results.length));
    } else if (event.key === 'Enter') {
      const entry = results[active];
      if (entry) onPick(entry);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-3 pt-[10vh]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div role="dialog" aria-modal="true" aria-label="Schnellsuche" className="w-full max-w-xl rounded-md border border-slate-line bg-slate-hud shadow-2xl shadow-black/70">
        <div className="flex items-center gap-2 border-b border-slate-line px-3">
          <Search className="h-4 w-4 text-slate-500" aria-hidden />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            placeholder="Zauber, Infusion, Boss, Scroll, Zauberer …"
            aria-label="Suchbegriff"
            className="w-full bg-transparent py-3 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none"
          />
          <button type="button" onClick={onClose} aria-label="Suche schließen" className="text-slate-500 hover:text-slate-200">
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        {query.trim() === '' ? (
          <div className="flex flex-wrap gap-1 p-3">
            <span className="mr-1 text-xs text-slate-500">Beispiele:</span>
            {EXAMPLES.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => {
                  setQuery(example);
                  setActive(0);
                  inputRef.current?.focus();
                }}
                className="chip border-slate-line text-slate-300 hover:border-slate-soft"
              >
                {example}
              </button>
            ))}
          </div>
        ) : results.length === 0 ? (
          <p className="p-3 text-xs text-slate-500">Kein Treffer für „{query}“.</p>
        ) : (
          <ul ref={listRef} role="listbox" aria-label="Suchergebnisse" className="max-h-[60vh] overflow-y-auto p-1">
            {results.map((entry, i) => {
              const selected = i === active;
              return (
                <li key={entry.key} data-index={i} role="option" aria-selected={selected}>
                  <button
                    type="button"
                    onMouseEnter={() => setActive(i)}
                    onClick={() => onPick(entry)}
                    className={`w-full rounded px-2 py-1.5 text-left ${selected ? 'bg-slate-soft/70' : 'hover:bg-obsidian'}`}
                  >
                    <span className="flex items-center gap-1.5">
                      <span className="w-16 shrink-0 text-[10px] uppercase tracking-wide text-slate-500">
                        {SEARCH_KIND_LABELS[entry.kind]}
                      </span>
                      <GameName name={entry.title} className="text-sm font-semibold text-white" />
                      {entry.kind === 'command' ? null : <VerdictBadge verdict={entry.verdict} />}
                      {selected ? <CornerDownLeft className="ml-auto h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden /> : null}
                    </span>
                    <span className="mt-0.5 block truncate text-[11px] text-slate-400">{entry.subtitleDe}</span>
                    <span className="block text-xs text-slate-200">{entry.tipDe}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <p className="border-t border-slate-line px-3 py-1.5 text-[10px] text-slate-500">
          ↑↓ wählen · Enter übernehmen (Zauberer, Build, Realm und Covenant werden direkt gesetzt) · Esc schließen
        </p>
      </div>
    </div>
  );
}