import { useCallback, useEffect, useRef, useState } from 'react';
import type { LiveState } from '../lib/liveStore';
import { INITIAL_CUE_TRACKER, detectCues } from '../lib/audioCues';
import type { CueTracker } from '../lib/audioCues';
import { createCuePlayer } from '../lib/audioEngine';
import type { CuePlayer } from '../lib/audioEngine';

const STORAGE_KEY = 'spellsight.audioCues';

function readEnabled(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'on';
  } catch {
    return false;
  }
}

/**
 * Spielt dezente Audio-Cues bei Zustandswechseln im LiveState. Standard: aus.
 * Die Erkennung läuft immer mit, damit beim Einschalten keine alten Ereignisse nachklingen.
 */
export function useAudioCues(live: LiveState): { enabled: boolean; toggle: () => void } {
  const [enabled, setEnabled] = useState(readEnabled);
  const prevRef = useRef<LiveState>(live);
  const trackerRef = useRef<CueTracker>(INITIAL_CUE_TRACKER);
  const playerRef = useRef<CuePlayer | null>(null);

  useEffect(() => {
    const player = createCuePlayer();
    playerRef.current = player;
    return () => {
      player.dispose();
      playerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const prev = prevRef.current;
    prevRef.current = live;
    if (prev === live) return;
    const result = detectCues(prev, live, trackerRef.current, Date.now());
    trackerRef.current = result.tracker;
    if (!enabled) return;
    const player = playerRef.current;
    if (player === null) return;
    for (const cue of result.cues) player.play(cue);
  }, [live, enabled]);

  const toggle = useCallback(() => {
    setEnabled((prev) => {
      const next = !prev;
      if (next) playerRef.current?.unlock();
      try {
        window.localStorage.setItem(STORAGE_KEY, next ? 'on' : 'off');
      } catch {
        // localStorage nicht verfügbar: der Schalter wirkt dann nur für diese Sitzung.
      }
      return next;
    });
  }, []);

  return { enabled, toggle };
}