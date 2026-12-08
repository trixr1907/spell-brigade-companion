using System;
using System.Collections.Concurrent;
using System.Threading;
using HarmonyLib;

namespace SpellSightBridge;

// Flache Kopie eines Treffers. Erzeugt auf dem Main-Thread, kodiert im Hintergrundthread.
// Spell und Element sind null, wenn sie nicht gelesen werden konnten. Der Encoder sendet dann unavailable.
public sealed class RawCombatEvent
{
    public double T { get; set; }
    public string Kind { get; set; }
    public ulong SourceId { get; set; }
    public ulong? TargetId { get; set; }
    public float Amount { get; set; }
    public bool IsCrit { get; set; }
    public string Spell { get; set; }
    public string Element { get; set; }
}

// Gemeinsame Queue der lesenden Schadens-Postfixe (Main-Thread -> Hintergrundthread).
// Verifiziert in docs/il2cpp-mapping.md (Version 1.0.2.16727):
//   EnemyHealthContainer.TakeDamage(float amount, DamageInfo damageInfo, bool hitIsCritical)
//   PlayerHealthContainer.TakeDamage(float amount, DamageInfo damageSource, bool hitIsCritical)
//   PlayerDamageInfo.OwnerClientId, PlayerSpellDamageInfo.Spell, DamageInfo.Element, NetworkBehaviour.OwnerClientId
// amount ist der an TakeDamage uebergebene Wert (vor Ruestung/Immunitaet). Ob TakeDamage auf jedem
// Client oder nur auf dem Host laeuft, ist nicht belegt.
internal static class CombatHook
{
    private const int MaxQueued = 512;

    private static readonly ConcurrentQueue<RawCombatEvent> Queue = new();
    private static long _dropped;

    // Gesetzt in Plugin.Load, sobald der jeweilige Patch erfolgreich war.
    internal static volatile bool EnemyHookActive;
    internal static volatile bool PlayerHookActive;

    internal static long Dropped => Interlocked.Read(ref _dropped);

    internal static bool TryDequeue(out RawCombatEvent combat) => Queue.TryDequeue(out combat);

    // victimClientId ist null bei Gegnertreffern und die ClientId des getroffenen Spielers bei Spielertreffern.
    internal static void Record(float amount, DamageInfo info, bool isCrit, ulong? victimClientId)
    {
        if (info == null || float.IsNaN(amount) || float.IsInfinity(amount) || amount <= 0f)
        {
            return;
        }

        // Nur Spielerquellen haben eine ClientId. Gegner- und Umgebungsschaden hat keine sourceId laut Schema.
        // PlayerExplosionDamageInfo erbt von ExplosionDamageInfo (nicht von PlayerDamageInfo) und hat ein eigenes
        // OwnerClientId (verifiziert im Interop-Dump). Explosionen liefern kein Spell, spell bleibt dann unavailable.
        ulong source;
        var player = info.TryCast<PlayerDamageInfo>();
        if (player != null)
        {
            source = player.OwnerClientId;
        }
        else
        {
            var explosion = info.TryCast<PlayerExplosionDamageInfo>();
            if (explosion == null)
            {
                return;
            }

            source = explosion.OwnerClientId;
        }

        // Selbsttreffer sind kein Friendly Fire und zaehlen nicht als Schaden an Gegnern.
        if (victimClientId.HasValue && victimClientId.Value == source)
        {
            return;
        }

        string spell = null;
        var spellInfo = info.TryCast<PlayerSpellDamageInfo>();
        if (spellInfo != null)
        {
            spell = spellInfo.Spell.ToString();
        }

        var combat = new RawCombatEvent
        {
            T = BridgeClock.Now,
            Kind = victimClientId.HasValue ? "friendly_fire" : "damage",
            SourceId = source,
            TargetId = victimClientId,
            Amount = amount,
            IsCrit = isCrit,
            Spell = spell,
            Element = info.Element.ToString(),
        };

        Queue.Enqueue(combat);
        while (Queue.Count > MaxQueued && Queue.TryDequeue(out _))
        {
            Interlocked.Increment(ref _dropped);
        }
    }
}

// Lesender Postfix auf EnemyHealthContainer.TakeDamage. Bindung ueber __0..__2, weil die
// Parameternamen zwischen den HealthContainer-Klassen abweichen.
[HarmonyPatch(typeof(EnemyHealthContainer), nameof(EnemyHealthContainer.TakeDamage))]
internal static class EnemyDamageHook
{
    [HarmonyPostfix]
    private static void Postfix(float __0, DamageInfo __1, bool __2)
    {
        try
        {
            CombatHook.Record(__0, __1, __2, null);
        }
        catch (Exception ex)
        {
            LogThrottle.Warn("combat-enemy", "EnemyDamageHook.Postfix: " + ex.GetType().Name + ": " + ex.Message);
        }
    }
}

// Lesender Postfix auf PlayerHealthContainer.TakeDamage. Ein PlayerDamageInfo als Quelle bedeutet Friendly Fire.
[HarmonyPatch(typeof(PlayerHealthContainer), nameof(PlayerHealthContainer.TakeDamage))]
internal static class PlayerDamageHook
{
    [HarmonyPostfix]
    private static void Postfix(PlayerHealthContainer __instance, float __0, DamageInfo __1, bool __2)
    {
        try
        {
            if (__instance == null)
            {
                return;
            }

            CombatHook.Record(__0, __1, __2, __instance.OwnerClientId);
        }
        catch (Exception ex)
        {
            LogThrottle.Warn("combat-player", "PlayerDamageHook.Postfix: " + ex.GetType().Name + ": " + ex.Message);
        }
    }
}