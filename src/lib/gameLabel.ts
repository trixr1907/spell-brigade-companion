import { gameNameDe } from '../data/gameNamesDe';

/**
 * Reiner Text aus Originalname und deutschem In-Game-Namen, z. B. für <option>-Elemente,
 * in denen keine verschachtelten Elemente erlaubt sind.
 */
export function gameLabel(name: string): string {
  const de = gameNameDe(name);
  return de ? `${de} · ${name}` : name;
}