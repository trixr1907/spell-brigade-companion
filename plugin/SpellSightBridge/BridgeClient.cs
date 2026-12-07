using System;
using System.Collections.Concurrent;
using System.Net.WebSockets;
using System.Text;
using System.Threading;
using System.Threading.Tasks;

namespace SpellSightBridge;

public sealed class BridgeClient : IDisposable
{
    private const string ServerUri = "ws://127.0.0.1:19789";
    private const int ReconnectDelayMs = 3000;
    private const int SendPollMs = 50;

    private readonly ConcurrentQueue<string> _queue = new();
    private CancellationTokenSource? _cts;
    private Task? _task;

    public void Send(string json)
    {
        _queue.Enqueue(json);
    }

    public void Start()
    {
        if (_task != null) return;
        _cts = new CancellationTokenSource();
        var token = _cts.Token;
        _task = Task.Run(() => RunLoop(token));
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
        while (!ct.IsCancellationRequested)
        {
            ClientWebSocket? ws = null;
            try
            {
                ws = new ClientWebSocket();
                await ws.ConnectAsync(new Uri(ServerUri), ct).ConfigureAwait(false);
                Plugin.Log.LogInfo("BridgeClient: SpellSight verbunden!");

                while (ws.State == WebSocketState.Open && !ct.IsCancellationRequested)
                {
                    if (_queue.TryDequeue(out var msg))
                    {
                        var bytes = Encoding.UTF8.GetBytes(msg);
                        await ws.SendAsync(
                            new ArraySegment<byte>(bytes),
                            WebSocketMessageType.Text,
                            endOfMessage: true,
                            ct).ConfigureAwait(false);
                    }
                    else
                    {
                        await Task.Delay(SendPollMs, ct).ConfigureAwait(false);
                    }
                }
            }
            catch (OperationCanceledException)
            {
                break;
            }
            catch (Exception ex)
            {
                Plugin.Log.LogDebug("BridgeClient: " + ex.GetType().Name + ": " + ex.Message);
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
                try { await Task.Delay(ReconnectDelayMs, ct).ConfigureAwait(false); }
                catch (OperationCanceledException) { break; }
            }
        }

        Plugin.Log.LogInfo("BridgeClient: Hintergrundthread beendet.");
    }
}