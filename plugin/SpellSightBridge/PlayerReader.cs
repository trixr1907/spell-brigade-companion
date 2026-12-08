using System;
using System.Collections.Generic;

namespace SpellSightBridge;

// Flache Kopie eines Spielers fuer den Hintergrundthread. Enthaelt nur primitive Werte.
public sealed class RawPlayer
{
    public ulong ClientId { get; set; }
    public string Name { get; set; }
    public string Status { get; set; }
    public int? RevivesPerformed { get; set; }
}

// Liest Party-Level und Spielerliste auf dem Main-Thread, ausschliesslich ueber Getter.
// Verifizierte Symbole (docs/il2cpp-mapping.md, Interop-Dump, Runtime-Dump schemaVersion 3):
//   PartyLevelManager : NetworkSingleton<PartyLevelManager>
//     int level, NetworkVariable<float> currentExperience
//   GameplayPlayerManager : Singleton<GameplayPlayerManager>
//     List<GameplayPlayerIdentity> Identities { get; }
//   GameplayPlayerIdentity
//     OwnerClientId, NetworkVariable<PlayerStatus> Status, displayName, int RevivesPerformed
// Es wird nichts geschrieben.
internal static class PlayerReader
{
    public static void Read(RawSample sample)
    {
        try
        {
            var plm = PartyLevelManager.Instance;
            if (plm != null)
            {
                sample.PartyLevel = plm.level;

                var xp = plm.currentExperience;
                if (xp != null)
                {
                    double value = xp.Value;
                    sample.Experience = double.IsFinite(value) ? value : null;
                }
            }
        }
        catch (Exception ex)
        {
            sample.PartyReadFailed = true;
            LogThrottle.Warn("party", "PlayerReader.PartyLevel: " + ex.GetType().Name + ": " + ex.Message);
        }

        try
        {
            sample.Players = ReadPlayers();
        }
        catch (Exception ex)
        {
            // Eine Teilliste wuerde Spieler im Cockpit faelschlich entfernen. Der Encoder behaelt die letzte Liste.
            sample.PlayersReadFailed = true;
            LogThrottle.Warn("players", "PlayerReader.Players: " + ex.GetType().Name + ": " + ex.Message);
        }
    }

    private static List<RawPlayer> ReadPlayers()
    {
        var result = new List<RawPlayer>();

        var gpm = GameplayPlayerManager.Instance;
        if (gpm == null) return result;

        var identities = gpm.Identities;
        if (identities == null) return result;

        for (int i = 0; i < identities.Count; i++)
        {
            var id = identities[i];
            if (id == null) continue;

            var status = id.Status;
            if (status == null) continue;

            result.Add(new RawPlayer
            {
                ClientId = id.OwnerClientId,
                Name = id.displayName,
                Status = status.Value.ToString(),
                RevivesPerformed = id.RevivesPerformed,
            });
        }

        return result;
    }
}