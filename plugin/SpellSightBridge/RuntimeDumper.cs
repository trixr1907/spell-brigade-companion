using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.IO;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Threading;
using System.Threading.Tasks;
using BepInEx;
using Il2CppInterop.Runtime;
using Unity.Netcode;
using UnityEngine;

namespace SpellSightBridge;

// Strikt lesender, mehrstufiger Runtime-Dumper.
//
// Erkennt auf dem Unity-Main-Thread Phasenwechsel (run_start, combat_sample,
// store_open, store_update, store_close, run_end, session_end) und kopiert die
// Werte in flache DTOs. Ein Hintergrund-Thread serialisiert das Gesamtdokument
// und schreibt es nach jeder neuen Phase sofort atomar nach
// BepInEx/config/spellsight-runtime-dump.json (tmp-Datei + Move).
//
// Es werden ausschließlich Getter und Abfrage-Methoden gelesen, die in
// docs/il2cpp-mapping.md verifiziert sind. KEINE Schreibzugriffe auf Spielobjekte.
// Nicht lesbare Werte werden als {"status":"unavailable"} markiert.
public sealed class RuntimeDumper : IDisposable
{
    // 4: PlayerInfo.position (GameplayPlayerIdentity.CurrentPlayerPosition) als Positions-Probe.
    private const int DocumentSchemaVersion = 4;
    private const float CombatSampleIntervalSeconds = 15f;
    private const int MaxCombatSamplesPerRun = 20;
    private const int MaxPhasesPerSession = 400;
    private const int WriterShutdownTimeoutMs = 2_000;

    private static readonly string OutputPath = Path.Combine(
        Paths.ConfigPath, "spellsight-runtime-dump.json");
    private static readonly string TempPath = OutputPath + ".tmp";

    // Standardmaessig aus. Aktiv nur mit Umgebungsvariable SPELLSIGHT_DUMP=1 (oder true)
    // oder wenn die Flag-Datei BepInEx/config/spellsight-dump.enabled existiert.
    // Geprueft wird einmal beim Laden des Plugins.
    internal const string EnableEnvVar = "SPELLSIGHT_DUMP";
    private static readonly string EnableFlagPath = Path.Combine(
        Paths.ConfigPath, "spellsight-dump.enabled");

