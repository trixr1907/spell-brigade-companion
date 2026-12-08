# SpellSight Bridge -- BepInEx-Plugin

Das Plugin liest Spielzustände aus The Spell Brigade (read-only) und sendet sie per WebSocket an das SpellSight-Cockpit.

## Voraussetzungen

| Was                   | Version / Hinweis                                                  |
|-----------------------|--------------------------------------------------------------------|
| .NET SDK              | 6.0+                                                               |
| BepInEx               | 6.x Bleeding Edge (IL2CPP)                                         |
| The Spell Brigade     | Installiert mit funktionierendem BepInEx                           |
| SpellSight            | Muss laufen (Cockpit lauscht auf `ws://127.0.0.1:19420/ws`)        |

## Bauen und installieren

    cd plugin/SpellSightBridge
    dotnet build -c Release

Oder komplett über das Skript (baut Release und ersetzt eine alte Installation):

    .\scripts\install-plugin.ps1
    .\scripts\install-plugin.ps1 -GamePath "D:\SteamLibrary\steamapps\common\The Spell Brigade"

Die DLL landet in `<Spielpfad>\BepInEx\plugins\SpellSightBridge\SpellSightBridge.dll`. Es darf nur eine Version des Plugins installiert sein.

## Verbindung

Das Plugin ist WebSocket-Client. Es öffnet im Spielprozess keinen Listening-Socket.

1. SpellSight starten. Das Cockpit lauscht auf `ws://127.0.0.1:19420/ws`.
2. The Spell Brigade starten. Das Plugin verbindet sich automatisch.
3. Bei Verbindungsabbruch wiederholt das Plugin den Verbindungsaufbau mit exponentiellem Backoff.

## Protokoll

Jede Nachricht ist ein JSON-Objekt im Envelope `{ "v", "type", "seq", "t", "data" }` pro Textframe. Nicht verfügbare Werte sind als `unavailable` markiert. Das Schema liegt in `protocol/schema.json`.

Nachrichtentypen: `hello`, `state_snapshot`, `tick_delta`, `combat_event`, `draft_state`, `run_lifecycle`.

## Runtime-Dump

Beim Spielstart schreibt das Plugin einmalig `BepInEx\config\spellsight-runtime-dump.json`. Die Datei enthält ScriptableObject-Configs, Soft-Cap-Werte und Infusions-Tabellen, soweit sie zur Laufzeit lesbar sind.

## Sicherheit

Das Plugin liest nur. Es schreibt weder auf Spielobjekte noch verändert es Gameplay oder sendet Eingaben.

## Fehlersuche

- Log: `BepInEx\LogOutput.log`, Einträge mit `BridgeClient`.
- Cockpit nicht erreichbar: Das Plugin versucht es weiter, bis SpellSight läuft.
- Alte Version mit Port 19789: Die DLL im Plugin-Ordner ersetzen oder `scripts\install-plugin.ps1` ausführen.