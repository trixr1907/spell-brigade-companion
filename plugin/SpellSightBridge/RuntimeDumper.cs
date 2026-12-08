using System;
using System.Collections.Generic;
using System.IO;
using System.Text.Json;
using System.Text.Json.Serialization;
using BepInEx;
using Il2CppInterop.Runtime;
using Unity.Netcode;
using UnityEngine;

namespace SpellSightBridge;

// Strikt lesender One-Shot-Runtime-Dumper.
// Wird einmalig nach Spielstart auf dem Unity-Main-Thread aufgerufen,
// sobald NetworkManager.IsListening == true und RunManager.Instance != null.
// Schreibt BepInEx/config/spellsight-runtime-dump.json.
// KEINE Schreibzugriffe auf Spielobjekte.
public sealed class RuntimeDumper
{
    private static readonly string OutputPath = Path.Combine(
        Paths.ConfigPath, "spellsight-runtime-dump.json");

    private bool _done;

    // Aufruf aus Poller.Update() auf dem Main-Thread. Gibt true zurück, wenn der Dump
    // erzeugt wurde (einmalig), damit der Poller aufhören kann zu prüfen.
    public bool TryDump()
    {
        if (_done) return true;

        try
        {
            var net = NetworkManager.Singleton;
            if (net == null || !net.IsListening) return false;

            var run = RunManager.Instance;
            if (run == null) return false;

            _done = true;
            var dump = BuildDump(net, run);
            var json = JsonSerializer.Serialize(dump, new JsonSerializerOptions
            {
                WriteIndented = true,
                DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
            });
            File.WriteAllText(OutputPath, json);
            Plugin.Log.LogInfo("RuntimeDumper: Dump geschrieben -> " + OutputPath);
        }
        catch (Exception ex)
        {
            LogThrottle.Warn("dumper", "RuntimeDumper.TryDump: " + ex.GetType().Name + ": " + ex.Message);
        }

        return _done;
    }