    internal static RuntimeDumper CreateIfEnabled()
    {
        try
        {
            var env = Environment.GetEnvironmentVariable(EnableEnvVar)?.Trim();
            bool byEnv = env == "1" || string.Equals(env, "true", StringComparison.OrdinalIgnoreCase);
            bool byFlag = File.Exists(EnableFlagPath);
            if (byEnv || byFlag)
            {
                return new RuntimeDumper();
            }

            Plugin.Log.LogInfo("RuntimeDumper aus (aktivieren mit " + EnableEnvVar + "=1 oder Flag-Datei " + EnableFlagPath + ").");
            return null;
        }
        catch (Exception ex)
        {
            Plugin.Log.LogWarning("RuntimeDumper-Start uebersprungen: " + ex.GetType().Name + ": " + ex.Message);
            return null;
        }
    }

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        WriteIndented = true,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    };

    // Übergabe Main-Thread -> Writer-Thread (lock-free).
    private readonly ConcurrentQueue<DumpPhase> _pending = new();
    private readonly SemaphoreSlim _signal = new(0);
    private readonly CancellationTokenSource _cts = new();
    private readonly object _writeLock = new();
    private readonly RuntimeDumpDocument _document;
    private readonly Task _writer;

    // Zustand der Phasenerkennung, nur auf dem Main-Thread benutzt.
    private bool _runActive;
    private bool _storeOpen;
    private bool _lastRerollUsed;
    private string _lastStoreSignature = string.Empty;
    private int _runIndex;
    private int _combatSamplesThisRun;
    private float _nextCombatSampleAt;
    private long _seq;
    private bool _limitLogged;
    private bool _disposed;
    private bool _challengeConfigsDumped;

    // Aufruf aus Poller.Awake() auf dem Main-Thread.
    public RuntimeDumper()
    {
        _document = new RuntimeDumpDocument
        {
            SchemaVersion = DocumentSchemaVersion,
            GameVersion = Protocol.GameVersion,
            PluginVersion = Protocol.PluginVersion,
            SessionStartedAtMs = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(),
            Enums = BuildEnumTables(),
        };
        _writer = Task.Run(WriterLoop);
        Plugin.Log.LogInfo("RuntimeDumper aktiv (mehrstufig) -> " + OutputPath);
    }

    // Aufruf aus Poller.Update() auf dem Main-Thread, im 10-Hz-Takt des Samplers.
    public void Tick(float now)
    {
        if (_disposed) return;

        try
        {
            var net = NetworkManager.Singleton;
            bool listening = net != null && SafeRead(() => net.IsListening);
            var run = listening ? SafeRead(() => RunManager.Instance) : null;
            bool runActive = run != null && SafeRead(() => run.runHasStarted);

            if (runActive && !_runActive)
            {
                _runIndex++;
                _combatSamplesThisRun = 0;
                _nextCombatSampleAt = now + CombatSampleIntervalSeconds;
                Emit(BuildRunPhase("run_start", now, net, run));
            }
            else if (!runActive && _runActive)
            {
                var end = BuildRunPhase("run_end", now, net, run);
                end.RunEndReason = Protocol.Unavailable;
                Emit(end);
                _storeOpen = false;
                _lastStoreSignature = string.Empty;
            }
            _runActive = runActive;

            if (!runActive) return;

            TickStore(now, net);

            if (!_storeOpen
                && _combatSamplesThisRun < MaxCombatSamplesPerRun
                && now >= _nextCombatSampleAt)
            {
                _combatSamplesThisRun++;
                _nextCombatSampleAt = now + CombatSampleIntervalSeconds;
                Emit(BuildRunPhase("combat_sample", now, net, run));
            }
        }
        catch (Exception ex)
        {
            LogThrottle.Warn("dumper-tick", "RuntimeDumper.Tick: " + ex.GetType().Name + ": " + ex.Message);
        }
    }

    private void TickStore(float now, NetworkManager net)
    {
        var sm = SafeRead(() => StoreManager.Instance);
        bool storeOpen = sm != null && SafeRead(() => sm.IsShopPanelActive);

        if (storeOpen)
        {
            bool rerollUsed = SafeRead(() => sm.hasUsedRerollThisStore);
            string signature = StoreSignature(sm);

            if (!_storeOpen)
            {
                Emit(BuildStorePhase("store_open", now, net, sm));
            }
            else if (rerollUsed != _lastRerollUsed || signature != _lastStoreSignature)
            {
                // Reroll oder neu befülltes Angebot im selben Store.
                Emit(BuildStorePhase("store_update", now, net, sm));
            }

            _lastRerollUsed = rerollUsed;
            _lastStoreSignature = signature;
        }
        else if (_storeOpen)
        {
            var close = NewPhase("store_close", now, net);
            close.Store = sm == null ? null : ReadStore(sm, includeItems: false);
            Emit(close);
            _lastStoreSignature = string.Empty;
            _lastRerollUsed = false;
        }

        _storeOpen = storeOpen;
    }

    // Billige Änderungserkennung: Anzahl + native Pointer der angebotenen Items.
    private static string StoreSignature(StoreManager sm)
    {
        var list = SafeRead(() => sm.itemsCurrentlyInStore);
        if (list == null) return "null";

        int count = SafeRead(() => list.Count);
        var parts = new string[count + 1];
        parts[0] = count.ToString();
        for (int i = 0; i < count; i++)
        {
            var item = SafeRead(() => list[i]);
            parts[i + 1] = item == null ? "0" : item.Pointer.ToString("X");
        }
        return string.Join("|", parts);
    }

    private DumpPhase NewPhase(string name, float now, NetworkManager net)
    {
        return new DumpPhase
        {
            Phase = name,
            RunIndex = _runIndex,
            CapturedAtMs = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(),
            SessionTimeSeconds = now,
            IsListening = net != null && SafeRead(() => net.IsListening),
            IsHost = net == null ? null : SafeRead(() => (bool?)net.IsHost),
        };
    }

    private DumpPhase BuildRunPhase(string name, float now, NetworkManager net, RunManager run)
    {
        var phase = NewPhase(name, now, net);
        phase.RunManager = run == null ? null : ReadRunManager(run);
        phase.PartyLevel = ReadPartyLevel();
        phase.Players = ReadPlayers();

        // Challenge-Fortschritt nur an Run-Grenzen, nicht in jedem combat_sample.
        bool runBoundary = name != "combat_sample";
        phase.LocalPlayerState = ReadLocalPlayer(includeChallenges: runBoundary);

        // Konfigurationen (ScriptableObjects) einmal pro Session.
        if (!_challengeConfigsDumped && name == "run_start")
        {
            var configs = ReadChallengeConfigurations();
            if (configs != null && configs.Count > 0)
            {
                phase.ChallengeConfigurations = configs;
                _challengeConfigsDumped = true;
            }
        }
        return phase;
    }

    private DumpPhase BuildStorePhase(string name, float now, NetworkManager net, StoreManager sm)
    {
        var phase = NewPhase(name, now, net);
        phase.PartyLevel = ReadPartyLevel();
        phase.Store = ReadStore(sm, includeItems: true);
        return phase;
    }

    private void Emit(DumpPhase phase)
    {
        if (_disposed) return;

        if (_seq >= MaxPhasesPerSession)
        {
            if (!_limitLogged)
            {
                _limitLogged = true;
                Plugin.Log.LogWarning("RuntimeDumper: Phasenlimit " + MaxPhasesPerSession + " erreicht, weitere Phasen werden verworfen.");
            }
            return;
        }

        phase.Seq = ++_seq;
        _pending.Enqueue(phase);
        _signal.Release();
        Plugin.Log.LogInfo("RuntimeDumper: Phase " + phase.Phase + " (#" + phase.Seq + ", Run " + phase.RunIndex + ") erfasst.");
    }

    // ---------------------------------------------------------------- Leser (Main-Thread)

    private static RuntimeDump.RunManagerInfo ReadRunManager(RunManager run)
    {
        return SafeRead(() => new RuntimeDump.RunManagerInfo
        {
            RunHasStarted = SafeRead(() => run.runHasStarted),
            CurrentRunTimeSeconds = SafeRead(() => (float?)run.currentRunTimeInSeconds),
            CurrentWave = SafeRead(() => ReadNetworkVar(run.CurrentWave)),
            CycleNumber = SafeRead(() => ReadNetworkVar(run.CycleNumber)),
            HighestStrongerEnemiesCurseStacks = SafeRead(() => (int?)run.highestStrongerEnemiesCurseStacks),
        });
    }

    private static RuntimeDump.PartyLevelInfo ReadPartyLevel()
    {
        return SafeRead(() =>
        {
            var plm = PartyLevelManager.Instance;
            if (plm == null) return null;
            return new RuntimeDump.PartyLevelInfo
            {
                Level = SafeRead(() => (int?)plm.level),
                CurrentExperience = SafeRead(() => ReadNetworkVar(plm.currentExperience)),
            };
        });
    }

    private static List<RuntimeDump.PlayerInfo> ReadPlayers()
    {
        return SafeRead(() =>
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

                ulong clientId = SafeRead(() => id.OwnerClientId);
                var gp = SafeRead(() => gpm.GetClientPlayer(clientId));

                result.Add(new RuntimeDump.PlayerInfo
                {
                    ClientId = clientId,
                    Status = SafeRead(() => ReadNetworkVar(id.Status)?.ToString()) ?? "unknown",
                    DisplayName = SafeRead(() => id.displayName),
                    RevivesPerformed = SafeRead(() => (int?)id.RevivesPerformed),
                    IsLocalPlayer = gp != null && SafeRead(() => gpm.IsPlayerLocalPlayer(gp)),
                    MaxHp = gp == null ? null : SafeRead(() => (float?)gp.healthContainer?.MaxHealth),
                    CurrentHp = gp == null ? null : SafeRead(() => (float?)gp.healthContainer?.CurrentHealth),
                    // Positions-Probe fuer die Achsenzuordnung Vector3 -> Vec2 (Welle 2). Nur Getter.
                    Position = (object)SafeRead(() => ToVec3(id.CurrentPlayerPosition)) ?? Protocol.Unavailable,
                });
            }
            return result;
        });
    }

    // LocalPlayer.Instance (SingletonPersistent<LocalPlayer>), nur Getter laut docs/il2cpp-mapping.md.
    private static RuntimeDump.LocalPlayerInfo ReadLocalPlayer(bool includeChallenges)
    {
        return SafeRead(() =>
        {
            var lp = LocalPlayer.Instance;
            if (lp == null) return null;

            var info = new RuntimeDump.LocalPlayerInfo
            {
                IsInitialized = SafeRead(() => (bool?)lp.isInitialized),
                SelectedCharacter = SafeRead(() => lp.selectedCharacter.ToString()),
                InfusedElements = SafeRead(() =>
                {
                    var set = lp.infusedElements;
                    if (set == null) return null;
                    var values = new List<string>();
                    foreach (var element in set) values.Add(element.ToString());
                    return values;
                }),
                TotalCollectedArtifacts = SafeRead(() => (int?)lp.totalCollectedArtifacts),
                AttemptedRunsCount = SafeRead(() => (int?)lp.attemptedRunsCount),
            };

            if (includeChallenges)
            {
                info.Challenges = ReadChallenges(lp);
            }
            return info;
        });
    }

    // GetProgress/IsCompleted werden nur für bereits vorhandene Schlüssel aufgerufen:
    // Der Methodenkörper ist statisch nicht belegt und könnte sonst Einträge anlegen.
    private static RuntimeDump.ChallengeStateInfo ReadChallenges(LocalPlayer lp)
    {
        return SafeRead(() =>
        {
            var cm = lp.challengeManager;
            if (cm == null) return null;

            var info = new RuntimeDump.ChallengeStateInfo
            {
                TotalChallengeAmount = SafeRead(() => (int?)cm.TotalChallengeAmount),
                Progress = new List<RuntimeDump.ChallengeProgressInfo>(),
            };

            var dict = SafeRead(() => cm.ProgressForChallenges);
            if (dict == null) return info;

            foreach (var kv in dict)
            {
                var id = kv.Key;
                var progress = kv.Value;
                info.Progress.Add(new RuntimeDump.ChallengeProgressInfo
                {
                    Id = id.ToString(),
                    Value = progress == null ? null : SafeRead(() => (int?)progress.Value),
                    IsCompleted = progress == null ? null : SafeRead(() => (bool?)progress.IsCompleted),
                    GetProgressResult = SafeRead(() => (float?)cm.GetProgress(id)),
                    IsCompletedResult = SafeRead(() => (bool?)cm.IsCompleted(id)),
                });
            }
            return info;
        });
    }

    private static List<RuntimeDump.ChallengeConfigInfo> ReadChallengeConfigurations()
    {
        return SafeRead(() =>
        {
            var lp = LocalPlayer.Instance;
            var cm = lp == null ? null : lp.challengeManager;
            if (cm == null) return null;

            var dict = cm.ConfigurationForChallenges;
            if (dict == null) return null;

            var result = new List<RuntimeDump.ChallengeConfigInfo>();
            foreach (var kv in dict)
            {
                var cfg = kv.Value;
                if (cfg == null) continue;
                result.Add(new RuntimeDump.ChallengeConfigInfo
                {
                    Key = kv.Key.ToString(),
                    AssetName = SafeRead(() => cfg.name),
                    Id = SafeRead(() => cfg.Id.ToString()),
                    Type = SafeRead(() => cfg.Type.ToString()),
                    Category = SafeRead(() => cfg.Category.ToString()),
                    TargetValue = SafeRead(() => (int?)cfg.TargetValue),
                    GetTargetValueResult = SafeRead(() => (float?)cfg.GetTargetValue()),
                    IsBinaryChallenge = SafeRead(() => (bool?)cfg.IsBinaryChallenge()),
                    Order = SafeRead(() => (int?)cfg.Order),
                    Disabled = SafeRead(() => (bool?)cfg.Disabled),
                });
            }
            return result;
        });
    }

    private static RuntimeDump.StoreInfo ReadStore(StoreManager sm, bool includeItems)
    {
        return SafeRead(() =>
        {
            var info = new RuntimeDump.StoreInfo
            {
                IsShopPanelActive = SafeRead(() => sm.IsShopPanelActive),
                CurrentStoreType = SafeRead(() => sm.CurrentStoreType.ToString()),
                HasPlayersLeftToChoose = SafeRead(() => (bool?)sm.HasPlayersLeftToChoose()),
                PlayersLeftToChooseCount = SafeRead(() => (int?)sm.GetPlayersLeftToChooseCount()),
                PlayersWhoHaveMadeAChoiceCount = SafeRead(() => (int?)sm.playersWhoHaveMadeAChoice?.Count),
                HasUsedRerollThisStore = SafeRead(() => (bool?)sm.hasUsedRerollThisStore),
                HasRerollFinalUpgrade = SafeRead(() => (bool?)sm.HasRerollFinalUpgrade()),
                // Kein verifiziertes Feld für verbleibende Rerolls (docs/il2cpp-mapping.md, "Offen").
                RerollsRemaining = Protocol.Unavailable,
            };

            var reroller = SafeRead(() => sm.GetReroller());
            if (reroller != null)
            {
                info.RerollerCanReroll = SafeRead(() => (bool?)reroller.CanReroll());
                info.RerollerRerollsAvailable = SafeRead(() => (bool?)reroller.RerollsAreAvailable());
                info.RerollerInfoParameter = SafeRead(() => reroller.GetRerollInfoParameter());
                info.RerollerInfoTerm = SafeRead(() => reroller.GetInfoTerm());
            }

            if (includeItems)
            {
                info.ItemsCurrentlyInStore = ReadStoreItems(sm);
            }
            return info;
        });
    }

    private static List<RuntimeDump.StoreItemInfo> ReadStoreItems(StoreManager sm)
    {
        var items = new List<RuntimeDump.StoreItemInfo>();
        var list = SafeRead(() => sm.itemsCurrentlyInStore);
        if (list == null) return items;

        int count = SafeRead(() => list.Count);
        for (int i = 0; i < count; i++)
        {
            var item = SafeRead(() => list[i]);
            if (item == null) continue;
            items.Add(ReadStoreItem(item));
        }
        return items;
    }

    // Il2CppInterop liefert Listen-Elemente als StoreItem-Wrapper. Ein C#-"is"-Test auf
    // abgeleitete Typen greift dort nicht, deshalb TryCast<T>() (prüft den nativen Typ).
    private static RuntimeDump.StoreItemInfo ReadStoreItem(StoreItem item)
    {
        var entry = new RuntimeDump.StoreItemInfo
        {
            TypeName = SafeRead(() => item.GetIl2CppType()?.Name) ?? "unknown",
            TitleEntry = SafeRead(() => item.TitleEntry),
            DescriptionEntry = SafeRead(() => item.DescriptionEntry),
            BanCost = SafeRead(() => (int?)item.BanCost),
            PinCost = SafeRead(() => (int?)item.PinCost),
        };

        var improvement = SafeRead(() => item.TryCast<ImprovementItem>());
        if (improvement != null)
        {
            entry.Stat = SafeRead(() => improvement.Stat.ToString());
            entry.Value = SafeRead(() => (float?)improvement.Value);
            entry.Rarity = SafeRead(() => improvement.Rarity.ToString());
        }

        var character = SafeRead(() => item.TryCast<CharacterImprovementItem>());
        if (character != null)
        {
            entry.StatLimitForOffer = SafeRead(() => (float?)character.statLimitForOffer);
        }

        var spellImprovement = SafeRead(() => item.TryCast<SpellImprovementItem>());
        if (spellImprovement != null)
        {
            entry.SpellConfiguration = SafeRead(() => Describe(spellImprovement.Configuration));
        }

        var spell = SafeRead(() => item.TryCast<SpellItem>());
        if (spell != null)
        {
            entry.SpellConfiguration = SafeRead(() => Describe(spell.Configuration));
        }

        var infusion = SafeRead(() => item.TryCast<SpellInfusionItem>());
        if (infusion != null)
        {
            entry.Element = SafeRead(() => infusion.Element.ToString());
            entry.SpellConfiguration = SafeRead(() => Describe(infusion.Configuration));
        }

        var variant = SafeRead(() => item.TryCast<SpellVariantItem>());
        if (variant != null)
        {
            var data = SafeRead(() => variant.Data);
            if (data != null)
            {
                entry.VariantDataName = SafeRead(() => data.name);
                entry.SpellConfiguration = SafeRead(() => Describe(data.Configuration));
                entry.SpellVariant = SafeRead(() => data.SpellVariant.ToString());
                entry.RepeatAmount = SafeRead(() => (int?)data.RepeatAmount);
                entry.StaticStatModifierCount = SafeRead(() => (int?)data.StatModifiers?.Count);
                entry.DynamicStatModifierParameters = SafeRead(() =>
                {
                    var src = data.DynamicStatModifierParameters;
                    if (src == null) return null;
                    var values = new List<float>(src.Count);
                    for (int k = 0; k < src.Count; k++) values.Add(src[k]);
                    return values;
                });
            }
        }

        var artifact = SafeRead(() => item.TryCast<ArtifactItem>());
        if (artifact != null)
        {
            entry.ArtifactDataName = SafeRead(() => artifact.Data?.name);
        }

        return entry;
    }

    // ToString() des IL2CPP-Objekts; bei Unity-Objekten ist das "Name (Typ)".
    private static string Describe<T>(T obj) where T : class
    {
        return obj?.ToString();
    }

    private static Dictionary<string, Dictionary<string, long>> BuildEnumTables()
    {
        var tables = new Dictionary<string, Dictionary<string, long>>();
        AddEnum<StatType>(tables);
        AddEnum<ElementType>(tables);
        AddEnum<RarityType>(tables);
        AddEnum<StoreType>(tables);
        AddEnum<StoreGenerationType>(tables);
        AddEnum<PlayerStatus>(tables);
        AddEnum<RunEndReason>(tables);
        AddEnum<RunState>(tables);
        AddEnum<ChallengeId>(tables);
        AddEnum<ChallengeType>(tables);
        AddEnum<ChallengeCategory>(tables);
        AddEnum<CharacterId>(tables);
        return tables;
    }

    private static void AddEnum<TEnum>(Dictionary<string, Dictionary<string, long>> tables) where TEnum : struct, Enum
    {
        try
        {
            var map = new Dictionary<string, long>();
            foreach (var v in Enum.GetValues(typeof(TEnum)))
                map[v.ToString()] = Convert.ToInt64(v);
            tables[typeof(TEnum).Name] = map;
        }
        catch (Exception ex)
        {
            LogThrottle.Warn("dumper-enum", "RuntimeDumper enum " + typeof(TEnum).Name + ": " + ex.GetType().Name + ": " + ex.Message);
        }
    }

    // ---------------------------------------------------------------- Writer (Hintergrund)

    private async Task WriterLoop()
    {
        var token = _cts.Token;
        while (!token.IsCancellationRequested)
        {
            try
            {
                await _signal.WaitAsync(token).ConfigureAwait(false);
            }
            catch (OperationCanceledException)
            {
                break;
            }
            FlushPending();
        }
    }

    private void FlushPending()
    {
        lock (_writeLock)
        {
            bool any = false;
            while (_pending.TryDequeue(out var phase))
            {
                _document.Phases.Add(phase);
                any = true;
            }
            if (!any) return;

            try
            {
                var json = JsonSerializer.Serialize(_document, JsonOptions);
                File.WriteAllText(TempPath, json);
                File.Move(TempPath, OutputPath, true);
            }
            catch (Exception ex)
            {
                LogThrottle.Warn("dumper-write", "RuntimeDumper write: " + ex.GetType().Name + ": " + ex.Message);
            }
        }
    }

    // Aufruf aus Poller.OnDestroy() auf dem Main-Thread.
    public void Dispose()
    {
        if (_disposed) return;

        try
        {
            if (_runActive)
            {
                var end = NewPhase("session_end", Time.unscaledTime, NetworkManager.Singleton);
                end.RunEndReason = Protocol.Unavailable;
                Emit(end);
            }
        }
        catch (Exception ex)
        {
            LogThrottle.Warn("dumper-dispose", "RuntimeDumper.Dispose: " + ex.GetType().Name + ": " + ex.Message);
        }

        _disposed = true;
        _cts.Cancel();
        try { _writer.Wait(WriterShutdownTimeoutMs); }
        catch (Exception) { /* Abbruch des Writers ist hier erwartet */ }
        FlushPending();
        _cts.Dispose();
        _signal.Dispose();
    }

    // ---------------------------------------------------------------- Hilfen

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

    // Kopiert einen Vector3 in ein flaches DTO. Es werden nur die Komponenten gelesen.
    private static RuntimeDump.Vec3Info ToVec3(Vector3 v)
    {
        return new RuntimeDump.Vec3Info { X = v.x, Y = v.y, Z = v.z };
    }
}

