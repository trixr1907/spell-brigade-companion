using System;
using System.Collections;
using System.Collections.Generic;
using System.Reflection;

namespace SpellSightBridge;

public sealed class StateReader
{
    private static readonly string[] ManagerTypeNames =
    {
        "RunManager",
        "GameplayPlayerManager",
        "PhaseManager",
        "PartyLevelManager",
        "StoreManager",
        "ArtifactManager",
        "ImprovementsManager",
        "ChallengeManager",
        "SessionManager",
        "SpellEquipper",
        "SpellInfusionsTracker",
        "SpellImprovementsTracker",
        "PlayerConfiguration",
        "WorldConfiguration",
        "SpellConfigurationRepository",
        "GameplayEndManager",
        "ReviveManager",
    };

    private readonly Dictionary<string, Type?> _typeCache = new();

    // ----------------------------------------------------------------
    // Discovery
    // ----------------------------------------------------------------

    public void DiscoverAndLog()
    {
        Plugin.Log.LogInfo("=== SpellSight StateReader: Discovery ===");

        foreach (var name in ManagerTypeNames)
        {
            var type = GetType(name);
            if (type == null)
            {
                Plugin.Log.LogWarning("  " + name + ": Typ nicht gefunden");
                continue;
            }

            var instance = FindStaticInstance(type);
            if (instance == null)
            {
                Plugin.Log.LogInfo("  " + name + ": Keine Instanz (normal im Hauptmenue)");
                LogStaticMembers(type, "    ");
                continue;
            }

            Plugin.Log.LogInfo("  " + name + ": Instanz gefunden");
            LogInstanceMembers(type, instance, "    ");
        }

        Plugin.Log.LogInfo("=== Discovery abgeschlossen ===");
    }

    private static void LogInstanceMembers(Type type, object instance, string indent)
    {
        foreach (var prop in type.GetProperties(BindingFlags.Public | BindingFlags.Instance))
        {
            string val;
            try
            {
                var raw = prop.GetValue(instance);
                val = raw?.ToString() ?? "<null>";
                if (val.Length > 120) val = val.Substring(0, 120) + "...";
            }
            catch (Exception ex)
            {
                val = "<" + ex.GetType().Name + ">";
            }
            Plugin.Log.LogInfo(indent + "prop " + prop.PropertyType.Name + " " + prop.Name + " = " + val);
        }

        foreach (var field in type.GetFields(BindingFlags.Public | BindingFlags.Instance))
        {
            string val;
            try
            {
                var raw = field.GetValue(instance);
                val = raw?.ToString() ?? "<null>";
                if (val.Length > 120) val = val.Substring(0, 120) + "...";
            }
            catch (Exception ex)
            {
                val = "<" + ex.GetType().Name + ">";
            }
            Plugin.Log.LogInfo(indent + "field " + field.FieldType.Name + " " + field.Name + " = " + val);
        }
    }

    private static void LogStaticMembers(Type type, string indent)
    {
        foreach (var prop in type.GetProperties(BindingFlags.Public | BindingFlags.Static))
        {
            string val;
            try
            {
                var raw = prop.GetValue(null);
                val = raw?.ToString() ?? "<null>";
                if (val.Length > 120) val = val.Substring(0, 120) + "...";
            }
            catch (Exception ex)
            {
                val = "<" + ex.GetType().Name + ">";
            }
            Plugin.Log.LogInfo(indent + "static " + prop.PropertyType.Name + " " + prop.Name + " = " + val);
        }
    }

    // ----------------------------------------------------------------
    // Statuslesen
    // ----------------------------------------------------------------