    private static RuntimeDump BuildDump(NetworkManager net, RunManager run)
    {
        var dump = new RuntimeDump
        {
            SchemaVersion = 1,
            GameVersion = Protocol.GameVersion,
            CapturedAt = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(),
            IsHost = net.IsHost,
        };

        // --- RunManager ---
        dump.RunManager = SafeRead(() => new RuntimeDump.RunManagerInfo
        {
            RunHasStarted = run.runHasStarted,
            CurrentRunTimeSeconds = run.currentRunTimeInSeconds,
            CurrentWave = ReadNetworkVar(run.CurrentWave),
            CycleNumber = ReadNetworkVar(run.CycleNumber),
            HighestStrongerEnemiesCurseStacks = run.highestStrongerEnemiesCurseStacks,
        });

        // --- PartyLevelManager ---
        dump.PartyLevel = SafeRead(() =>
        {
            var plm = PartyLevelManager.Instance;
            if (plm == null) return null;
            return new RuntimeDump.PartyLevelInfo
            {
                Level = plm.level,
                CurrentExperience = ReadNetworkVar(plm.currentExperience),
            };
        });

        // --- StoreManager ---
        dump.Store = SafeRead(() =>
        {
            var sm = StoreManager.Instance;
            if (sm == null) return null;
            var info = new RuntimeDump.StoreInfo
            {
                IsShopPanelActive = sm.IsShopPanelActive,
                CurrentStoreType = sm.CurrentStoreType.ToString(),
                HasPlayersLeftToChoose = sm.HasPlayersLeftToChoose(),
                PlayersLeftToChooseCount = sm.GetPlayersLeftToChooseCount(),
                HasUsedRerollThisStore = sm.hasUsedRerollThisStore,
            };

            // Reroller
            var reroller = SafeRead(() => sm.GetReroller());
            if (reroller != null)
            {
                info.RerollerCanReroll = SafeRead(() => reroller.CanReroll());
                info.RerollerRerollsAvailable = SafeRead(() => reroller.RerollsAreAvailable());
                info.RerollerInfoParameter = SafeRead(() => reroller.GetRerollInfoParameter());
            }

            // Angebotene Items – nur verifizierte Member (ImprovementItem, ArtifactItem)
            var items = new List<RuntimeDump.StoreItemInfo>();
            var list = SafeRead(() => sm.itemsCurrentlyInStore);
            if (list != null)
            {
                for (int i = 0; i < list.Count; i++)
                {
                    var item = SafeRead(() => list[i]);
                    if (item == null) continue;
                    var entry = new RuntimeDump.StoreItemInfo
                    {
                        TypeName = item.GetIl2CppType()?.Name ?? "unknown",
                    };
                    if (item is ImprovementItem imp)
                    {
                        entry.Stat = imp.Stat.ToString();
                        entry.Value = imp.Value;
                        entry.Rarity = imp.Rarity.ToString();
                    }
                    else if (item is ArtifactItem art)
                    {
                        entry.ArtifactDataName = SafeRead(() => art.Data?.name);
                    }
                    items.Add(entry);
                }
            }
            info.ItemsCurrentlyInStore = items;
            return info;
        });

        // --- GameplayPlayerManager – alle Spieler ---
        // Identities (GameplayPlayerIdentity) trägt Status + OwnerClientId.
        // TargetablePlayers (GameplayPlayer) trägt healthContainer.
        // Beide sind verifiziert (docs/il2cpp-mapping.md).
        dump.Players = SafeRead(() =>
        {
            var gpm = GameplayPlayerManager.Instance;
            if (gpm == null) return null;
            var result = new List<RuntimeDump.PlayerInfo>();

            var identities = gpm.Identities;
            if (identities == null) return result;

            for (int i = 0; i < identities.Count; i++)
            {
                var id = SafeRead(() => identities[i]);
                if (id == null) continue;

                // HP: GameplayPlayer für diese ClientId holen (GetClientPlayer verifiziert)
                var gp = SafeRead(() => gpm.GetClientPlayer(id.OwnerClientId));

                result.Add(new RuntimeDump.PlayerInfo
                {
                    ClientId = id.OwnerClientId,
                    // GameplayPlayerIdentity.Status : NetworkVariable<PlayerStatus> (verifiziert)
                    Status = SafeRead(() => ReadNetworkVar(id.Status)?.ToString()) ?? "unknown",
                    DisplayName = SafeRead(() => id.displayName),
                    RevivesPerformed = id.RevivesPerformed,
                    IsLocalPlayer = gp != null && SafeRead(() => gpm.IsPlayerLocalPlayer(gp)),
                    // MaxHealth/CurrentHealth sind auf HealthContainer verifiziert (nur get); SafeRead liefert bei Fehlern null
                    MaxHp = gp == null ? null : SafeRead(() => (float?)gp.healthContainer?.MaxHealth),
                    CurrentHp = gp == null ? null : SafeRead(() => (float?)gp.healthContainer?.CurrentHealth),
                });
            }
            return result;
        });

        // --- StatType-Stichprobe: alle verifizieren StatType-Werte als Enum-Dump ---
        dump.StatTypeValues = SafeRead(() =>
        {
            var d = new Dictionary<string, int>();
            foreach (var v in System.Enum.GetValues(typeof(StatType)))
                d[v.ToString()] = (int)v;
            return d;
        });

        // --- ElementType-Enum-Dump ---
        dump.ElementTypeValues = SafeRead(() =>
        {
            var d = new Dictionary<string, int>();
            foreach (var v in System.Enum.GetValues(typeof(ElementType)))
                d[v.ToString()] = (int)v;
            return d;
        });

        return dump;
    }

    private static T SafeRead<T>(Func<T> fn)
    {
        try { return fn(); }
        catch (Exception ex)
        {
            LogThrottle.Warn("dumper-read", "SafeRead: " + ex.GetType().Name + ": " + ex.Message);
            return default;
        }
    }