// ---------------------------------------------------------------- DTOs (JSON-Output)

public sealed class RuntimeDumpDocument
{
    [JsonPropertyName("schemaVersion")] public int SchemaVersion { get; set; }
    [JsonPropertyName("gameVersion")] public string GameVersion { get; set; }
    [JsonPropertyName("pluginVersion")] public string PluginVersion { get; set; }
    [JsonPropertyName("sessionStartedAtMs")] public long SessionStartedAtMs { get; set; }
    [JsonPropertyName("enums")] public Dictionary<string, Dictionary<string, long>> Enums { get; set; }
    [JsonPropertyName("phases")] public List<DumpPhase> Phases { get; set; } = new List<DumpPhase>();
}

public sealed class DumpPhase
{
    [JsonPropertyName("phase")] public string Phase { get; set; }
    [JsonPropertyName("seq")] public long Seq { get; set; }
    [JsonPropertyName("runIndex")] public int RunIndex { get; set; }
    [JsonPropertyName("capturedAtMs")] public long CapturedAtMs { get; set; }
    [JsonPropertyName("sessionTimeSeconds")] public float SessionTimeSeconds { get; set; }
    [JsonPropertyName("isListening")] public bool IsListening { get; set; }
    [JsonPropertyName("isHost")] public bool? IsHost { get; set; }
    [JsonPropertyName("runManager")] public RuntimeDump.RunManagerInfo RunManager { get; set; }
    [JsonPropertyName("partyLevel")] public RuntimeDump.PartyLevelInfo PartyLevel { get; set; }
    [JsonPropertyName("players")] public List<RuntimeDump.PlayerInfo> Players { get; set; }
    [JsonPropertyName("store")] public RuntimeDump.StoreInfo Store { get; set; }
    [JsonPropertyName("runEndReason")] public object RunEndReason { get; set; }
    [JsonPropertyName("localPlayer")] public RuntimeDump.LocalPlayerInfo LocalPlayerState { get; set; }
    [JsonPropertyName("challengeConfigurations")] public List<RuntimeDump.ChallengeConfigInfo> ChallengeConfigurations { get; set; }
}

