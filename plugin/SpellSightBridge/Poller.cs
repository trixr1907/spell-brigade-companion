using System;
using UnityEngine;

namespace SpellSightBridge;

public class Poller : MonoBehaviour
{
    private static Poller? _instance;

    private BridgeClient? _client;
    private StateReader? _reader;
    private float _timer;
    private int _lastHash;

    public Poller(IntPtr ptr) : base(ptr) { }

    private void Awake()
    {
        _instance = this;
        _client = new BridgeClient();
        _reader = new StateReader();
        _client.Start();
        _reader.DiscoverAndLog();
    }

    private void Update()
    {
        _timer += Time.deltaTime;
        if (_timer < 0.5f) return;
        _timer = 0f;

        if (_client == null || _reader == null) return;

        try
        {
            var json = _reader.ReadJson();
            if (json == null) return;

            var hash = json.GetHashCode();
            if (hash == _lastHash) return;
            _lastHash = hash;

            _client.Send(json);
        }
        catch (Exception ex)
        {
            Plugin.Log.LogWarning("Poller.Update: " + ex.Message);
        }
    }

    private void OnDestroy()
    {
        _client?.Stop();
        _client = null;
        _reader = null;
        if (_instance == this) _instance = null;
    }
}