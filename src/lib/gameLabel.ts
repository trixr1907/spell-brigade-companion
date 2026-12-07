import { gameNameDe } from '../data/gameNamesDe';
import type { NameStyle } from '../types';

/**
 * Reiner Text aus Originalname und deutschem In-Game-Namen, z. B. für <option>-Elemente,
 * in denen keine verschachtelten Elemente erlaubt sind.
 */
export function gameLabel(name: string, style: NameStyle = 'de'): string {
  if (style === 'en') return name;
  const de = gameNameDe(name);
  return de ? `${de} · ${name}` : name;
}