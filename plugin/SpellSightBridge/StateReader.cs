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
}

// Liest ausschließlich Symbole, die in docs/il2cpp-mapping.md verifiziert sind
// (Version 1.0.2.16727). Nicht verifizierte Felder werden später als
// {"status":"unavailable"} gesendet. Es wird nichts geschätzt.
public sealed class StateReader
{
    private readonly Stopwatch _clock = Stopwatch.StartNew();

    public void DiscoverAndLog()
    {
        Plugin.Log.LogInfo("StateReader aktiv. Nicht verifizierte Felder werden als unavailable gesendet.");
    }

    // Läuft auf dem Unity-Main-Thread. Kopiert nur Werte in ein flaches DTO, ohne Serialisierung.
    public RawSample Sample()
    {
        var sample = new RawSample { T = _clock.Elapsed.TotalSeconds };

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

        return sample;
    }

    private static int? ReadWave(NetworkVariable<int> variable)
    {
        return variable == null ? (int?)null : variable.Value;
    }
}