/**
 * Plattformneutrale Quelle für Player.log.
 * Die Web-Variante pollt eine per Datei-Dialog gewählte Datei, die Desktop-Variante (Phase 3)
 * wird dieselbe Schnittstelle mit Dateiüberwachung in Rust umsetzen.
 */

export interface LogFileInfo {
  fileName: string;
  fileModified: number;
}

export interface LogSourceListener {
  /** Das Log beginnt (neu): erster Lesevorgang oder Spielneustart. Danach folgen Zeilen ab Dateianfang. */
  onReset: () => void;
  /** Vollständige neue Zeilen, ohne Zeilenende. Unvollständige Zeilen werden zurückgehalten. */
  onLines: (lines: readonly string[], info: LogFileInfo) => void;
  /** Dauerhafter Fehler. Die Quelle hat sich danach selbst beendet. */
  onError: (error: unknown) => void;
}

export interface LogSource {
  readonly name: string;
  /** Startet das Lesen und gibt eine Funktion zum Beenden zurück. */
  start(listener: LogSourceListener): () => void;
}

/** Zerlegt Text-Stücke in Zeilen (LF oder CRLF) und hält die unvollständige letzte Zeile zurück. */
export class LineSplitter {
  private rest = '';

  push(chunk: string): string[] {
    const parts = (this.rest + chunk).split(/\r?\n/);
    this.rest = parts.pop() ?? '';
    return parts;
  }

  /** Gibt die zurückgehaltene Zeile aus, z. B. am Dateiende. */
  end(): string[] {
    const rest = this.rest;
    this.rest = '';
    return rest === '' ? [] : [rest];
  }

  reset(): void {
    this.rest = '';
  }
}