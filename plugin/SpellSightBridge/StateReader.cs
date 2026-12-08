using System.Diagnostics;
using Unity.Netcode;

namespace SpellSightBridge;

// Flaches Sample, das der Main-Thread erzeugt und der Hintergrundthread kodiert.
public sealed class RawSample
{
    public double T { get; set; }
    public bool IsListening { get; set; }
    public bool IsHost { get; set; }
    public bool RunActive { get; set; }
    public int? Wave { get; set; }

    // Kopie aus EndHook (Main-Thread). EndSignal zählt HandleEnd-Aufrufe, EndReason ist der letzte Grund.
    public long EndSignal { get; set; }
    public string EndReason { get; set; }

    // Kopie aus DraftReader (Main-Thread). DraftReadFailed: Lesen gescheitert, der Encoder behaelt den letzten Draft-Zustand.
    public bool DraftReadFailed { get; set; }
    public bool DraftOpen { get; set; }
    public string DraftStoreType { get; set; }
    public int? DraftPlayersLeft { get; set; }
    public List<RawDraftOffer> DraftOffers { get; set; }

    // Kopie aus PlayerReader (Main-Thread). *ReadFailed: Lesen gescheitert, der Encoder behaelt den letzten Wert.
    public bool PartyReadFailed { get; set; }
    public int? PartyLevel { get; set; }
    public double? Experience { get; set; }
    public bool PlayersReadFailed { get; set; }
    public List<RawPlayer> Players { get; set; }

    // Kopie aus EntityReader (Main-Thread). EntitiesReadFailed: Lesen gescheitert, der Encoder behaelt den letzten Stand.
    public bool EntitiesReadFailed { get; set; }
    public List<RawEntity> Entities { get; set; }
}

// Liest ausschließlich Symbole, die in docs/il2cpp-mapping.md verifiziert sind
// (Version 1.0.2.16727). Nicht verifizierte Felder werden später als
// {"status":"unavailable"} gesendet. Es wird nichts geschätzt.
// Gemeinsame Zeitbasis fuer Samples und Combat-Events, damit t im Envelope vergleichbar bleibt.
internal static class BridgeClock
{
    private static readonly Stopwatch Clock = Stopwatch.StartNew();

    internal static double Now => Clock.Elapsed.TotalSeconds;
}

public sealed class StateReader
{
    public void DiscoverAndLog()
    {
        Plugin.Log.LogInfo("StateReader aktiv. Nicht verifizierte Felder werden als unavailable gesendet.");
    }

    // Läuft auf dem Unity-Main-Thread. Kopiert nur Werte in ein flaches DTO, ohne Serialisierung.
    public RawSample Sample()
    {
        var sample = new RawSample { T = BridgeClock.Now };

        // Vor dem Netzwerk-Check lesen: Endet der Run durch Verlassen der Session, braucht run_end den Grund trotzdem.
        sample.EndSignal = EndHook.Signal;
        sample.EndReason = EndHook.Reason;

        var net = NetworkManager.Singleton;
        if (net == null || !net.IsListening)
        {
            return sample;
        }

        sample.IsListening = true;
        sample.IsHost = net.IsHost;

        var run = RunManager.Instance;
        if (run != null)
        {
            sample.RunActive = run.runHasStarted;
            sample.Wave = ReadWave(run.CurrentWave);
        }

        try
        {
            DraftReader.Read(sample);
        }
        catch (Exception ex)
        {
            sample.DraftReadFailed = true;
            LogThrottle.Warn("draft", "DraftReader.Read: " + ex.GetType().Name + ": " + ex.Message);
        }

        // PlayerReader faengt seine Fehler selbst und setzt die *ReadFailed-Flags.
        PlayerReader.Read(sample);

        // EntityReader faengt seine Fehler selbst und setzt EntitiesReadFailed.
        EntityReader.Read(sample);

        return sample;
    }

    private static int? ReadWave(NetworkVariable<int> variable)
    {
        return variable == null ? (int?)null : variable.Value;
    }
}