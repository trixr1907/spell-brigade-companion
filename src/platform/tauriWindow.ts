import { isTauri } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';

/** Ereignisname aus `src-tauri/src/window.rs` (`TOGGLE_COMPACT_EVENT`). */
const TOGGLE_COMPACT_EVENT = 'toggle-compact';

/**
 * Ruft `handler` auf, wenn im Tray „Kompaktmodus umschalten“ gewählt wird.
 * Im Browser passiert nichts. Die zurückgegebene Funktion meldet den Empfänger wieder ab.
 */
export function onToggleCompact(handler: () => void): () => void {
  if (!isTauri()) return () => undefined;
  let unlisten: (() => void) | null = null;
  let disposed = false;
  void listen(TOGGLE_COMPACT_EVENT, () => handler()).then(
    (fn) => {
      if (disposed) fn();
      else unlisten = fn;
    },
    (e: unknown) => console.warn('toggle-compact konnte nicht abonniert werden', e),
  );
  return () => {
    disposed = true;
    unlisten?.();
  };
}