public static class RuntimeDump
{
    public sealed class LocalPlayerInfo
    {
        [JsonPropertyName("isInitialized")] public bool? IsInitialized { get; set; }
        [JsonPropertyName("selectedCharacter")] public string SelectedCharacter { get; set; }
        [JsonPropertyName("infusedElements")] public List<string> InfusedElements { get; set; }
        [JsonPropertyName("totalCollectedArtifacts")] public int? TotalCollectedArtifacts { get; set; }
        [JsonPropertyName("attemptedRunsCount")] public int? AttemptedRunsCount { get; set; }
        [JsonPropertyName("challenges")] public ChallengeStateInfo Challenges { get; set; }
    }

    public sealed class ChallengeStateInfo
    {
        [JsonPropertyName("totalChallengeAmount")] public int? TotalChallengeAmount { get; set; }
        [JsonPropertyName("progress")] public List<ChallengeProgressInfo> Progress { get; set; }
    }

    public sealed class ChallengeProgressInfo
    {
        [JsonPropertyName("id")] public string Id { get; set; }
        [JsonPropertyName("value")] public int? Value { get; set; }
        [JsonPropertyName("isCompleted")] public bool? IsCompleted { get; set; }
        [JsonPropertyName("getProgressResult")] public float? GetProgressResult { get; set; }
        [JsonPropertyName("isCompletedResult")] public bool? IsCompletedResult { get; set; }
    }

