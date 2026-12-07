import { useId } from 'react';
import type { LucideIcon } from 'lucide-react';
import { withAlpha } from '../lib/elementTokens';

export type CrestShape = 'shield' | 'diamond' | 'round';

const SHAPES: Record<CrestShape, string> = {
  shield: 'M32 4 L56 12 V32 C56 46 46 56 32 61 C18 56 8 46 8 32 V12 Z',
  diamond: 'M32 3 L60 32 L32 61 L4 32 Z',
  round: 'M32 4 A28 28 0 1 1 31.99 4 Z',
};

const HIGHLIGHTS: Record<CrestShape, string> = {
  shield: 'M14 16 L32 10 L50 16',
  diamond: 'M16 22 L32 8 L48 22',
  round: 'M14 20 A24 24 0 0 1 50 20',
};

interface CrestProps {
  /** Hex-Farbe des Wappens */
  color: string;
  /** Initialen, falls kein Icon übergeben wird */
  initials?: string;
  icon?: LucideIcon;
  size?: number;
  shape?: CrestShape;
  className?: string;
  /** Wenn gesetzt, ist das Wappen für Screenreader sichtbar. Sonst ist es dekorativ. */
  title?: string;
}

/** Gestaltetes SVG-Wappen mit Glow. Dient als Fallback, wenn ein Bild fehlt oder nicht lädt. */
export function Crest({ color, initials, icon: Icon, size = 28, shape = 'shield', className = '', title }: CrestProps) {
  const gradientId = `crest-fill-${useId().replace(/:/g, '')}`;
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ width: size, height: size, filter: `drop-shadow(0 0 ${Math.max(4, size / 4)}px ${withAlpha(color, 0.45)})` }}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <svg viewBox="0 0 64 64" width={size} height={size} className="absolute inset-0" aria-hidden focusable="false">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={color} stopOpacity="0.38" />
            <stop offset="1" stopColor={color} stopOpacity="0.08" />
          </linearGradient>
        </defs>
        <path d={SHAPES[shape]} fill={`url(#${gradientId})`} stroke={color} strokeOpacity="0.75" strokeWidth="2" strokeLinejoin="round" />
        <path d={HIGHLIGHTS[shape]} fill="none" stroke="#ffffff" strokeOpacity="0.16" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      {Icon ? (
        <Icon className="relative" style={{ color, width: size * 0.46, height: size * 0.46 }} aria-hidden />
      ) : initials ? (
        <span className="relative font-display font-bold leading-none" style={{ color, fontSize: size * 0.36 }}>
          {initials}
        </span>
      ) : null}
    </span>
  );
}