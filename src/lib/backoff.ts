/**
 * Exponentielles Backoff für Reconnects: base · 2^attempt, gedeckelt bei max.
 * Gleiche Parameter wie das Bind-Backoff in bridge.rs (500 ms bis 10 s).
 * Verwendet vom Browser-Fallback in src/platform/bridgeSource.ts.
 * Das BepInEx-Plugin hat eigene Werte (1 s bis 30 s, BridgeClient.cs).
 */
export const BACKOFF_BASE_MS = 500;
export const BACKOFF_MAX_MS = 10_000;

export function nextBackoffMs(
  attempt: number,
  baseMs: number = BACKOFF_BASE_MS,
  maxMs: number = BACKOFF_MAX_MS,
): number {
  const n = Number.isFinite(attempt) ? Math.max(0, Math.floor(attempt)) : 0;
  // Exponent begrenzen, damit 2 ** n nie überläuft.
  return Math.min(maxMs, baseMs * 2 ** Math.min(n, 30));
}