    public sealed class ChallengeConfigInfo
    {
        [JsonPropertyName("key")] public string Key { get; set; }
        [JsonPropertyName("assetName")] public string AssetName { get; set; }
        [JsonPropertyName("id")] public string Id { get; set; }
        [JsonPropertyName("type")] public string Type { get; set; }
        [JsonPropertyName("category")] public string Category { get; set; }
        [JsonPropertyName("targetValue")] public int? TargetValue { get; set; }
        [JsonPropertyName("getTargetValueResult")] public float? GetTargetValueResult { get; set; }
        [JsonPropertyName("isBinaryChallenge")] public bool? IsBinaryChallenge { get; set; }
        [JsonPropertyName("order")] public int? Order { get; set; }
        [JsonPropertyName("disabled")] public bool? Disabled { get; set; }
    }

    public sealed class RunManagerInfo
    {
        [JsonPropertyName("runHasStarted")] public bool RunHasStarted { get; set; }
        [JsonPropertyName("currentRunTimeSeconds")] public float? CurrentRunTimeSeconds { get; set; }
        [JsonPropertyName("currentWave")] public int? CurrentWave { get; set; }
        [JsonPropertyName("cycleNumber")] public int? CycleNumber { get; set; }
        [JsonPropertyName("highestStrongerEnemiesCurseStacks")] public int? HighestStrongerEnemiesCurseStacks { get; set; }
    }

