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

// $defs/PlayerState in protocol/schema.json. color und spells sind nicht verifiziert und entfallen.
// pos bleibt unavailable, bis die Achsenzuordnung Vector3 -> Vec2 belegt ist (Welle 2).
public sealed class PlayerStateData
{
    [JsonPropertyName("id")]
    public string Id { get; set; }

    [JsonPropertyName("name")]
    public string Name { get; set; }

    [JsonPropertyName("status")]
    public string Status { get; set; }

    [JsonPropertyName("revivesPerformed")]
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public int? RevivesPerformed { get; set; }

    [JsonPropertyName("pos")]
    public object Pos { get; set; } = Protocol.Unavailable;
}

public sealed class StateSnapshotData
{
    [JsonPropertyName("runActive")]
    public bool RunActive { get; set; }

    [JsonPropertyName("wave")]
    public object Wave { get; set; }

    [JsonPropertyName("partyLevel")]
    public object PartyLevel { get; set; }

    [JsonPropertyName("experience")]
    public object Experience { get; set; } = Protocol.Unavailable;

    [JsonPropertyName("players")]
    public List<object> Players { get; set; } = new List<object>();

    [JsonPropertyName("entities")]
    public List<object> Entities { get; set; } = new List<object>();
}

// $defs/CombatEvent in protocol/schema.json. targetId nur bei Friendly Fire (getroffener Spieler).
// isDot, isBoss, targetType und pos sind nicht verifiziert und bleiben unavailable.
public sealed class CombatEventData
{
    [JsonPropertyName("kind")]
    public string Kind { get; set; }

    [JsonPropertyName("sourceId")]
    public string SourceId { get; set; }

    [JsonPropertyName("targetId")]
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string TargetId { get; set; }

    [JsonPropertyName("targetType")]
    public object TargetType { get; set; } = Protocol.Unavailable;

    [JsonPropertyName("spell")]
    public object Spell { get; set; } = Protocol.Unavailable;

    [JsonPropertyName("element")]
    public object Element { get; set; } = Protocol.Unavailable;

    [JsonPropertyName("amount")]
    public double Amount { get; set; }

    [JsonPropertyName("isCrit")]
    public bool IsCrit { get; set; }

    [JsonPropertyName("isDot")]
    public object IsDot { get; set; } = Protocol.Unavailable;

    [JsonPropertyName("isBoss")]
    public object IsBoss { get; set; } = Protocol.Unavailable;

    [JsonPropertyName("isFriendlyFire")]
    public object IsFriendlyFire { get; set; } = Protocol.Unavailable;

    [JsonPropertyName("pos")]
    public object Pos { get; set; } = Protocol.Unavailable;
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

// $defs/Vec2. Achsen laut Runtime-Dump: x = Vector3.x, y = Vector3.z.
public sealed class Vec2Data
{
    [JsonPropertyName("x")]
    public double X { get; set; }

    [JsonPropertyName("y")]
    public double Y { get; set; }
}

// $defs/Entity. radius ist nicht verifiziert und entfaellt. hpFraction nur beim Boss.
public sealed class EntityData
{
    [JsonPropertyName("id")]
    public string Id { get; set; }

    [JsonPropertyName("kind")]
    public string Kind { get; set; }

    [JsonPropertyName("pos")]
    public Vec2Data Pos { get; set; }

    [JsonPropertyName("hpFraction")]
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public double? HpFraction { get; set; }
}

// $defs/PlayerPatch. tick_delta traegt nur die Position, alles andere kommt per state_snapshot.
public sealed class PlayerPatchData
{
    [JsonPropertyName("id")]
    public string Id { get; set; }

    [JsonPropertyName("pos")]
    public object Pos { get; set; } = Protocol.Unavailable;
}

// tick_delta laut protocol/schema.json. Leere Listen werden weggelassen.
public sealed class TickDeltaData
{
    [JsonPropertyName("players")]
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public List<PlayerPatchData> Players { get; set; }

    [JsonPropertyName("entitiesUpserted")]
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public List<EntityData> EntitiesUpserted { get; set; }

    [JsonPropertyName("entitiesRemoved")]
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public List<string> EntitiesRemoved { get; set; }
}