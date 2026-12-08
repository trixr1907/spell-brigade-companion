using System;
using System.Collections.Generic;
using HarmonyLib;

namespace SpellSightBridge;

// Flacher Radar-Eintrag. Wird auf dem Main-Thread erzeugt und im Hintergrund kodiert.
// Achsen: Vec2 { x = pos.x, y = pos.z } (21 Proben im Runtime-Dump, y immer 0).
public sealed class RawEntity
{
    public string Id { get; set; }
    public string Kind { get; set; }
    public float X { get; set; }
    public float Y { get; set; }
    public double? HpFraction { get; set; }
}

// Liest Radar-Objekte aus Instanzen, die lesende Spawn-Postfixe registriert haben.
// FindObjectsOfType ist im Interop-Dump nicht belegt, deshalb keine Suche pro Frame.
// Alle Zugriffe laufen auf dem Unity-Main-Thread (Harmony-Postfixe und Poller).
internal static class EntityReader
{
    // Schutz gegen unbegrenztes Wachstum, falls ein Despawn-Hook nicht feuert.
    private const int MaxTracked = 256;

    private static readonly List<HealthPickup> HealthPickups = new();
    private static readonly List<MagnetPickup> MagnetPickups = new();
    private static readonly List<EndBossObjective> BossObjectives = new();
    private static readonly List<ArtifactChestWithPickup> ArtifactChests = new();

    // Eigene Obergrenze fuer das Radar (nicht aus dem Dump): nur die naechsten Gegner zu den Spielern.
    private const int MaxEnemies = 64;

    internal static bool PickupHooksActive { get; set; }
    internal static bool BossHooksActive { get; set; }
    internal static bool ArtifactHooksActive { get; set; }

    // Enemy.AllEnemies ist ein statischer Getter (Interop-Dump Zeile 18555), dafuer ist kein Hook noetig.
    internal static bool EnemiesActive { get; set; } = true;

    internal static void TrackHealthPickup(HealthPickup instance) => Track(HealthPickups, instance);
    internal static void UntrackHealthPickup(HealthPickup instance) => Untrack(HealthPickups, instance);
    internal static void TrackMagnetPickup(MagnetPickup instance) => Track(MagnetPickups, instance);
    internal static void UntrackMagnetPickup(MagnetPickup instance) => Untrack(MagnetPickups, instance);
    internal static void TrackBoss(EndBossObjective instance) => Track(BossObjectives, instance);
    internal static void TrackArtifactChest(ArtifactChestWithPickup instance) => Track(ArtifactChests, instance);
    internal static void UntrackArtifactChest(ArtifactChestWithPickup instance) => Untrack(ArtifactChests, instance);
    internal static void UntrackBoss(EndBossObjective instance) => Untrack(BossObjectives, instance);

    internal static void Read(RawSample sample)
    {
        var result = new List<RawEntity>();
        try
        {
            if (PickupHooksActive)
            {
                ReadHealthPickups(result);
                ReadMagnetPickups(result);
            }

            if (BossHooksActive)
            {
                ReadBosses(result);
            }

            if (ArtifactHooksActive)
            {
                ReadArtifactChests(result);
            }

            if (EnemiesActive)
            {
                ReadEnemies(result, sample.Players);
            }

            sample.Entities = result;
        }
        catch (Exception ex)
        {
            sample.EntitiesReadFailed = true;
            LogThrottle.Warn("entities", "EntityReader.Read: " + ex.GetType().Name + ": " + ex.Message);
        }
    }

    private static void ReadHealthPickups(List<RawEntity> result)
    {
        HealthPickups.RemoveAll(p => IsGoneOrPickedUp(p, () => p.hasBeenPickedUp));
        foreach (var p in HealthPickups)
        {
            try
            {
                var pos = p.GetPosition();
                AddEntity(result, "potion:" + p.NetworkObjectId, "potion", pos.x, pos.z, null);
            }
            catch (Exception ex)
            {
                LogThrottle.Warn("entity-health", "HealthPickup lesen: " + ex.GetType().Name + ": " + ex.Message);
            }
        }
    }

    private static void ReadMagnetPickups(List<RawEntity> result)
    {
        MagnetPickups.RemoveAll(p => IsGoneOrPickedUp(p, () => p.hasBeenPickedUp));
        foreach (var p in MagnetPickups)
        {
            try
            {
                var pos = p.GetPosition();
                AddEntity(result, "magnet:" + p.NetworkObjectId, "magnet", pos.x, pos.z, null);
            }
            catch (Exception ex)
            {
                LogThrottle.Warn("entity-magnet", "MagnetPickup lesen: " + ex.GetType().Name + ": " + ex.Message);
            }
        }
    }

