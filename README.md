# Spellsight

Spellsight ist ein Companion-Cockpit für The Spell Brigade, gedacht für den zweiten Monitor. Es zeigt Kampf, Draft und Run-Auswertung live an und speichert die Run-Historie lokal.

Spellsight hat zwei Datenquellen:

- **Live-Sensor (BepInEx-Plugin `SpellSightBridge`):** Das Plugin liest Spielzustände im Spielprozess, verändert aber nichts. Es schreibt nicht in Spielobjekte, ändert kein Gameplay und erzeugt keine Eingaben. Die Daten schickt es per WebSocket an das Cockpit.
- **Player.log:** Für Fortschritt je Zauberer, Runs und Shop-Besuche liest Spellsight die Datei Player.log des Spiels. Dabei werden keine Spieldateien oder Spielstände verändert.

Werte, die das Spiel nicht liefert oder die nur der Host kennt, zeigt das Cockpit als nicht verfügbar an. Sie werden nicht geschätzt.

## Stand der Live-Daten

Das Plugin sendet derzeit `hello`, `state_snapshot` (Run aktiv, aktuelle Welle), `run_lifecycle` und `draft_state` (Store offen, Store-Typ, Angebote mit Titel und Beschreibung, Infusions-Element, verbleibende Spieler; Rerolls und Spell werden als nicht verfügbar gemeldet). Zusätzlich sendet es `combat_event` aus lesenden `TakeDamage`-Postfixen (Schaden und Friendly Fire) und `tick_delta` mit Spielerpositionen und Radar-Entities: Pickups, Boss, Artefakt-Truhen und bis zu 64 Gegner, die den Spielern am nächsten sind. Gegner werden ohne HP-Anteil gesendet, weil dafür kein Spielsymbol belegt ist. Ziele (`objective`), Schriftrollen und Revive-Kerne bleiben `unknown`.

## Voraussetzungen

- The Spell Brigade mit installiertem BepInEx 6 (IL2CPP). Der Ordner `BepInEx\interop\` muss existieren, BepInEx muss das Spiel also einmal gestartet haben.
- .NET SDK (für `dotnet build` des Plugins)
- Node.js und npm
- Rust mit cargo (für die Tauri-App)

## Installation

### 1. Plugin bauen und installieren

    .\scripts\install-plugin.ps1
    .\scripts\install-plugin.ps1 -GamePath "D:\Spiele\The Spell Brigade"

Das Skript baut das Plugin im Release-Modus nach `BepInEx\plugins\SpellSightBridge\SpellSightBridge.dll`. Alte Installationen entfernt es dabei: die flache `BepInEx\plugins\SpellSightBridge.dll` und die alte Port-19789-DLL. Es darf immer nur ein SpellSight-Plugin installiert sein.

Ohne `-GamePath` nimmt das Skript den lokalen Standardpfad, der in `scripts/install-plugin.ps1` eingetragen ist.

### 2. Cockpit starten

    npm install
    npm run tauri dev

Das Cockpit startet den WebSocket-Server auf `ws://127.0.0.1:19420/ws`. Das Plugin verbindet sich als Client mit diesem Server. Ist das Cockpit nicht erreichbar, versucht das Plugin es mit wachsendem Abstand erneut (Exponential-Backoff). Die Reihenfolge, in der Spiel und Cockpit gestartet werden, spielt deshalb keine Rolle.

### 3. Runtime-Dump

Der Runtime-Dump ist standardmäßig ausgeschaltet. Im normalen Spielbetrieb schreibt das Plugin dann nichts auf die Platte. Zum Einschalten gibt es zwei Wege, beide werden einmal beim Spielstart geprüft:

- Umgebungsvariable `SPELLSIGHT_DUMP=1` (oder `true`) für den Spielprozess, z. B. in PowerShell `$env:SPELLSIGHT_DUMP = '1'` und das Spiel aus derselben Konsole starten.
- Leere Flag-Datei `BepInEx\config\spellsight-dump.enabled` anlegen, z. B. mit `New-Item -ItemType File 'BepInEx\config\spellsight-dump.enabled'`. Zum Abschalten die Datei löschen und das Spiel neu starten.

