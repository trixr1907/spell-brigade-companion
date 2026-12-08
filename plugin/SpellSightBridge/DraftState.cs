using System;
using System.Collections.Generic;
using System.Text;
using System.Text.Json.Serialization;

namespace SpellSightBridge;

// draft_state laut protocol/schema.json ($defs/DraftState, $defs/DraftOffer).
// Belegt werden nur Felder aus verifizierten Membern (docs/il2cpp-mapping.md, StoreManager / StoreItem):
//   open                <- StoreManager.IsShopPanelActive
//   storeType           <- StoreManager.CurrentStoreType (Enum-Name)
//   offers[]            <- StoreManager.itemsCurrentlyInStore, StoreItem.TitleEntry / DescriptionEntry
//   offers[].element    <- SpellInfusionItem.Element (nur bei Infusions-Angeboten)
//   playersLeftToChoose <- StoreManager.GetPlayersLeftToChooseCount()
// Ohne verifiziertes Member: rerollsLeft und offers[].spell -> unavailable, chosenIndex -> null.
// Es wird nichts geschrieben und nichts aufgerufen, was den Store veraendert.

// Flache Kopie eines Angebots. Entsteht auf dem Main-Thread, wird auf dem Hintergrundthread kodiert.
public sealed class RawDraftOffer
{
    public int Index { get; set; }
    public string TitleEntry { get; set; }
    public string DescriptionEntry { get; set; }

    // true nur bei SpellInfusionItem. Element ist dann der Enum-Name aus dem Spiel.
    public bool IsInfusion { get; set; }
    public string Element { get; set; }
}

internal static class DraftReader
{
    // Werte von $defs/StoreGenerationType in protocol/schema.json.
    private static readonly HashSet<string> StoreGenerationTypes = new()
    {
        "Improvement", "NewSpell", "Infusion", "Variant", "Artifact",
    };

    // Werte von $defs/ElementType in protocol/schema.json (deckungsgleich mit dem Runtime-Enum).
    private static readonly HashSet<string> ElementTypes = new()
    {
        "None", "Fire", "FireDouble", "Lightning", "LightningDouble", "FireLightning",
        "Acid", "AcidDouble", "AcidFire", "AcidLightning", "Ice", "IceDouble",
        "FireIce", "AcidIce", "IceLightning", "Dark", "DarkDouble", "DarkFire",
        "DarkLightning", "AcidDark", "DarkIce",
    };

    internal static bool IsKnownElement(string name) => name != null && ElementTypes.Contains(name);

    // Main-Thread. Setzt die Draft-Felder erst am Ende, damit ein Fehler kein halbes Sample hinterlaesst.
    internal static void Read(RawSample sample)
    {
        var sm = StoreManager.Instance;
        if (sm == null || !sm.IsShopPanelActive)
        {
            return;
        }

        string storeType = sm.CurrentStoreType.ToString();
        int? playersLeft = ReadPlayersLeft(sm);
        var offers = ReadOffers(sm);

        sample.DraftOpen = true;
        sample.DraftStoreType = StoreGenerationTypes.Contains(storeType) ? storeType : null;
        sample.DraftPlayersLeft = playersLeft;
        sample.DraftOffers = offers;
    }

    private static int? ReadPlayersLeft(StoreManager sm)
    {
        try
        {
            return sm.GetPlayersLeftToChooseCount();
        }
        catch (Exception ex)
        {
            LogThrottle.Warn("draft-players-left", "GetPlayersLeftToChooseCount: " + ex.GetType().Name + ": " + ex.Message);
            return null;
        }
    }

    private static List<RawDraftOffer> ReadOffers(StoreManager sm)
    {
        var offers = new List<RawDraftOffer>();
        var list = sm.itemsCurrentlyInStore;
        if (list == null)
        {
            return offers;
        }

        int count = list.Count;
        for (int i = 0; i < count; i++)
        {
            var item = list[i];
            if (item == null)
            {
                continue;
            }

            var offer = new RawDraftOffer
            {
                Index = i,
                TitleEntry = item.TitleEntry,
                DescriptionEntry = item.DescriptionEntry,
            };

            var infusion = item.TryCast<SpellInfusionItem>();
            if (infusion != null)
            {
                offer.IsInfusion = true;
                offer.Element = infusion.Element.ToString();
            }

            offers.Add(offer);
        }

        return offers;
    }

    // Vergleichsschluessel fuer den Encoder (Hintergrundthread). Gleicher Schluessel = keine neue Nachricht.
    internal static string Key(RawSample sample)
    {
        if (!sample.DraftOpen)
        {
            return "closed";
        }

        var sb = new StringBuilder(128);
        sb.Append("open|").Append(sample.DraftStoreType ?? "?")
          .Append('|').Append(sample.DraftPlayersLeft.HasValue ? sample.DraftPlayersLeft.Value.ToString() : "?");

        if (sample.DraftOffers != null)
        {
            foreach (var o in sample.DraftOffers)
            {
                sb.Append('\u001f').Append(o.Index)
                  .Append('\u001e').Append(o.TitleEntry)
                  .Append('\u001e').Append(o.DescriptionEntry)
                  .Append('\u001e').Append(o.IsInfusion ? o.Element ?? "?" : "-");
            }
        }

        return sb.ToString();
    }
}

public sealed class DraftStateData
{
    [JsonPropertyName("open")]
    public bool Open { get; set; }

    [JsonPropertyName("storeType")]
    public object StoreType { get; set; }

    [JsonPropertyName("offers")]
    public List<DraftOfferData> Offers { get; set; } = new List<DraftOfferData>();

    [JsonPropertyName("rerollsLeft")]
    public object RerollsLeft { get; set; }

    [JsonPropertyName("playersLeftToChoose")]
    public object PlayersLeftToChoose { get; set; }

    // Schema verlangt das Feld, null ist erlaubt. Kein verifiziertes Member fuer die Auswahl.
    [JsonPropertyName("chosenIndex")]
    public int? ChosenIndex { get; set; }
}

public sealed class DraftOfferData
{
    [JsonPropertyName("index")]
    public int Index { get; set; }

    [JsonPropertyName("generationType")]
    public string GenerationType { get; set; }

    [JsonPropertyName("titleEntry")]
    public string TitleEntry { get; set; }

    [JsonPropertyName("descriptionEntry")]
    public string DescriptionEntry { get; set; }

    [JsonPropertyName("spell")]
    public object Spell { get; set; }

    // Nur bei Infusionen gesetzt, sonst weggelassen (im Schema optional).
    [JsonPropertyName("element")]
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public object Element { get; set; }
}