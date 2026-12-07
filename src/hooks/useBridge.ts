import { useEffect, useRef, useState } from 'react';
import { listen } from '@tauri-apps/api/event';
import type { BridgeEvent, PluginGameState } from '../types/bridge';
import {
  INITIAL_LIVE_STATE,
  applyMessage,
  deriveStatus,
  onConnected,
  onDisconnected,
  parseProtocolMessage,
} from '../lib/liveStore';
import type { ConnectionStatus, LiveState } from '../lib/liveStore';

export interface BridgeState {
  /** Plugin ist ueber WebSocket verbunden */
  connected: boolean;
  /** Letzter vom Plugin gemeldeter Spielstatus (Legacy-Format ohne Protokoll-Umschlag) */
  gameState: PluginGameState | null;
  /** Zeitstempel (ms) des letzten empfangenen Status */
  lastUpdate: number | null;
  /** Zustand aus dem Live-Protokoll v1 (hello, state_snapshot, tick_delta, ...) */
  live: LiveState;
  /** Verbindungsstatus fuer die Anzeige: LIVE / REPLAY / MANUAL / WAITING FOR GAME */
  status: ConnectionStatus;
}

/**
 * React-Hook, der die WebSocket-Bridge-Events vom Rust-Backend empfaengt.
 * Nachrichten im Protokoll v1 (protocol/schema.json) laufen durch den Reducer in
 * `lib/liveStore`. Alle anderen Nachrichten gelten weiterhin als Legacy-`PluginGameState`.
 */
export function useBridge(): BridgeState {
  const [connected, setConnected] = useState(false);
  const [gameState, setGameState] = useState<PluginGameState | null>(null);
  const [lastUpdate, setLastUpdate] = useState<number | null>(null);
  const [live, setLive] = useState<LiveState>(INITIAL_LIVE_STATE);
  const unlistenRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    let cancelled = false;

    listen<BridgeEvent>('bridge-event', (event) => {
      if (cancelled) return;
      const payload = event.payload;

      switch (payload.type) {
        case 'connected':
          setConnected(true);
          setLive(onConnected());
          break;
        case 'disconnected':
          setConnected(false);
          setGameState(null);
          setLastUpdate(null);
          setLive(onDisconnected());
          break;
        case 'state': {
          const now = Date.now();
          const msg = parseProtocolMessage(payload.data);
          if (msg) {
            setLive((prev) => applyMessage(prev, msg, now));
          } else {
            setGameState(payload.data as PluginGameState);
          }
          setLastUpdate(now);
          break;
        }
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

  return { connected, gameState, lastUpdate, live, status: deriveStatus(live, false) };
}