    public string? ReadJson()
    {
        var state = new GameState();

        var runMgr = GetInstance("RunManager");
        if (runMgr != null)
        {
            state.InRun = ReadBool(runMgr, "IsInRun", "InRun", "isInRun") ?? false;
        }

        var phaseMgr = GetInstance("PhaseManager");
        if (phaseMgr != null)
        {
            state.Phase = ReadString(phaseMgr, "CurrentPhase", "Phase", "phase", "CurrentPhaseName");
        }

        var partyMgr = GetInstance("PartyLevelManager");
        if (partyMgr != null)
        {
            state.PartyLevel = ReadInt(partyMgr, "Level", "CurrentLevel", "PartyLevel", "level") ?? 0;
        }

        var playerCfg = GetInstance("PlayerConfiguration");
        if (playerCfg != null)
        {
            state.Wizard = ReadString(playerCfg, "WizardType", "Wizard", "Character",
                                       "CharacterType", "SelectedWizard", "WizardId", "wizard");
            state.Outfit = ReadInt(playerCfg, "Outfit", "OutfitIndex", "outfit", "SkinIndex") ?? 0;
        }

        var gpMgr = GetInstance("GameplayPlayerManager");
        if (gpMgr != null)
        {
            if (state.Wizard == null)
                state.Wizard = ReadString(gpMgr, "WizardType", "Wizard", "Character");
            state.PlayerCount = ReadInt(gpMgr, "PlayerCount", "NumberOfPlayers", "playerCount") ?? 1;
        }

        var worldCfg = GetInstance("WorldConfiguration");
        if (worldCfg != null)
        {
            state.Realm = ReadString(worldCfg, "Realm", "RealmType", "CurrentRealm",
                                      "realm", "World", "WorldType");
        }

        var equip = GetInstance("SpellEquipper");
        if (equip != null)
        {
            state.Spells = ReadSpells(equip);
        }

        var infTracker = GetInstance("SpellInfusionsTracker");
        if (infTracker != null)
        {
            state.Elements = ReadElements(infTracker);
        }

        if (!state.InRun && state.Wizard == null) return null;

        return state.ToJson();
    }

    // ----------------------------------------------------------------
    // Instanz-Suche
    // ----------------------------------------------------------------

    private object? GetInstance(string typeName)
    {
        var type = GetType(typeName);
        if (type == null) return null;
        return FindStaticInstance(type);
    }

    private Type? GetType(string name)
    {
        if (_typeCache.TryGetValue(name, out var cached)) return cached;

        Type? found = null;
        foreach (var asm in AppDomain.CurrentDomain.GetAssemblies())
        {
            found = asm.GetType(name, throwOnError: false);
            if (found != null) break;
        }
        _typeCache[name] = found;
        return found;
    }

    private static object? FindStaticInstance(Type type)
    {
        string[] propNames = { "Instance", "instance", "Singleton", "singleton" };
        foreach (var propName in propNames)
        {
            var prop = type.GetProperty(propName, BindingFlags.Public | BindingFlags.Static);
            if (prop != null)
            {
                try
                {
                    var val = prop.GetValue(null);
                    if (val != null) return val;
                }
                catch { /* weiter */ }
            }
        }

        string[] fieldNames = { "instance", "s_Instance", "_Instance", "Instance", "Singleton" };
        foreach (var fieldName in fieldNames)
        {
            var field = type.GetField(fieldName, BindingFlags.Static | BindingFlags.NonPublic | BindingFlags.Public);
            if (field != null)
            {
                try
                {
                    var val = field.GetValue(null);
                    if (val != null) return val;
                }
                catch { /* weiter */ }
            }
        }

        return null;
    }

    // ----------------------------------------------------------------
    // Generische Property-Leser
    // ----------------------------------------------------------------

    private static bool? ReadBool(object obj, params string[] names)
    {
        var type = obj.GetType();
        foreach (var name in names)
        {
            try
            {
                var prop = type.GetProperty(name, BindingFlags.Public | BindingFlags.Instance);
                if (prop != null && prop.PropertyType == typeof(bool))
                    return (bool)prop.GetValue(obj)!;

                var field = type.GetField(name, BindingFlags.Public | BindingFlags.Instance);
                if (field != null && field.FieldType == typeof(bool))
                    return (bool)field.GetValue(obj)!;
            }
            catch { /* weiter */ }
        }
        return null;
    }

