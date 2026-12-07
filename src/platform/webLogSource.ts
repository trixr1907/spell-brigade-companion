import { LineSplitter } from './logSource';
import type { LogSource, LogSourceListener } from './logSource';

/** Minimal benötigter Teil von FileSystemFileHandle; erleichtert Tests. */
export interface FileLike {
  readonly name: string;
  getFile(): Promise<File>;
}

export interface Tail {
  /** Liest die seit dem letzten Aufruf angehängten Bytes. Überlappende Aufrufe werden übersprungen. */
  poll(): Promise<void>;
  stop(): void;
}

/** Das Spiel schreibt gerade; der nächste Durchlauf versucht es erneut. */
function isTransientReadError(e: unknown): boolean {
  return e instanceof DOMException && e.name === 'NotReadableError';
}

/**
 * Liest eine wachsende Datei ab einem Byte-Offset.
 * Ist die Datei kürzer als der Offset, wurde sie neu angelegt (Spielneustart): dann wird von vorn gelesen.
 * UTF-8-Zeichen, die über zwei Lesevorgänge verteilt sind, setzt der TextDecoder im Stream-Modus zusammen.
 */
export function createTail(target: FileLike, listener: LogSourceListener): Tail {
  let stopped = false;
  let inFlight = false;
  let started = false;
  let offset = 0;
  let decoder = new TextDecoder();
  const splitter = new LineSplitter();

  const restart = () => {
    started = true;
    offset = 0;
    decoder = new TextDecoder();
    splitter.reset();
    listener.onReset();
  };

  return {
    async poll() {
      if (stopped || inFlight) return;
      inFlight = true;
      try {
        const file = await target.getFile();
        if (stopped) return;
        if (!started || file.size < offset) restart();
        if (file.size === offset) return;
        const buffer = await file.slice(offset, file.size).arrayBuffer();
        if (stopped) return;
        offset += buffer.byteLength;
        const lines = splitter.push(decoder.decode(buffer, { stream: true }));
        if (lines.length > 0) listener.onLines(lines, { fileName: file.name, fileModified: file.lastModified });
      } catch (e) {
        if (stopped || isTransientReadError(e)) return;
        stopped = true;
        listener.onError(e);
      } finally {
        inFlight = false;
      }
    },
    stop() {
      stopped = true;
    },
  };
}

/** Web-Umsetzung von LogSource: pollt die gewählte Datei im festen Takt. */
export function createFileHandleSource(target: FileLike, pollMs: number): LogSource {
  return {
    name: target.name,
    start(listener) {
      const tail = createTail(target, listener);
      void tail.poll();
      const timer = setInterval(() => {
        void tail.poll();
      }, pollMs);
      return () => {
        tail.stop();
        clearInterval(timer);
      };
    },
  };
}