using System;
using UnityEngine;

namespace SpellSightBridge;

public class Poller : MonoBehaviour
{
    // 10 Hz. Der Main-Thread kopiert nur Werte, die Serialisierung läuft im Hintergrund.
    private const float SampleIntervalSeconds = 0.1f;

    private BridgeClient _client;
    private StateReader _reader;
    private RuntimeDumper _dumper;
    private float _timer;

    public Poller(IntPtr ptr) : base(ptr) { }

    private void Awake()
    {
        _client = new BridgeClient();
        _reader = new StateReader();
        _dumper = RuntimeDumper.CreateIfEnabled();
        _client.Start();
        _reader.DiscoverAndLog();
    }

    private void Update()
    {
        _timer += Time.unscaledDeltaTime;
        if (_timer < SampleIntervalSeconds) return;
        _timer = 0f;

        // Phasenerkennung des Runtime-Dumpers (Main-Thread, nur lesend).
        try { _dumper?.Tick(Time.unscaledTime); }
        catch (Exception ex)
        {
            LogThrottle.Warn("poller-dump", "Poller.Update (dump): " + ex.GetType().Name + ": " + ex.Message);
        }

        if (_client == null || _reader == null) return;

        try
        {
            _client.Enqueue(_reader.Sample());
        }
        catch (Exception ex)
        {
            LogThrottle.Warn("poller", "Poller.Update: " + ex.GetType().Name + ": " + ex.Message);
        }
    }

    private void OnDestroy()
    {
        try { _dumper?.Dispose(); }
        catch (Exception ex)
        {
            LogThrottle.Warn("poller-destroy", "Poller.OnDestroy (dump): " + ex.GetType().Name + ": " + ex.Message);
        }
        _client?.Stop();
        _client = null;
        _reader = null;
        _dumper = null;
    }
}