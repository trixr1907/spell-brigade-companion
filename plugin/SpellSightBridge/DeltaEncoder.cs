using System.Collections.Generic;
using System.Text.Json;

namespace SpellSightBridge;

// Wandelt Samples in Protokollnachrichten um. state_snapshot wird nur bei Änderung gesendet,
// run_lifecycle nur bei echten Übergängen. Läuft ausschließlich auf dem Hintergrundthread.
internal sealed class DeltaEncoder
{
    // Werte von $defs/RunEndReason in protocol/schema.json.
    private static readonly HashSet<string> KnownEndReasons = new()
    {
        "HostQuit", "Disconnect", "AllPlayersDied", "BossDefeated",
    };

    private long _seq;
    private bool _helloSent;
    private RawSample _last;

    // Der Lifecycle-Zustand überlebt Reconnects, damit ein Reconnect mitten im Run kein run_start erzeugt.
    // null bedeutet: Ausgangslage noch unbekannt, das erste Sample setzt sie ohne Ereignis.
    private bool? _inRun;
    private bool _waitForInactive;
    private long _consumedEndSignal;

    // Letzter gesendeter Draft-Schluessel. null nach Reset: der naechste offene Store wird sofort gesendet.
    private string _lastDraftKey;

    public void Reset()
    {
        _helloSent = false;
        _last = null;
        _lastDraftKey = null;
    }

    public List<string> Encode(RawSample sample)
    {
        var messages = new List<string>(3);

        if (!sample.IsListening)
        {
            // Session verlassen: Ein laufender Run endet hier, sonst erführe das Cockpit nichts davon.
            if (_helloSent && _inRun == true)
            {
                messages.Add(BuildRunEnd(sample));
            }
            _inRun = null;
            _waitForInactive = false;
            Reset();
            return messages;
        }

        if (!_helloSent)
        {
            _helloSent = true;
            messages.Add(Wrap("hello", BuildHello(sample), sample.T));
        }

        CarryOverFailedReads(sample);
        AppendLifecycle(sample, messages);
        AppendDraft(sample, messages);

        if (_last != null && SameSnapshot(_last, sample))
        {
            return messages;
        }

        _last = sample;
        messages.Add(Wrap("state_snapshot", BuildSnapshot(sample), sample.T));
        return messages;
    }

    private void AppendLifecycle(RawSample sample, List<string> messages)
    {
        if (_inRun == null)
        {
            _inRun = sample.RunActive;
            _consumedEndSignal = sample.EndSignal;
            return;
        }

        if (_inRun == true)
        {
            // Run-Ende: runHasStarted fällt ab oder HandleEnd wurde beobachtet, je nachdem, was zuerst kommt.
            if (!sample.RunActive || sample.EndSignal != _consumedEndSignal)
            {
                messages.Add(BuildRunEnd(sample));
                _inRun = false;
                _waitForInactive = sample.RunActive;
            }
            return;
        }

        // Nach einem Ende per HandleEnd erst warten, bis runHasStarted wirklich abfällt.
        if (_waitForInactive)
        {
            if (!sample.RunActive) _waitForInactive = false;
            return;
        }

        if (sample.RunActive)
        {
            _inRun = true;
            // Ein HandleEnd-Grund aus dem vorigen Run gehört nicht zu diesem Run.
            _consumedEndSignal = sample.EndSignal;
            messages.Add(Wrap("run_lifecycle", new RunLifecycleData { Event = "run_start", Wave = SchemaWave(sample.Wave) }, sample.T));
        }
    }

    private string BuildRunEnd(RawSample sample)
    {
        string reason = null;
        if (sample.EndSignal != _consumedEndSignal
            && sample.EndReason != null
            && KnownEndReasons.Contains(sample.EndReason))
        {
            reason = sample.EndReason;
        }
        _consumedEndSignal = sample.EndSignal;

        var data = new RunLifecycleData { Event = "run_end", Wave = SchemaWave(sample.Wave), EndReason = reason };
        return Wrap("run_lifecycle", data, sample.T);
    }

    // Das Schema verlangt wave >= 0. Der Wert vor dem Run-Start ist nicht verifiziert, negative Werte entfallen daher.
    private static int? SchemaWave(int? wave) => wave.HasValue && wave.Value >= 0 ? wave : null;

