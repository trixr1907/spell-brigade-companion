import type { CSSProperties } from 'react';
import { ELEMENTS } from '../data/infusions';
import type { AdvancedInfusionId, ElementId } from '../types';

/**
 * Zentrale Design-Tokens pro Element.
 * - primary: Akzentfarbe für Text, Icons und Füllungen
 * - glow:    halbtransparente Farbe für Schatten und Spotlight
 * - border:  halbtransparente Farbe für Rahmen im Hover- und Aktiv-Zustand
 * - soft:    sehr schwache Tönung für Chip- und Kartenhintergründe
 */
export interface ElementTokens {
  primary: string;
  glow: string;
  border: string;
  soft: string;
}

/** Wandelt #RGB oder #RRGGBB in rgba() um. Unbekannte Formate bleiben unverändert. */
export function withAlpha(color: string, alpha: number): string {
  const hex = color.trim().replace('#', '');
  const full = hex.length === 3 ? hex.split('').map((c) => c + c).join('') : hex;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return color;
  const n = parseInt(full, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/** Mischt zwei Hex-Farben zu gleichen Teilen. */
export function mixHex(a: string, b: string): string {
  const parse = (value: string): number[] | null => {
    const hex = value.trim().replace('#', '');
    const full = hex.length === 3 ? hex.split('').map((c) => c + c).join('') : hex;
    if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
    const n = parseInt(full, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const ca = parse(a);
  const cb = parse(b);
  if (!ca || !cb) return a;
  const channel = (i: number): string => Math.round(((ca[i] ?? 0) + (cb[i] ?? 0)) / 2).toString(16).padStart(2, '0');
  return `#${channel(0)}${channel(1)}${channel(2)}`;
}

export function makeTokens(primary: string): ElementTokens {
  return {
    primary,
    glow: withAlpha(primary, 0.45),
    border: withAlpha(primary, 0.4),
    soft: withAlpha(primary, 0.14),
  };
}

export const NEUTRAL_TOKENS: ElementTokens = makeTokens('#64748B');

export const ELEMENT_TOKENS: Record<ElementId, ElementTokens> = {
  fire: makeTokens(ELEMENTS.fire.color),
  lightning: makeTokens(ELEMENTS.lightning.color),
  acid: makeTokens(ELEMENTS.acid.color),
  ice: makeTokens(ELEMENTS.ice.color),
  dark: makeTokens(ELEMENTS.dark.color),
};

/**
 * Hand-abgestimmte Design-Tokens für alle 15 benannten Infusions.
 * Jede Farbe ist visuell auf den Fantasienamen der Kombination
 * abgestimmt, statt die Elementfarben mechanisch zu mischen.
 */
export const INFUSION_TOKENS: Record<AdvancedInfusionId, ElementTokens> = {
  wildfire:   makeTokens('#FF4D00'),
  plasma:     makeTokens('#FFB800'),
  brimstone:  makeTokens('#D4940A'),
  frostbite:  makeTokens('#E8577E'),
  hellfire:   makeTokens('#D32F6B'),
  thunder:    makeTokens('#FFD700'),
  flux:       makeTokens('#B8D800'),
  glint:      makeTokens('#7CEFFF'),
  shadowbolt: makeTokens('#9B59FF'),
  corrosion:  makeTokens('#69A818'),
  miasma:     makeTokens('#5BBFA0'),
  blight:     makeTokens('#8B6BBF'),
  frost:      makeTokens('#2EAEE0'),
  wither:     makeTokens('#6B7FCC'),
  void:       makeTokens('#5B21B6'),
};

/** Tokens für eine benannte Infusion; Fallback auf Neutral. */
export function tokenForInfusion(id: AdvancedInfusionId): ElementTokens {
  return INFUSION_TOKENS[id] ?? NEUTRAL_TOKENS;
}

/** Tokens einer Element-Kombination: Mischfarbe der beiden Elemente. */
export function pairTokens(a: ElementId, b: ElementId): ElementTokens {
  return makeTokens(mixHex(ELEMENT_TOKENS[a].primary, ELEMENT_TOKENS[b].primary));
}

/** Setzt die CSS-Variablen, die `.accent-card`, `.chip-accent` und `.icon-aura` auswerten. */
export function accentStyle(tokens: ElementTokens): CSSProperties {
  return {
    '--accent': tokens.primary,
    '--accent-glow': tokens.glow,
    '--accent-border': tokens.border,
    '--accent-soft': tokens.soft,
  } as CSSProperties;
}