    // Boss nur ueber EndBossObjective.bossHealthContainer. EnemyType kennt keinen Boss-Wert.
    private static void ReadBosses(List<RawEntity> result)
    {
        BossObjectives.RemoveAll(o => IsGoneOrPickedUp(o, null));
        foreach (var objective in BossObjectives)
        {
            try
            {
                var container = objective.bossHealthContainer;
                if (container == null) continue;

                var pos = container.transform.position;
                double? fraction = null;
                float max = container.MaxHealth;
                float current = container.CurrentHealth;
                if (max > 0f && IsFinite(max) && IsFinite(current))
                {
                    fraction = Math.Clamp(current / (double)max, 0.0, 1.0);
                }

                AddEntity(result, "boss:" + container.NetworkObjectId, "boss", pos.x, pos.z, fraction);
            }
            catch (Exception ex)
            {
                LogThrottle.Warn("entity-boss", "EndBossObjective lesen: " + ex.GetType().Name + ": " + ex.Message);
            }
        }
    }

    private static void AddEntity(List<RawEntity> result, string id, string kind, float x, float y, double? hpFraction)
    {
        if (!IsFinite(x) || !IsFinite(y)) return;
        result.Add(new RawEntity { Id = id, Kind = kind, X = x, Y = y, HpFraction = hpFraction });
    }

    private static bool IsFinite(float value) => !float.IsNaN(value) && !float.IsInfinity(value);

    // Entfernt zerstoerte, eingesammelte oder nicht mehr lesbare Instanzen.
    private static bool IsGoneOrPickedUp(UnityEngine.Object instance, Func<bool> pickedUp)
    {
        try
        {
            if (instance == null) return true;
            return pickedUp != null && pickedUp();
        }
        catch
        {
            return true;
        }
    }

    private static void ReadArtifactChests(List<RawEntity> result)
    {
        ArtifactChests.RemoveAll(c => IsGoneOrPickedUp(c, () => c.hasBeenPickedUp));
        foreach (var c in ArtifactChests)
        {
            try
            {
                var t = c.Transform;
                if (t == null) continue;
                var pos = t.position;
                AddEntity(result, "artifact:" + c.NetworkObjectId, "artifact", pos.x, pos.z, null);
            }
            catch (Exception ex)
            {
                LogThrottle.Warn("entity-artifact", "ArtifactChestWithPickup: " + ex.GetType().Name + ": " + ex.Message);
            }
        }
    }

    // Liest Enemy.AllEnemies nur lesend. Bei mehr als MaxEnemies werden die Gegner mit dem
    // kleinsten Abstand zum naechsten Spieler gesendet; ohne Spielerpositionen die ersten MaxEnemies.
    private static void ReadEnemies(List<RawEntity> result, List<RawPlayer> players)
    {
        var all = Enemy.AllEnemies;
        if (all == null) return;

        var candidates = new List<(string Id, float X, float Y, float Dist)>();
        int count = all.Count;
        for (int i = 0; i < count; i++)
        {
            try
            {
                var e = all[i];
                if (e == null) continue;
                var pos = e.transform.position;
                if (!float.IsFinite(pos.x) || !float.IsFinite(pos.z)) continue;
                candidates.Add(("enemy:" + e.NetworkObjectId, pos.x, pos.z, NearestPlayerDistanceSq(pos.x, pos.z, players)));
            }
            catch (Exception ex)
            {
                LogThrottle.Warn("entity-enemy", "Enemy: " + ex.GetType().Name + ": " + ex.Message);
            }
        }

        if (candidates.Count > MaxEnemies)
        {
            candidates.Sort((a, b) => a.Dist.CompareTo(b.Dist));
        }

        int take = Math.Min(candidates.Count, MaxEnemies);
        for (int i = 0; i < take; i++)
        {
            var c = candidates[i];
            AddEntity(result, c.Id, "enemy", c.X, c.Y, null);
        }
    }

    private static float NearestPlayerDistanceSq(float x, float y, List<RawPlayer> players)
    {
        if (players == null) return 0f;
        float best = float.MaxValue;
        foreach (var p in players)
        {
            if (p == null || !p.PosX.HasValue || !p.PosY.HasValue) continue;
            float dx = p.PosX.Value - x;
            float dy = p.PosY.Value - y;
            float d = dx * dx + dy * dy;
            if (d < best) best = d;
        }
        return best == float.MaxValue ? 0f : best;
    }

    private static void Track<T>(List<T> list, T instance) where T : UnityEngine.Object
    {
        if (instance == null) return;
        var ptr = instance.Pointer;
        foreach (var existing in list)
        {
            if (SafePointer(existing) == ptr) return;
        }

        if (list.Count >= MaxTracked)
        {
            list.RemoveAll(x => IsGoneOrPickedUp(x, null));
            if (list.Count >= MaxTracked)
            {
                LogThrottle.Warn("entity-cap", "EntityReader: Obergrenze " + MaxTracked + " erreicht, " + typeof(T).Name + " wird ignoriert.");
                return;
            }
        }

        list.Add(instance);
    }

