import type { PointerEvent } from 'react';

/**
 * Setzt --mx / --my relativ zum Element. `.accent-card` wertet beide Variablen
 * für das Cursor-Spotlight auf Hintergrund und 1px-Rand aus.
 * Direkter Style-Zugriff statt State: kein Re-Render pro Pointer-Event.
 */
export function spotlightMove(event: PointerEvent<HTMLElement>): void {
  if (event.pointerType === 'touch') return;
  const el = event.currentTarget;
  const rect = el.getBoundingClientRect();
  el.style.setProperty('--mx', `${event.clientX - rect.left}px`);
  el.style.setProperty('--my', `${event.clientY - rect.top}px`);
}