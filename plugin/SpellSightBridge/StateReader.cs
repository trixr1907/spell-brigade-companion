using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Text.Json;
using Unity.Netcode;

namespace SpellSightBridge;

// Liest ausschließlich Symbole, die in docs/il2cpp-mapping.md verifiziert sind
// (Version 1.0.2.16727). Nicht verifizierte Felder werden als
// {"status":"unavailable"} gesendet. Es wird nichts geschätzt.
public sealed class StateReader
{
    private static readonly string[] UnverifiedFields =
    {
        "wizard", "map", "partyLevel", "players", "spells", "elements", "entities",
    };

    private readonly Stopwatch _clock = Stopwatch.StartNew();
    private long _seq;
    private bool _helloSent;
    private string _lastPayload;

    public void DiscoverAndLog()
    {
        Plugin.Log.LogInfo("StateReader aktiv. Nicht verifizierte Felder: "
            + string.Join(", ", UnverifiedFields));
    }

    // Liefert die nächste Envelope-Nachricht als JSON oder null, wenn es nichts Neues gibt.
    public string ReadJson()
    {
        var net = NetworkManager.Singleton;
        if (net == null || !net.IsListening)
        {
            _helloSent = false;
            _lastPayload = null;
            return null;
        }

        if (!_helloSent)
        {
            _helloSent = true;
            return Wrap("hello", BuildHello(net));
        }

        var run = RunManager.Instance;
        object wave = Protocol.Unavailable;
        if (run != null)
        {
            wave = ReadNetVar(run.CurrentWave);
        }

        var snapshot = new StateSnapshotData
        {
            RunActive = run != null && run.runHasStarted,
            Wave = wave,
            PartyLevel = Protocol.Unavailable,
            Players = Protocol.Unavailable,
            Entities = Protocol.Unavailable,
        };

        var payload = JsonSerializer.Serialize(snapshot);
        if (payload == _lastPayload) return null;
        _lastPayload = payload;

        return Wrap("state_snapshot", snapshot);
    }

    private HelloData BuildHello(NetworkManager net)
    {
        var capabilities = new Dictionary<string, string>();
        foreach (var name in Protocol.CapabilityNames)
        {
            capabilities[name] = "unavailable";
        }

        return new HelloData
        {
            IsHost = net.IsHost,
            Map = Protocol.Unavailable,
            Wizard = Protocol.Unavailable,
            Capabilities = capabilities,
        };
    }

    private string Wrap<TData>(string type, TData data)
    {
        var envelope = new Envelope<TData>
        {
            Type = type,
            Seq = _seq++,
            Timestamp = _clock.Elapsed.TotalSeconds,
            Data = data,
        };
        return JsonSerializer.Serialize(envelope);
    }

    private static object ReadNetVar(NetworkVariable<int> variable)
    {
        return variable != null ? (object)variable.Value : Protocol.Unavailable;
    }
}