    private static void Untrack<T>(List<T> list, T instance) where T : UnityEngine.Object
    {
        if (instance == null) return;
        var ptr = instance.Pointer;
        list.RemoveAll(x => SafePointer(x) == ptr);
    }

    private static IntPtr SafePointer(UnityEngine.Object instance)
    {
        try
        {
            return instance == null ? IntPtr.Zero : instance.Pointer;
        }
        catch
        {
            return IntPtr.Zero;
        }
    }
}

// Lesende Postfixe: Sie merken sich nur die Instanz, am Spielobjekt wird nichts geschrieben.
[HarmonyPatch(typeof(HealthPickup), nameof(HealthPickup.OnNetworkSpawn))]
internal static class HealthPickupSpawnHook
{
    private static void Postfix(HealthPickup __instance)
    {
        try { EntityReader.TrackHealthPickup(__instance); }
        catch (Exception ex) { LogThrottle.Warn("hook-health-spawn", "HealthPickup.OnNetworkSpawn: " + ex.GetType().Name + ": " + ex.Message); }
    }
}

[HarmonyPatch(typeof(HealthPickup), nameof(HealthPickup.OnNetworkDespawn))]
internal static class HealthPickupDespawnHook
{
    private static void Postfix(HealthPickup __instance)
    {
        try { EntityReader.UntrackHealthPickup(__instance); }
        catch (Exception ex) { LogThrottle.Warn("hook-health-despawn", "HealthPickup.OnNetworkDespawn: " + ex.GetType().Name + ": " + ex.Message); }
    }
}

[HarmonyPatch(typeof(MagnetPickup), nameof(MagnetPickup.OnNetworkSpawn))]
internal static class MagnetPickupSpawnHook
{
    private static void Postfix(MagnetPickup __instance)
    {
        try { EntityReader.TrackMagnetPickup(__instance); }
        catch (Exception ex) { LogThrottle.Warn("hook-magnet-spawn", "MagnetPickup.OnNetworkSpawn: " + ex.GetType().Name + ": " + ex.Message); }
    }
}

[HarmonyPatch(typeof(MagnetPickup), nameof(MagnetPickup.OnNetworkDespawn))]
internal static class MagnetPickupDespawnHook
{
    private static void Postfix(MagnetPickup __instance)
    {
        try { EntityReader.UntrackMagnetPickup(__instance); }
        catch (Exception ex) { LogThrottle.Warn("hook-magnet-despawn", "MagnetPickup.OnNetworkDespawn: " + ex.GetType().Name + ": " + ex.Message); }
    }
}

[HarmonyPatch(typeof(EndBossObjective), nameof(EndBossObjective.OnNetworkSpawn))]
internal static class BossObjectiveSpawnHook
{
    private static void Postfix(EndBossObjective __instance)
    {
        try { EntityReader.TrackBoss(__instance); }
        catch (Exception ex) { LogThrottle.Warn("hook-boss-spawn", "EndBossObjective.OnNetworkSpawn: " + ex.GetType().Name + ": " + ex.Message); }
    }
}

[HarmonyPatch(typeof(EndBossObjective), nameof(EndBossObjective.OnDestroy))]
internal static class BossObjectiveDestroyHook
{
    private static void Postfix(EndBossObjective __instance)
    {
        try { EntityReader.UntrackBoss(__instance); }
        catch (Exception ex) { LogThrottle.Warn("hook-boss-destroy", "EndBossObjective.OnDestroy: " + ex.GetType().Name + ": " + ex.Message); }
    }
}

[HarmonyPatch(typeof(ArtifactChestWithPickup), nameof(ArtifactChestWithPickup.OnNetworkSpawn))]
internal static class ArtifactChestSpawnHook
{
    private static void Postfix(ArtifactChestWithPickup __instance)
    {
        try { EntityReader.TrackArtifactChest(__instance); }
        catch (Exception ex) { LogThrottle.Warn("hook-artifact-spawn", "ArtifactChestWithPickup.OnNetworkSpawn: " + ex.GetType().Name + ": " + ex.Message); }
    }
}

[HarmonyPatch(typeof(ArtifactChestWithPickup), nameof(ArtifactChestWithPickup.OnNetworkDespawn))]
internal static class ArtifactChestDespawnHook
{
    private static void Postfix(ArtifactChestWithPickup __instance)
    {
        try { EntityReader.UntrackArtifactChest(__instance); }
        catch (Exception ex) { LogThrottle.Warn("hook-artifact-despawn", "ArtifactChestWithPickup.OnNetworkDespawn: " + ex.GetType().Name + ": " + ex.Message); }
    }
}