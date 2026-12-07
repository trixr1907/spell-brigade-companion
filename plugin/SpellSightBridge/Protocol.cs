using System;
using System.Collections.Generic;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace SpellSightBridge;

public sealed class SpellState
{
    [JsonPropertyName("slot")]     public int Slot { get; set; }
    [JsonPropertyName("typeName")] public string TypeName { get; set; } = "";
    [JsonPropertyName("name")]     public string? Name { get; set; }
    [JsonPropertyName("level")]    public int Level { get; set; }
}

public sealed class ElementState
{
    [JsonPropertyName("slot")]      public int Slot { get; set; }
    [JsonPropertyName("primary")]   public string? Primary { get; set; }
    [JsonPropertyName("secondary")] public string? Secondary { get; set; }
}

public sealed class GameState
{
    [JsonPropertyName("type")]        public string Type => "state";
    [JsonPropertyName("wizard")]      public string? Wizard { get; set; }
    [JsonPropertyName("outfit")]      public int Outfit { get; set; }
    [JsonPropertyName("inRun")]       public bool InRun { get; set; }
    [JsonPropertyName("phase")]       public string? Phase { get; set; }
    [JsonPropertyName("realm")]       public string? Realm { get; set; }
    [JsonPropertyName("partyLevel")]  public int PartyLevel { get; set; }
    [JsonPropertyName("playerCount")] public int PlayerCount { get; set; }
    [JsonPropertyName("spells")]      public SpellState[] Spells { get; set; } = Array.Empty<SpellState>();
    [JsonPropertyName("elements")]    public ElementState[] Elements { get; set; } = Array.Empty<ElementState>();
    [JsonPropertyName("raw")]         public Dictionary<string, string> Raw { get; set; } = new();

    public string ToJson() => JsonSerializer.Serialize(this);
}