    private static HelloData BuildHello(RawSample sample)
    {
        var capabilities = new Dictionary<string, string>();
        foreach (var name in Protocol.CapabilityNames)
        {
            capabilities[name] = "unavailable";
        }

        // draft_state wird aus verifizierten StoreManager-/StoreItem-Membern gelesen (DraftState.cs).
        // rerollsLeft, offers[].spell und chosenIndex bleiben darin unavailable bzw. null.
        capabilities["draft"] = "available";

        // Spielerliste aus GameplayPlayerManager.Identities (PlayerReader.cs). pos ist bis Welle 2 unavailable.
        capabilities["players"] = "available";

        // combat_event aus lesenden TakeDamage-Postfixen (CombatHook.cs). Nur melden, wenn der Patch aktiv ist.
        // isDot, isBoss, targetType und pos bleiben darin unavailable.
        if (CombatHook.EnemyHookActive)
        {
            capabilities["combatEvents"] = "available";
        }

        // Friendly Fire: PlayerDamageInfo als Quelle auf PlayerHealthContainer.TakeDamage.
        if (CombatHook.PlayerHookActive)
        {
            capabilities["friendlyFire"] = "available";
        }

        return new HelloData
        {
            IsHost = sample.IsHost,
            Map = Protocol.Unavailable,
            Wizard = Protocol.Unavailable,
            Capabilities = capabilities,
        };
    }

    private void AppendDraft(RawSample sample, List<string> messages)
    {
        if (sample.DraftReadFailed)
        {
            return;
        }

        string key = DraftReader.Key(sample);
        if (key == _lastDraftKey)
        {
            return;
        }

        bool first = _lastDraftKey == null;
        _lastDraftKey = key;

        // Ein geschlossener Store direkt nach hello ist kein Ereignis.
        if (first && !sample.DraftOpen)
        {
            return;
        }

        messages.Add(Wrap("draft_state", BuildDraft(sample), sample.T));
    }

    private static DraftStateData BuildDraft(RawSample sample)
    {
        var data = new DraftStateData
        {
            Open = sample.DraftOpen,
            StoreType = sample.DraftOpen && sample.DraftStoreType != null ? (object)sample.DraftStoreType : Protocol.Unavailable,
            RerollsLeft = Protocol.Unavailable,
            PlayersLeftToChoose = sample.DraftOpen && sample.DraftPlayersLeft.HasValue ? (object)sample.DraftPlayersLeft.Value : Protocol.Unavailable,
            ChosenIndex = null,
        };

        // generationType ist Pflicht und muss ein Enum-Wert sein. Ohne bekannten Store-Typ keine Angebote.
        if (!sample.DraftOpen || sample.DraftStoreType == null || sample.DraftOffers == null)
        {
            return data;
        }

        foreach (var o in sample.DraftOffers)
        {
            // titleEntry/descriptionEntry sind Pflicht. Fehlen sie, wird das Angebot nicht erfunden.
            if (o.TitleEntry == null || o.DescriptionEntry == null)
            {
                continue;
            }

            var offer = new DraftOfferData
            {
                Index = o.Index,
                // Ein Store hat genau einen CurrentStoreType, er gilt fuer alle Angebote.
                GenerationType = sample.DraftStoreType,
                TitleEntry = o.TitleEntry,
                DescriptionEntry = o.DescriptionEntry,
                Spell = Protocol.Unavailable,
            };

            if (o.IsInfusion)
            {
                offer.Element = DraftReader.IsKnownElement(o.Element) ? (object)o.Element : Protocol.Unavailable;
            }

            data.Offers.Add(offer);
        }

        return data;
    }

    // Werte von $defs/PlayerStatus in protocol/schema.json.
    private static readonly HashSet<string> KnownPlayerStatuses = new()
    {
        "Down", "Alive", "Respawning",
    };