    public sealed class PartyLevelInfo
    {
        [JsonPropertyName("level")] public int? Level { get; set; }
        [JsonPropertyName("currentExperience")] public float? CurrentExperience { get; set; }
    }

    public sealed class StoreInfo
    {
        [JsonPropertyName("isShopPanelActive")] public bool IsShopPanelActive { get; set; }
        [JsonPropertyName("currentStoreType")] public string CurrentStoreType { get; set; }
        [JsonPropertyName("hasPlayersLeftToChoose")] public bool? HasPlayersLeftToChoose { get; set; }
        [JsonPropertyName("playersLeftToChooseCount")] public int? PlayersLeftToChooseCount { get; set; }
        [JsonPropertyName("playersWhoHaveMadeAChoiceCount")] public int? PlayersWhoHaveMadeAChoiceCount { get; set; }
        [JsonPropertyName("hasUsedRerollThisStore")] public bool? HasUsedRerollThisStore { get; set; }
        [JsonPropertyName("hasRerollFinalUpgrade")] public bool? HasRerollFinalUpgrade { get; set; }
        [JsonPropertyName("rerollsRemaining")] public object RerollsRemaining { get; set; }
        [JsonPropertyName("rerollerCanReroll")] public bool? RerollerCanReroll { get; set; }
        [JsonPropertyName("rerollerRerollsAvailable")] public bool? RerollerRerollsAvailable { get; set; }
        [JsonPropertyName("rerollerInfoParameter")] public string RerollerInfoParameter { get; set; }
        [JsonPropertyName("rerollerInfoTerm")] public string RerollerInfoTerm { get; set; }
        [JsonPropertyName("itemsCurrentlyInStore")] public List<StoreItemInfo> ItemsCurrentlyInStore { get; set; }
    }

