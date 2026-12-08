using System;
using System.Threading;
using HarmonyLib;

namespace SpellSightBridge;

// Lesender Postfix auf GameplayEndManager.HandleEnd(RunEndReason runEndReason).
// Signatur verifiziert in docs/il2cpp-mapping.md (GameplayEndManager). Der Postfix kopiert nur
// den Parameter und schreibt nichts ins Spiel. Ob HandleEnd auch auf Clients läuft, ist nicht belegt.
// Ohne Aufruf bleibt endReason in run_end weg, es wird nichts geschätzt.
[HarmonyPatch(typeof(GameplayEndManager), nameof(GameplayEndManager.HandleEnd))]
internal static class EndHook
{
    private static long _signal;
    private static string _reason;

    // Zählt die beobachteten HandleEnd-Aufrufe. Der Encoder erkennt daran einen neuen Grund.
    internal static long Signal => Interlocked.Read(ref _signal);

    internal static string Reason => Volatile.Read(ref _reason);

    [HarmonyPostfix]
    private static void Postfix(RunEndReason runEndReason)
    {
        try
        {
            Volatile.Write(ref _reason, runEndReason.ToString());
            Interlocked.Increment(ref _signal);
        }
        catch (Exception ex)
        {
            LogThrottle.Warn("end-hook", "EndHook.Postfix: " + ex.GetType().Name + ": " + ex.Message);
        }
    }
}