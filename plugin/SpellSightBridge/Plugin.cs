using BepInEx;
using HarmonyLib;
using BepInEx.Logging;
using BepInEx.Unity.IL2CPP;
using Il2CppInterop.Runtime.Injection;
using UnityEngine;

namespace SpellSightBridge;

[BepInPlugin(GUID, NAME, VERSION)]
public class Plugin : BasePlugin
{
    public const string GUID = "com.spellsight.bridge";
    public const string NAME = "SpellSight Bridge";
    public const string VERSION = "1.0.0";

    internal static new ManualLogSource Log = null;

    public override void Load()
    {
        Log = base.Log;
        Log.LogInfo(NAME + " v" + VERSION + " wird geladen...");

        ClassInjector.RegisterTypeInIl2Cpp<Poller>();

        var go = new GameObject("SpellSightBridge_Poller");
        UnityEngine.Object.DontDestroyOnLoad(go);
        go.hideFlags = HideFlags.HideAndDontSave;
        go.AddComponent<Poller>();

        // Nur lesender Postfix. Schlägt das Patchen fehl, läuft der Rest weiter und endReason bleibt aus.
        try
        {
            new Harmony(GUID).CreateClassProcessor(typeof(EndHook)).Patch();
            Log.LogInfo("Lesender Hook aktiv: GameplayEndManager.HandleEnd (Postfix).");
        }
        catch (Exception ex)
        {
            Log.LogWarning("Hook auf GameplayEndManager.HandleEnd fehlgeschlagen, endReason bleibt aus: " + ex.GetType().Name + ": " + ex.Message);
        }

        Log.LogInfo(NAME + " geladen. Bridge-Poller aktiv.");
    }
}