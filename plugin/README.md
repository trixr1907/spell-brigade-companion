# SpellSight Bridge -- BepInEx-Plugin

Verbindet **The Spell Brigade** per WebSocket mit dem **SpellSight**-Desktop-Programm.

## Voraussetzungen

| Was                   | Version / Hinweis                                           |
|-----------------------|-------------------------------------------------------------|
| .NET SDK              | 6.0+                                                       |
| BepInEx               | 6.x Bleeding Edge (IL2CPP)                                 |
| The Spell Brigade     | Installiert mit funktionierendem BepInEx                    |
| SpellSight            | Muss laufen (startet den WebSocket-Server auf Port 19789)   |

## Bauen

    cd plugin/SpellSightBridge
    dotnet build

    # Oder mit eigenem Spielpfad:
    dotnet build -p:GameDir="C:\SteamLibrary\steamapps\common\The Spell Brigade"

Die DLL wird direkt nach GameDir\BepInEx\plugins\SpellSightBridge\ kopiert.

## Ablauf

1. **SpellSight** starten -- der WebSocket-Server lauscht auf 127.0.0.1:19789.
2. **The Spell Brigade** starten -- das Plugin verbindet sich automatisch.
3. Status erscheint in SpellSight als "Live".

Wenn SpellSight nicht laeuft, versucht das Plugin alle 3 Sekunden erneut zu verbinden.

## Discovery-Modus

Beim ersten Laden schreibt das Plugin alle entdeckten Manager-Typen ins BepInEx-Log.
Suche nach "=== SpellSight StateReader: Discovery ===" in BepInEx/LogOutput.log.

## Protokoll

Das Plugin sendet JSON-Nachrichten im folgenden Format:

    {
      "type": "state",
      "wizard": "StarMage",
      "outfit": 1,
      "inRun": true,
      "phase": "Gameplay",
      "realm": "FrozenAncients",
      "partyLevel": 14,
      "playerCount": 2,
      "spells": [
        { "slot": 0, "typeName": "FallingStarSpell", "name": "Falling Stars", "level": 7 }
      ],
      "elements": [
        { "slot": 0, "primary": "Fire", "secondary": "Ice" }
      ],
      "raw": {}
    }

SpellSight mappt die C#-Typnamen auf die internen SpellSight-IDs
(z.B. "FallingStarSpell" wird zu "falling-stars").