    public sealed class StoreItemInfo
    {
        [JsonPropertyName("typeName")] public string TypeName { get; set; }
        [JsonPropertyName("titleEntry")] public string TitleEntry { get; set; }
        [JsonPropertyName("descriptionEntry")] public string DescriptionEntry { get; set; }
        [JsonPropertyName("banCost")] public int? BanCost { get; set; }
        [JsonPropertyName("pinCost")] public int? PinCost { get; set; }
        [JsonPropertyName("stat")] public string Stat { get; set; }
        [JsonPropertyName("value")] public float? Value { get; set; }
        [JsonPropertyName("rarity")] public string Rarity { get; set; }
        [JsonPropertyName("statLimitForOffer")] public float? StatLimitForOffer { get; set; }
        [JsonPropertyName("spellConfiguration")] public string SpellConfiguration { get; set; }
        [JsonPropertyName("element")] public string Element { get; set; }
        [JsonPropertyName("variantDataName")] public string VariantDataName { get; set; }
        [JsonPropertyName("spellVariant")] public string SpellVariant { get; set; }
        [JsonPropertyName("repeatAmount")] public int? RepeatAmount { get; set; }
        [JsonPropertyName("staticStatModifierCount")] public int? StaticStatModifierCount { get; set; }
        [JsonPropertyName("dynamicStatModifierParameters")] public List<float> DynamicStatModifierParameters { get; set; }
        [JsonPropertyName("artifactDataName")] public string ArtifactDataName { get; set; }
    }

    public sealed class PlayerInfo
    {
        [JsonPropertyName("clientId")] public ulong ClientId { get; set; }
        [JsonPropertyName("status")] public string Status { get; set; }
        [JsonPropertyName("displayName")] public string DisplayName { get; set; }
        [JsonPropertyName("revivesPerformed")] public int? RevivesPerformed { get; set; }
        [JsonPropertyName("isLocalPlayer")] public bool IsLocalPlayer { get; set; }
        [JsonPropertyName("maxHp")] public float? MaxHp { get; set; }
        [JsonPropertyName("currentHp")] public float? CurrentHp { get; set; }
        // GameplayPlayerIdentity.CurrentPlayerPosition als Vec3Info, sonst {"status":"unavailable"}.
        [JsonPropertyName("position")] public object Position { get; set; } = Protocol.Unavailable;
    }

    public sealed class Vec3Info
    {
        [JsonPropertyName("x")] public float X { get; set; }
        [JsonPropertyName("y")] public float Y { get; set; }
        [JsonPropertyName("z")] public float Z { get; set; }
    }
}