Im `LogOutput.log` steht beim Start entweder `RuntimeDumper aktiv` oder `RuntimeDumper aus`.

Ist der Dump eingeschaltet, gilt Folgendes:

Sobald im Spiel ein Run läuft, schreibt das Plugin `BepInEx\config\spellsight-runtime-dump.json`. Jede erkannte Phase wird sofort angehängt und die Datei atomar ersetzt: `run_start`, `combat_sample` (alle 15 s, höchstens 20 je Run), `store_open`, `store_update`, `store_close`, `run_end` und `session_end`. Bei einem Absturz bleiben alle bereits geschriebenen Phasen erhalten. `session_end` entsteht nur, wenn das Spiel normal beendet wird.

Die Datei enthält Werte, die erst zur Laufzeit lesbar sind. Damit werden die Berechnungen im Cockpit gegen die echten Spielwerte geprüft.

## Betrieb

### Statusanzeige

Oben rechts im Cockpit zeigt eine Statusanzeige die Datenquelle:

| Anzeige | Bedeutung |
|---|---|
| LIVE | Das Plugin im laufenden Spiel ist verbunden. |
| REPLAY | Die Daten kommen vom Mock-Feeder oder aus einer Wiedergabe (`hello.source` ist `mock` oder `replay`). |
| MANUAL | Manueller Modus ohne Live-Daten |
| WAITING FOR GAME | Keine Verbindung, das Cockpit wartet auf das Spiel. |

Eine JSONL-Aufzeichnung echter Spielsitzungen für den Replay-Betrieb gibt es noch nicht. REPLAY erscheint derzeit nur mit dem Mock-Feeder.

### Automatischer Kontextwechsel

Das Cockpit wechselt die Ansicht selbst, ohne Klick:

- **Kampf:** Taktik-Radar, DPS der letzten 10 s, Party-Status und weitere Live-Kennzahlen
- **Draft:** Erscheint, sobald ein Upgrade- oder Infusions-Screen offen ist, und schließt sich nach der Auswahl wieder.
- **Vorbereitung/Debrief:** Run-Auswertung und Run-Historie

### Audio-Cues

Der Lautsprecher-Schalter neben der Statusanzeige schaltet dezente Töne ein oder aus. Ab Werk sind sie aus. Töne gibt es bei einem neuen Scroll, wenn ein Spieler auf „Down“ wechselt, und beim Öffnen eines Drafts. In den ersten 2 s nach dem Verbinden bleiben die Töne stumm, damit der Anfangszustand nicht piept. Die Einstellung bleibt nach einem Neustart erhalten.

## Entwicklung und Mock-Betrieb

Mit `scripts/dev.ps1` lässt sich das Cockpit ohne laufendes Spiel testen. Das Skript spielt dabei vorbereitete Szenarien ein.

    .\scripts\dev.ps1                                  # Tauri-Cockpit ohne Mock-Daten
    .\scripts\dev.ps1 -Scenario combat                 # Tauri-Cockpit + Feeder
    .\scripts\dev.ps1 -Scenario all -Speed 2 -Loop     # alle Szenarien, doppeltes Tempo, Schleife
    .\scripts\dev.ps1 -Mode browser -Scenario draft_normal
    .\scripts\dev.ps1 -ListScenarios
    .\scripts\dev.ps1 -InstallPlugin                   # vorher Plugin bauen und installieren

Verfügbare Szenarien: `combat`, `draft_normal`, `draft_infusion`, `coop_friendly_fire`, `boss_and_debrief`, oder `all` für alle nacheinander.

Das Skript hat zwei Modi:

