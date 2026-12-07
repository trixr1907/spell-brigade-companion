import { useEffect, useRef, useState } from 'react';
import { listen } from '@tauri-apps/api/event';
import type { BridgeEvent, PluginGameState } from '../types/bridge';

export interface BridgeState {
  /** Plugin ist ueber WebSocket verbunden */
  connected: boolean;
  /** Letzter vom Plugin gemeldeter Spielstatus */
  gameState: PluginGameState | null;
  /** Zeitstempel (ms) des letzten empfangenen Status */
  lastUpdate: number | null;
}

/**
 * React-Hook, der die WebSocket-Bridge-Events vom Rust-Backend empfaengt.
 * Liefert den aktuellen Verbindungsstatus und den letzten Spielstatus.
 */
export function useBridge(): BridgeState {
  const [connected, setConnected] = useState(false);
  const [gameState, setGameState] = useState<PluginGameState | null>(null);
  const [lastUpdate, setLastUpdate] = useState<number | null>(null);
  const unlistenRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    let cancelled = false;

    listen<BridgeEvent>('bridge-event', (event) => {
      if (cancelled) return;
      const payload = event.payload;

      switch (payload.type) {
        case 'connected':
          setConnected(true);
          break;
        case 'disconnected':
          setConnected(false);
          setGameState(null);
          setLastUpdate(null);
          break;
        case 'state':
          setGameState(payload.data as PluginGameState);
          setLastUpdate(Date.now());
          break;
      }
    }).then((unlisten) => {
      if (cancelled) {
        unlisten();
      } else {
        unlistenRef.current = unlisten;
      }
    });

    return () => {
      cancelled = true;
      unlistenRef.current?.();
    };
  }, []);

  return { connected, gameState, lastUpdate };
}