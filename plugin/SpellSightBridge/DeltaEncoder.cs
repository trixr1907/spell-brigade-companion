using System.Collections.Generic;
using System.Text.Json;

namespace SpellSightBridge;

// Wandelt Samples in Protokollnachrichten um. state_snapshot wird nur bei Änderung gesendet.
// Läuft ausschließlich auf dem Hintergrundthread.
internal sealed class DeltaEncoder
{
    private long _seq;
    private bool _helloSent;
    private RawSample _last;

    public void Reset()
    {
        _helloSent = false;
        _last = null;
    }

    public List<string> Encode(RawSample sample)
    {
        var messages = new List<string>(2);

        if (!sample.IsListening)
        {
            Reset();
            return messages;
        }

        if (!_helloSent)
        {
            _helloSent = true;
            messages.Add(Wrap("hello", BuildHello(sample), sample.T));
        }

        if (_last != null && _last.RunActive == sample.RunActive && _last.Wave == sample.Wave)
        {
            return messages;
        }

        _last = sample;
        messages.Add(Wrap("state_snapshot", BuildSnapshot(sample), sample.T));
        return messages;
    }

    private static HelloData BuildHello(RawSample sample)
    {
        var capabilities = new Dictionary<string, string>();
        foreach (var name in Protocol.CapabilityNames)
        {
            capabilities[name] = "unavailable";
        }

        return new HelloData
        {
            IsHost = sample.IsHost,
            Map = Protocol.Unavailable,
            Wizard = Protocol.Unavailable,
            Capabilities = capabilities,
        };
    }

    private static StateSnapshotData BuildSnapshot(RawSample sample)
    {
        return new StateSnapshotData
        {
            RunActive = sample.RunActive,
            Wave = sample.Wave.HasValue ? (object)sample.Wave.Value : Protocol.Unavailable,
            PartyLevel = Protocol.Unavailable,
            Players = Protocol.Unavailable,
            Entities = Protocol.Unavailable,
        };
    }

    private string Wrap<TData>(string type, TData data, double timestamp)
    {
        var envelope = new Envelope<TData>
        {
            Type = type,
            Seq = _seq++,
            Timestamp = timestamp,
            Data = data,
        };
        return JsonSerializer.Serialize(envelope);
    }
}