    private static StateSnapshotData BuildSnapshot(RawSample sample)
    {
        var data = new StateSnapshotData
        {
            RunActive = sample.RunActive,
            Wave = sample.Wave.HasValue ? (object)sample.Wave.Value : Protocol.Unavailable,
            PartyLevel = sample.PartyLevel.HasValue && sample.PartyLevel.Value >= 0
                ? (object)sample.PartyLevel.Value
                : Protocol.Unavailable,
            Experience = sample.Experience.HasValue ? (object)sample.Experience.Value : Protocol.Unavailable,
        };

        if (sample.Players == null)
        {
            return data;
        }

        foreach (var player in sample.Players)
        {
            // status ist im Schema Pflicht. Unbekannte Werte werden nicht geraten, der Eintrag entfaellt.
            if (player == null || player.Status == null || !KnownPlayerStatuses.Contains(player.Status))
            {
                continue;
            }

            string id = player.ClientId.ToString(System.Globalization.CultureInfo.InvariantCulture);
            data.Players.Add(new PlayerStateData
            {
                Id = id,
                Name = string.IsNullOrEmpty(player.Name) ? id : player.Name,
                Status = player.Status,
                RevivesPerformed = player.RevivesPerformed.HasValue && player.RevivesPerformed.Value >= 0
                    ? player.RevivesPerformed
                    : null,
            });
        }

        return data;
    }

    // Gescheiterte Lesungen uebernehmen den zuletzt gesendeten Wert, statt das Cockpit flackern zu lassen.
    private void CarryOverFailedReads(RawSample sample)
    {
        if (_last == null)
        {
            return;
        }

        if (sample.PartyReadFailed)
        {
            sample.PartyLevel = _last.PartyLevel;
            sample.Experience = _last.Experience;
        }

        if (sample.PlayersReadFailed)
        {
            sample.Players = _last.Players;
        }
    }

    private static bool SameSnapshot(RawSample a, RawSample b)
    {
        return a.RunActive == b.RunActive
            && a.Wave == b.Wave
            && a.PartyLevel == b.PartyLevel
            && a.Experience == b.Experience
            && PlayersKey(a.Players) == PlayersKey(b.Players);
    }

    private static string PlayersKey(List<RawPlayer> players)
    {
        if (players == null || players.Count == 0)
        {
            return string.Empty;
        }

        var sb = new System.Text.StringBuilder();
        foreach (var p in players)
        {
            if (p == null) continue;
            sb.Append(p.ClientId).Append('|')
              .Append(p.Status).Append('|')
              .Append(p.Name).Append('|')
              .Append(p.RevivesPerformed).Append(';');
        }
        return sb.ToString();
    }

    // Werte von $defs/SpellType in protocol/schema.json (1:1 wie Interop-Enum SpellType).
    private static readonly HashSet<string> KnownSpellTypes = new()
    {
        "Orb", "Boomerang", "EnergyZone", "Laser", "Proximity", "Shotgun", "Rifle",
        "Smg", "Trail", "BombLauncher", "FallingStar", "Mine", "Fence", "Beam",
        "Arrow", "Plant", "Summon", "Slash", "Meteor", "Book", "Bell",
    };

    // Kodiert ein Combat-Event. Vor dem hello wird nichts gesendet, das Event verfaellt.
    public string EncodeCombat(RawCombatEvent combat)
    {
        if (combat == null || !_helloSent)
        {
            return null;
        }

        if (combat.Kind != "damage" && combat.Kind != "friendly_fire")
        {
            return null;
        }

        if (float.IsNaN(combat.Amount) || float.IsInfinity(combat.Amount) || combat.Amount < 0f)
        {
            return null;
        }

        var inv = System.Globalization.CultureInfo.InvariantCulture;
        var data = new CombatEventData
        {
            Kind = combat.Kind,
            SourceId = combat.SourceId.ToString(inv),
            TargetId = combat.TargetId.HasValue ? combat.TargetId.Value.ToString(inv) : null,
            Spell = combat.Spell != null && KnownSpellTypes.Contains(combat.Spell)
                ? (object)combat.Spell
                : Protocol.Unavailable,
            Element = combat.Element != null && DraftReader.IsKnownElement(combat.Element)
                ? (object)combat.Element
                : Protocol.Unavailable,
            Amount = combat.Amount,
            IsCrit = combat.IsCrit,
            IsFriendlyFire = combat.Kind == "friendly_fire",
        };

        return Wrap("combat_event", data, combat.T);
    }

    private string Wrap<TData>(string type, TData data, double timestamp)
    {
        var envelope = new Envelope<TData>
        {
            Type = type,
            Seq = _seq++,
            Timestamp = timestamp,
            Data = data,
        };
        return JsonSerializer.Serialize(envelope);
    }
}