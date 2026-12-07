import { useCallback, useEffect, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { Sparkles } from 'lucide-react';
import { ELEMENT_ORDER } from '../data/infusions';
import { ELEMENT_TOKENS } from '../lib/elementTokens';

const STORAGE_KEY = 'spellsight.ambient';

function readEnabled(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== 'off';
  } catch {
    return true;
  }
}

function applyAmbient(enabled: boolean): void {
  document.documentElement.dataset.ambient = enabled ? 'on' : 'off';
}

/**
 * Feines Noise-Overlay über der ganzen App. Setzt beim Start das Attribut `data-ambient`,
 * das index.css auswertet (Noise und Sporen verschwinden bei `off`).
 */
export function AmbientLayer() {
  useEffect(() => {
    applyAmbient(readEnabled());
  }, []);
  return <div className="ambient-noise" aria-hidden />;
}

interface Spore {
  key: number;
  style: CSSProperties;
}

/** Deterministische Pseudo-Zufallszahl, damit die Sporen bei jedem Render gleich verteilt sind. */
function seeded(index: number, salt: number): number {
  const x = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/** Wenige, langsam aufsteigende Sporen in Element-Farben. Wird im Hero eingebettet. */
export function SporeField({ count = 12 }: { count?: number }) {
  const spores = useMemo<Spore[]>(() => {
    const colors = ELEMENT_ORDER.map((id) => ELEMENT_TOKENS[id].primary);
    return Array.from({ length: count }, (_, i) => ({
      key: i,
      style: {
        '--x': `${Math.round(seeded(i, 1) * 100)}%`,
        '--size': `${2 + Math.round(seeded(i, 2) * 3)}px`,
        '--c': colors[i % colors.length],
        '--d': `${14 + Math.round(seeded(i, 3) * 12)}s`,
        '--delay': `${-Math.round(seeded(i, 4) * 20)}s`,
        '--dx': `${Math.round((seeded(i, 5) - 0.5) * 80)}px`,
      } as CSSProperties,
    }));
  }, [count]);

  return (
    <div className="spore-field" aria-hidden>
      {spores.map((spore) => (
        <span key={spore.key} className="spore" style={spore.style} />
      ))}
    </div>
  );
}

/** Schalter für Noise und Sporen. Der Zustand liegt in localStorage und im Attribut `data-ambient`. */
export function AmbientToggle({ className = '' }: { className?: string }) {
  const [enabled, setEnabled] = useState(readEnabled);

  useEffect(() => {
    applyAmbient(enabled);
  }, [enabled]);

  const toggle = useCallback(() => {
    setEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STORAGE_KEY, next ? 'on' : 'off');
      } catch {
        // localStorage nicht verfügbar: der Schalter wirkt dann nur für diese Sitzung.
      }
      return next;
    });
  }, []);

  return (
    <button
      type="button"
      className={className}
      aria-pressed={enabled}
      onClick={toggle}
      title="Ambient-Effekte (Noise und Sporen) ein- oder ausschalten"
    >
      <Sparkles className="h-3.5 w-3.5" aria-hidden />
      Ambient
    </button>
  );
}