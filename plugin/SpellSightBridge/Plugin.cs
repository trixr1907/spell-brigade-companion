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

        // Lesende Postfixe fuer combat_event. Jeder Hook wird einzeln gepatcht, ein Fehlschlag laesst den Rest laufen.
        CombatHook.EnemyHookActive = TryPatch(typeof(EnemyDamageHook), "EnemyHealthContainer.TakeDamage");
        CombatHook.PlayerHookActive = TryPatch(typeof(PlayerDamageHook), "PlayerHealthContainer.TakeDamage");

        // Lesende Spawn-/Despawn-Postfixe fuer tick_delta. Ohne beide Haelften bleibt die jeweilige Quelle aus.
        bool healthPickups = TryPatch(typeof(HealthPickupSpawnHook), "HealthPickup.OnNetworkSpawn")
            && TryPatch(typeof(HealthPickupDespawnHook), "HealthPickup.OnNetworkDespawn");
        bool magnetPickups = TryPatch(typeof(MagnetPickupSpawnHook), "MagnetPickup.OnNetworkSpawn")
            && TryPatch(typeof(MagnetPickupDespawnHook), "MagnetPickup.OnNetworkDespawn");
        EntityReader.PickupHooksActive = healthPickups && magnetPickups;
        EntityReader.BossHooksActive = TryPatch(typeof(BossObjectiveSpawnHook), "EndBossObjective.OnNetworkSpawn")
            && TryPatch(typeof(BossObjectiveDestroyHook), "EndBossObjective.OnDestroy");
        EntityReader.ArtifactHooksActive = TryPatch(typeof(ArtifactChestSpawnHook), "ArtifactChestWithPickup.OnNetworkSpawn")
            && TryPatch(typeof(ArtifactChestDespawnHook), "ArtifactChestWithPickup.OnNetworkDespawn");

        Log.LogInfo(NAME + " geladen. Bridge-Poller aktiv.");
    }

    private static bool TryPatch(Type patchClass, string target)
    {
        try
        {
            new Harmony(GUID).CreateClassProcessor(patchClass).Patch();
            Log.LogInfo("Lesender Hook aktiv: " + target + " (Postfix).");
            return true;
        }
        catch (Exception ex)
        {
            Log.LogWarning("Hook auf " + target + " fehlgeschlagen: " + ex.GetType().Name + ": " + ex.Message);
            return false;
        }
    }
}