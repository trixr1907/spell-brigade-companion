import type { Augmentation } from '../types';

/**
 * Co-Op-exklusive Heil-Augmentations laut Projektvorgabe.
 * Die Zuordnung zum Zauber ist aus dem Namen abgeleitet und deshalb als unverifiziert markiert.
 */
export const AUGMENTATIONS: readonly Augmentation[] = [
  {
    id: 'healing-beam',
    name: 'Healing Beam',
    descriptionDe: 'Heil-Augmentation für Aether Beam. Nur im Co-Op im Pool; entschärft Friendly Fire des Strahls.',
    coopOnly: true,
    spellId: 'aether-beam',
    source: 'unverifiziert',
  },
  {
    id: 'healing-slam',
    name: 'Healing Slam',
    descriptionDe: 'Heil-Augmentation für Seismic Slam. Nur im Co-Op im Pool; entschärft Friendly Fire des Slams.',
    coopOnly: true,
    spellId: 'seismic-slam',
    source: 'unverifiziert',
  },
];

/** Prüft, ob ein Augmentation-Text aus einem Build eine Co-Op-exklusive Augmentation nennt. */
export function isCoopOnlyAugment(label: string): boolean {
  const normalized = label.toLowerCase();
  return AUGMENTATIONS.some((aug) => aug.coopOnly && normalized.includes(aug.name.toLowerCase()));
}