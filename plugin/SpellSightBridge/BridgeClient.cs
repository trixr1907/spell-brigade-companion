using System;
using System.Collections.Concurrent;
using System.Net.WebSockets;
using System.Text;
using System.Threading;
using System.Threading.Tasks;

namespace SpellSightBridge;

// Nimmt flache Samples vom Main-Thread entgegen (lock-free ConcurrentQueue),
// kodiert sie im Hintergrund und sendet sie über den lokalen WebSocket.
// Reconnect mit Exponential-Backoff: 1s, 2s, 4s, 8s, … bis max. 30s.
public sealed class BridgeClient : IDisposable
{
    private const string ServerUri = "ws://127.0.0.1:19420/ws";
    private const int IdlePollMs = 20;
    private const int MaxQueuedSamples = 64;
    private const int BackoffMinMs = 1_000;
    private const int BackoffMaxMs = 30_000;

    private readonly ConcurrentQueue<RawSample> _queue = new();
    private readonly DeltaEncoder _encoder = new();
    private CancellationTokenSource _cts;
    private Task _task;

    // Aufruf vom Main-Thread. Ohne Verbindung bleibt die Queue begrenzt, der älteste Sample fällt weg.
    public void Enqueue(RawSample sample)
    {
        _queue.Enqueue(sample);
        while (_queue.Count > MaxQueuedSamples && _queue.TryDequeue(out _)) { }
    }

    public void Start()
    {
        if (_task != null) return;
        _cts = new CancellationTokenSource();
        _task = Task.Run(() => RunLoop(_cts.Token));
        Plugin.Log.LogInfo("BridgeClient gestartet -> " + ServerUri);
    }

    public void Stop()
    {
        _cts?.Cancel();
        try { _task?.Wait(2000); } catch { /* absichtlich */ }
        _cts?.Dispose();
        _cts = null;
        _task = null;
    }

    public void Dispose() => Stop();

    private async Task RunLoop(CancellationToken ct)
    {
        int delayMs = BackoffMinMs;

        while (!ct.IsCancellationRequested)
        {
            ClientWebSocket ws = null;
            try
            {
                ws = new ClientWebSocket();
                await ws.ConnectAsync(new Uri(ServerUri), ct).ConfigureAwait(false);
                Plugin.Log.LogInfo("BridgeClient: SpellSight verbunden!");
                _encoder.Reset();
                delayMs = BackoffMinMs; // Backoff zurücksetzen nach erfolgreicher Verbindung

                while (ws.State == WebSocketState.Open && !ct.IsCancellationRequested)
                {
                    if (!_queue.TryDequeue(out var sample))
                    {
                        await Task.Delay(IdlePollMs, ct).ConfigureAwait(false);
                        continue;
                    }

                    foreach (var message in _encoder.Encode(sample))
                    {
                        var bytes = Encoding.UTF8.GetBytes(message);
                        await ws.SendAsync(
                            new ArraySegment<byte>(bytes),
                            WebSocketMessageType.Text,
                            endOfMessage: true,
                            ct).ConfigureAwait(false);
                    }
                }
            }
            catch (OperationCanceledException)
            {
                break;
            }
            catch (Exception ex)
            {
                LogThrottle.Warn("bridge", "BridgeClient: " + ex.GetType().Name + ": " + ex.Message);
            }
            finally
            {
                if (ws != null)
                {
                    try
                    {
                        if (ws.State == WebSocketState.Open)
                            await ws.CloseAsync(
                                WebSocketCloseStatus.NormalClosure,
                                "bye",
                                CancellationToken.None).ConfigureAwait(false);
                    }
                    catch { /* absichtlich */ }
                    ws.Dispose();
                }
            }

            if (!ct.IsCancellationRequested)
            {
                Plugin.Log.LogInfo($"BridgeClient: Reconnect in {delayMs / 1000}s…");
                try { await Task.Delay(delayMs, ct).ConfigureAwait(false); }
                catch (OperationCanceledException) { break; }
                // Exponential-Backoff: verdoppeln bis max. 30s
                delayMs = Math.Min(delayMs * 2, BackoffMaxMs);
            }
        }

        Plugin.Log.LogInfo("BridgeClient: Hintergrundthread beendet.");
    }
}