    private static T? ReadNetworkVar<T>(NetworkVariable<T> v) where T : struct
    {
        try { return v?.Value; }
        catch { return null; }
    }
}

// DTO-Baum für den JSON-Output.
public sealed class RuntimeDump
{
    [JsonPropertyName("schemaVersion")] public int SchemaVersion { get; set; }
    [JsonPropertyName("gameVersion")] public string GameVersion { get; set; }
    [JsonPropertyName("capturedAtMs")] public long CapturedAt { get; set; }
    [JsonPropertyName("isHost")] public bool IsHost { get; set; }
    [JsonPropertyName("runManager")] public RunManagerInfo RunManager { get; set; }
    [JsonPropertyName("partyLevel")] public PartyLevelInfo PartyLevel { get; set; }
    [JsonPropertyName("store")] public StoreInfo Store { get; set; }
    [JsonPropertyName("players")] public List<PlayerInfo> Players { get; set; }
    [JsonPropertyName("statTypeValues")] public Dictionary<string, int> StatTypeValues { get; set; }
    [JsonPropertyName("elementTypeValues")] public Dictionary<string, int> ElementTypeValues { get; set; }

    public sealed class RunManagerInfo
    {
        [JsonPropertyName("runHasStarted")] public bool RunHasStarted { get; set; }
        [JsonPropertyName("currentRunTimeSeconds")] public float CurrentRunTimeSeconds { get; set; }
        [JsonPropertyName("currentWave")] public int? CurrentWave { get; set; }
        [JsonPropertyName("cycleNumber")] public int? CycleNumber { get; set; }
        [JsonPropertyName("highestStrongerEnemiesCurseStacks")] public int HighestStrongerEnemiesCurseStacks { get; set; }
    }

    public sealed class PartyLevelInfo
    {
        [JsonPropertyName("level")] public int Level { get; set; }
        [JsonPropertyName("currentExperience")] public float? CurrentExperience { get; set; }
    }

    public sealed class StoreInfo
    {
        [JsonPropertyName("isShopPanelActive")] public bool IsShopPanelActive { get; set; }
        [JsonPropertyName("currentStoreType")] public string CurrentStoreType { get; set; }
        [JsonPropertyName("hasPlayersLeftToChoose")] public bool HasPlayersLeftToChoose { get; set; }
        [JsonPropertyName("playersLeftToChooseCount")] public int PlayersLeftToChooseCount { get; set; }
        [JsonPropertyName("hasUsedRerollThisStore")] public bool HasUsedRerollThisStore { get; set; }
        [JsonPropertyName("rerollerCanReroll")] public bool? RerollerCanReroll { get; set; }
        [JsonPropertyName("rerollerRerollsAvailable")] public bool? RerollerRerollsAvailable { get; set; }
        [JsonPropertyName("rerollerInfoParameter")] public string RerollerInfoParameter { get; set; }
        [JsonPropertyName("itemsCurrentlyInStore")] public List<StoreItemInfo> ItemsCurrentlyInStore { get; set; }
    }

    public sealed class StoreItemInfo
    {
        [JsonPropertyName("typeName")] public string TypeName { get; set; }
        [JsonPropertyName("stat")] public string Stat { get; set; }
        [JsonPropertyName("value")] public float? Value { get; set; }
        [JsonPropertyName("rarity")] public string Rarity { get; set; }
        [JsonPropertyName("artifactDataName")] public string ArtifactDataName { get; set; }
    }

    public sealed class PlayerInfo
    {
        [JsonPropertyName("clientId")] public ulong ClientId { get; set; }
        [JsonPropertyName("status")] public string Status { get; set; }
        [JsonPropertyName("displayName")] public string DisplayName { get; set; }
        [JsonPropertyName("revivesPerformed")] public int RevivesPerformed { get; set; }
        [JsonPropertyName("isLocalPlayer")] public bool IsLocalPlayer { get; set; }
        [JsonPropertyName("maxHp")] public float? MaxHp { get; set; }
        [JsonPropertyName("currentHp")] public float? CurrentHp { get; set; }
    }
}