    private static int? ReadInt(object obj, params string[] names)
    {
        var type = obj.GetType();
        foreach (var name in names)
        {
            try
            {
                var prop = type.GetProperty(name, BindingFlags.Public | BindingFlags.Instance);
                if (prop != null)
                {
                    var val = prop.GetValue(obj);
                    if (val is int i) return i;
                    if (val != null) return Convert.ToInt32(val);
                }

                var field = type.GetField(name, BindingFlags.Public | BindingFlags.Instance);
                if (field != null)
                {
                    var val = field.GetValue(obj);
                    if (val is int i) return i;
                    if (val != null) return Convert.ToInt32(val);
                }
            }
            catch { /* weiter */ }
        }
        return null;
    }

    private static string? ReadString(object obj, params string[] names)
    {
        var type = obj.GetType();
        foreach (var name in names)
        {
            try
            {
                var prop = type.GetProperty(name, BindingFlags.Public | BindingFlags.Instance);
                if (prop != null)
                {
                    var val = prop.GetValue(obj);
                    if (val != null) return val.ToString();
                }

                var field = type.GetField(name, BindingFlags.Public | BindingFlags.Instance);
                if (field != null)
                {
                    var val = field.GetValue(obj);
                    if (val != null) return val.ToString();
                }
            }
            catch { /* weiter */ }
        }
        return null;
    }

    // ----------------------------------------------------------------
    // Spell-/Element-Leser
    // ----------------------------------------------------------------

    private static SpellState[] ReadSpells(object equip)
    {
        var spells = new List<SpellState>();
        var type = equip.GetType();

        string[] propNames = { "Slots", "EquippedSpells", "Spells", "SpellSlots", "slots" };
        foreach (var propName in propNames)
        {
            try
            {
                var prop = type.GetProperty(propName, BindingFlags.Public | BindingFlags.Instance);
                if (prop == null) continue;

                var val = prop.GetValue(equip);
                if (val is IEnumerable enumerable)
                {
                    int slot = 0;
                    foreach (var item in enumerable)
                    {
                        if (item == null) { slot++; continue; }
                        var itemType = item.GetType();

                        var innerType = ReadString(item, "SpellType", "Spell", "SpellData",
                                                    "Type", "Name") ?? itemType.Name;
                        var innerName = ReadString(item, "Name", "DisplayName", "SpellName");
                        var level = ReadInt(item, "Level", "SpellLevel", "level") ?? 0;

                        spells.Add(new SpellState
                        {
                            Slot = slot,
                            TypeName = innerType,
                            Name = innerName,
                            Level = level,
                        });
                        slot++;
                    }
                    if (spells.Count > 0) return spells.ToArray();
                }
            }
            catch { /* weiter */ }
        }

        return spells.ToArray();
    }

    private static ElementState[] ReadElements(object tracker)
    {
        var elements = new List<ElementState>();
        var type = tracker.GetType();

        string[] propNames = { "Infusions", "Elements", "SlotInfusions",
                                "TrackedInfusions", "infusions" };
        foreach (var propName in propNames)
        {
            try
            {
                var prop = type.GetProperty(propName, BindingFlags.Public | BindingFlags.Instance);
                if (prop == null) continue;

                var val = prop.GetValue(tracker);
                if (val is IEnumerable enumerable)
                {
                    int slot = 0;
                    foreach (var item in enumerable)
                    {
                        if (item == null) { slot++; continue; }

                        var primary = ReadString(item, "Element", "Primary", "ElementType",
                                                  "PrimaryElement", "Element1", "First");
                        var secondary = ReadString(item, "Secondary", "SecondaryElement",
                                                    "Element2", "Second");

                        elements.Add(new ElementState
                        {
                            Slot = slot,
                            Primary = primary,
                            Secondary = secondary,
                        });
                        slot++;
                    }
                    if (elements.Count > 0) return elements.ToArray();
                }
            }
            catch { /* weiter */ }
        }

        return elements.ToArray();
    }
}