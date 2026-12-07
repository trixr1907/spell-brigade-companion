import { Channel, invoke, isTauri } from '@tauri-apps/api/core';
import type { LogSource, LogSourceListener } from './logSource';

/** Entspricht `TailEvent` in `src-tauri/src/tail.rs`. */
type TailEvent =
  | { type: 'reset' }
  | { type: 'lines'; lines: string[]; fileName: string; fileModified: number };

/** true, wenn die App im Desktop-Programm läuft und nicht im Browser. */
export function isDesktop(): boolean {
  return isTauri();
}

/** Vom Desktop-Programm ermittelter Pfad zu Player.log, oder null. */
export function playerLogPath(): Promise<string | null> {
  return invoke<string | null>('player_log_path');
}

function stopTail(id: number): void {
  invoke('stop_tail', { id }).catch((e: unknown) => console.warn('stop_tail fehlgeschlagen', e));
}

/** Desktop-Variante von LogSource: Rust liest Player.log mit und schickt vollständige Zeilen. */
export function createDesktopLogSource(): LogSource {
  return {
    name: 'Player.log',
    start(listener: LogSourceListener) {
      let stopped = false;
      let tailId: number | null = null;

      const channel = new Channel<TailEvent>();
      channel.onmessage = (event) => {
        if (stopped) return;
        if (event.type === 'reset') listener.onReset();
        else listener.onLines(event.lines, { fileName: event.fileName, fileModified: event.fileModified });
      };

      invoke<number>('start_tail', { onEvent: channel }).then(
        (id) => {
          if (stopped) stopTail(id);
          else tailId = id;
        },
        (e: unknown) => {
          if (!stopped) listener.onError(e);
        },
      );

      return () => {
        stopped = true;
        if (tailId !== null) stopTail(tailId);
      };
    },
  };
}