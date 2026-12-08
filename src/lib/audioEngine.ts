/**
 * Dezente Web-Audio-Töne für die Cockpit-Cues. Keine Audio-Dateien, nur Oszillatoren.
 * Der AudioContext wird erst bei `unlock()` (Benutzerklick) erzeugt, wegen der Autoplay-Regeln.
 */

import type { AudioCue } from './audioCues';

interface Tone {
  freq: number;
  type: OscillatorType;
  /** Start relativ zum Cue in Sekunden. */
  at: number;
  /** Dauer in Sekunden. */
  dur: number;
}

const TONES: Readonly<Record<AudioCue, Tone[]>> = {
  scroll_spawn: [
    { freq: 880, type: 'sine', at: 0, dur: 0.09 },
    { freq: 1320, type: 'sine', at: 0.08, dur: 0.12 },
  ],
  player_down: [
    { freq: 440, type: 'triangle', at: 0, dur: 0.16 },
    { freq: 330, type: 'triangle', at: 0.15, dur: 0.22 },
  ],
  draft_open: [{ freq: 660, type: 'sine', at: 0, dur: 0.14 }],
};

const VOLUME = 0.06;

export interface CuePlayer {
  /** Erzeugt bzw. weckt den AudioContext. Muss aus einem Klick-Handler kommen. */
  unlock(): void;
  play(cue: AudioCue): void;
  dispose(): void;
}

export function createCuePlayer(): CuePlayer {
  let ctx: AudioContext | null = null;

  function ensureContext(): AudioContext | null {
    if (ctx !== null) return ctx;
    if (typeof window === 'undefined' || typeof window.AudioContext !== 'function') return null;
    try {
      ctx = new window.AudioContext();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  return {
    unlock() {
      const c = ensureContext();
      if (c !== null && c.state === 'suspended') {
        c.resume().catch(() => {
          // Ohne Freigabe bleibt der Ton stumm. Kein Fehler für die UI.
        });
      }
    },
    play(cue) {
      const c = ctx;
      if (c === null || c.state !== 'running') return;
      const start = c.currentTime;
      for (const tone of TONES[cue]) {
        const osc = c.createOscillator();
        const gain = c.createGain();
        const t0 = start + tone.at;
        const t1 = t0 + tone.dur;
        osc.type = tone.type;
        osc.frequency.setValueAtTime(tone.freq, t0);
        gain.gain.setValueAtTime(0, t0);
        gain.gain.linearRampToValueAtTime(VOLUME, t0 + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, t1);
        osc.connect(gain);
        gain.connect(c.destination);
        osc.onended = () => {
          osc.disconnect();
          gain.disconnect();
        };
        osc.start(t0);
        osc.stop(t1 + 0.02);
      }
    },
    dispose() {
      const c = ctx;
      ctx = null;
      if (c !== null) {
        c.close().catch(() => {
          // Bereits geschlossen.
        });
      }
    },
  };
}