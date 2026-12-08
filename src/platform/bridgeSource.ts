import { isTauri } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import type { BridgeEvent, PluginGameState } from '../types/bridge';
import { nextBackoffMs } from '../lib/backoff';

/** Adresse des Cockpit-Servers (Option B). Im Browser-Betrieb läuft dort der Mock-Server. */
export const BROWSER_BRIDGE_URL = 'ws://127.0.0.1:19420/ws';

export type BridgeHandler = (event: BridgeEvent) => void;

/**
 * Liefert Bridge-Ereignisse an `handler`.
 * - In Tauri: Event `bridge-event` aus bridge.rs.
 * - Im Browser (reiner Vite-Betrieb): WebSocket-Client auf Port 19420 mit Backoff-Reconnect.
 *   Dort muss `node tools/mock-server/server.mjs` laufen, denn bridge.rs existiert nur in Tauri.
 * Gibt eine Funktion zurück, die das Abonnement beendet.
 */
export async function subscribeBridgeEvents(handler: BridgeHandler): Promise<() => void> {
  if (isTauri()) {
    return listen<BridgeEvent>('bridge-event', (event) => handler(event.payload));
  }
  return subscribeBrowserWebSocket(handler, BROWSER_BRIDGE_URL);
}

export function subscribeBrowserWebSocket(handler: BridgeHandler, url: string): () => void {
  let socket: WebSocket | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let attempt = 0;
  let stopped = false;
  let wasOpen = false;

  function schedule(): void {
    if (stopped || timer !== null) return;
    const delay = nextBackoffMs(attempt);
    attempt += 1;
    timer = setTimeout(() => {
      timer = null;
      connect();
    }, delay);
  }

  function connect(): void {
    if (stopped) return;
    let ws: WebSocket;
    try {
      ws = new WebSocket(url);
    } catch {
      schedule();
      return;
    }
    socket = ws;

    ws.onopen = () => {
      attempt = 0;
      wasOpen = true;
      handler({ type: 'connected' });
    };

    ws.onmessage = (ev: MessageEvent) => {
      if (typeof ev.data !== 'string') return;
      let data: unknown;
      try {
        data = JSON.parse(ev.data);
      } catch {
        return;
      }
      handler({ type: 'state', data: data as PluginGameState });
    };

    ws.onerror = () => {
      ws.close();
    };

    ws.onclose = () => {
      if (socket === ws) socket = null;
      if (wasOpen) {
        wasOpen = false;
        if (!stopped) handler({ type: 'disconnected' });
      }
      schedule();
    };
  }

  connect();

  return () => {
    stopped = true;
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    if (socket) {
      socket.onopen = null;
      socket.onmessage = null;
      socket.onerror = null;
      socket.onclose = null;
      socket.close();
      socket = null;
    }
  };
}