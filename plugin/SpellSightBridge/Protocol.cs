using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace SpellSightBridge;

// Wire-Format laut protocol/schema.json (Version 1).
public static class Protocol
{
    public const int Version = 1;
    public const string PluginVersion = "0.1.0";
    public const string GameVersion = "1.0.2.16727";
    public const string SourceGame = "game";

    public static readonly UnavailableValue Unavailable = new UnavailableValue();

    public static readonly string[] CapabilityNames =
    {
        "players", "spells", "combatEvents", "friendlyFire", "draft", "entities",
        "bosses", "objectives", "challenges", "statusTimers", "arena",
    };
}

public sealed class UnavailableValue
{
    [JsonPropertyName("status")]
    public string Status { get; } = "unavailable";
}

public sealed class Envelope<TData>
{
    [JsonPropertyName("v")]
    public int V { get; } = Protocol.Version;

    [JsonPropertyName("type")]
    public string Type { get; set; }

    [JsonPropertyName("seq")]
    public long Seq { get; set; }

    [JsonPropertyName("t")]
    public double Timestamp { get; set; }

    [JsonPropertyName("data")]
    public TData Data { get; set; }
}

public sealed class HelloData
{
    [JsonPropertyName("protocolVersion")]
    public int ProtocolVersion { get; } = Protocol.Version;

    [JsonPropertyName("pluginVersion")]
    public string PluginVersion { get; } = Protocol.PluginVersion;

    [JsonPropertyName("gameVersion")]
    public string GameVersion { get; } = Protocol.GameVersion;

    [JsonPropertyName("source")]
    public string Source { get; } = Protocol.SourceGame;

    [JsonPropertyName("isHost")]
    public bool IsHost { get; set; }

    [JsonPropertyName("map")]
    public object Map { get; set; }

    [JsonPropertyName("wizard")]
    public object Wizard { get; set; }

    [JsonPropertyName("capabilities")]
    public Dictionary<string, string> Capabilities { get; set; }
}

public sealed class StateSnapshotData
{
    [JsonPropertyName("runActive")]
    public bool RunActive { get; set; }

    [JsonPropertyName("wave")]
    public object Wave { get; set; }

    [JsonPropertyName("partyLevel")]
    public object PartyLevel { get; set; }

    [JsonPropertyName("players")]
    public List<object> Players { get; set; } = new List<object>();

    [JsonPropertyName("entities")]
    public List<object> Entities { get; set; } = new List<object>();
}

// run_lifecycle laut protocol/schema.json. endReason erlaubt nur die vier Enum-Werte und wird
// weggelassen, wenn kein HandleEnd-Aufruf beobachtet wurde.
public sealed class RunLifecycleData
{
    [JsonPropertyName("event")]
    public string Event { get; set; }

    [JsonPropertyName("wave")]
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public int? Wave { get; set; }

    [JsonPropertyName("endReason")]
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string EndReason { get; set; }
}