- **`tauri` (Standard):** Das Cockpit (`src-tauri/src/bridge.rs`) ist der Server auf Port 19420. Das Skript startet `npm run tauri dev` in einem eigenen Fenster und wartet, bis der Port lauscht. Der erste Rust-Build dauert länger, deshalb wartet das Skript bis zu 600 s. Der Wert lässt sich mit `-PortTimeoutSec` ändern. Danach startet `tools/mock-server/feeder.mjs` als Client.
- **`browser`:** Reiner Vite-Betrieb ohne Tauri. `tools/mock-server/server.mjs` übernimmt die Server-Rolle auf Port 19420. Das Frontend verbindet sich über den Browser-Fallback (`src/platform/bridgeSource.ts`), und Vite läuft auf `http://localhost:5173`.

### npm-Skripte

| Skript | Zweck |
|---|---|
| `npm run dev` | Vite-Dev-Server |
| `npm run build` | Typecheck und Produktions-Build des Frontends |
| `npm run typecheck` | TypeScript-Prüfung für App und Tests |
| `npm test` | TAP-Tests (Node-Test-Runner) |
| `npm run check:protocol` | Prüft das Protokoll gegen `protocol/schema.json` |
| `npm run mock:smoke` | Kurzer Rauchtest des Mock-Servers |
| `npm run tauri dev` | Tauri-App im Entwicklungsmodus |

Vor einem Commit sollten diese Prüfungen grün sein: `npm run typecheck`, `npm test`, `npm run build`, `cargo check` und `cargo test` in `src-tauri` sowie `dotnet build -c Release` in `plugin/SpellSightBridge`.

## Fehlerbehebung

### Status bleibt auf WAITING FOR GAME, obwohl das Spiel läuft

1. Prüfe in `BepInEx\LogOutput.log`, ob `SpellSight Bridge` geladen wurde und ob Fehler gemeldet werden.
2. Prüfe, ob in `BepInEx\plugins\` nur `SpellSightBridge\SpellSightBridge.dll` liegt. Wenn nicht, führe `.\scripts\install-plugin.ps1` erneut aus.
3. Prüfe mit `Get-NetTCPConnection -State Listen -LocalPort 19420`, ob das Cockpit auf Port 19420 lauscht. Wenn ein anderes Programm den Port belegt, findet das Plugin das Cockpit nicht.

### Im Log steht noch Port 19789

Dann ist noch das alte Plugin installiert, oder das Spiel lief seit der Installation nicht mehr. Führe `.\scripts\install-plugin.ps1` aus und starte das Spiel neu.

### spellsight-runtime-dump.json fehlt

Prüfe zuerst, ob der Dump eingeschaltet ist (`SPELLSIGHT_DUMP=1` oder `BepInEx\config\spellsight-dump.enabled`, siehe Abschnitt 3). Ohne einen der beiden wird die Datei nie geschrieben.

Die Datei entsteht erst, wenn mit dem neuen Plugin ein Run startet. Das Hauptmenü allein reicht nicht. Prüfe danach `BepInEx\config\`. Fehlt die Datei weiterhin, steht der Grund in `BepInEx\LogOutput.log` (Einträge mit `RuntimeDumper`).

### dev.ps1 -Mode browser meldet „Port 19420 ist belegt“

Das Tauri-Cockpit läuft noch und belegt den Port. Beende es oder nutze den Modus `tauri`.

### Windows-Warnung beim ersten Start

Windows SmartScreen kann beim ersten Start die Meldung „Windows hat den Computer geschützt“ anzeigen. Das passiert bei Programmen, die nicht signiert sind. Spellsight ist kostenlos und privat. Wenn du der Quelle vertraust, klicke auf „Weitere Informationen“ und dann auf „Trotzdem ausführen“.

### Log-Format unbekannt

Ändert ein Spielupdate das Format der Player.log, erkennt Spellsight die Zeilen nicht mehr. Nach 2000 gelesenen Zeilen ohne erkanntes Muster zeigt das Programm die Meldung „Log-Format unbekannt“. Die angezeigten Werte können dann veraltet sein. Spellsight sucht die Player.log selbst unter `%USERPROFILE%\AppData\LocalLow\BoltBlasterGames\TheSpellBrigade`.