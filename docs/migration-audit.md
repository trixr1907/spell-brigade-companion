# Migrationsaudit: spell-brigade-companion → Live-Telemetry-Cockpit

Stand: Branch `feat/live-telemetry-best-of-breed`, Arbeitsbaum sauber (`git status --porcelain` leer).

## Ausgangsbefund (verifiziert)

| Prüfung | Ergebnis |
|---|---|
| `npm run typecheck` (tsc App + tsconfig.test.json) | ohne Fehler |
| `npm run build` (tsc + vite build) | erfolgreich, 2088 Module, JS 485,67 kB |
| `npm test` (esbuild + Node-TAP-Runner) | 49 von 49 bestanden, 0 Fehler |

Tech-Stack laut `package.json` (Version 0.2.0): React 18, Vite 5, Tailwind 3, `motion`, `lucide-react`, Tauri 2 (`@tauri-apps/api`), TypeScript 5.6. Der Test-Runner ist kein Vitest, sondern ein eigener TAP-Runner über esbuild.

## Spielinstallation (verifiziert)

- Spielordner: `C:\Users\Ivo\Downloads\ABDM\Compressed\The.Spell.Brigade.v1.0.2.16727-OFME\The Spell Brigade\`
- Dieser Ordner liegt nicht in der Steam-Bibliothek. In `steamapps\common` gibt es keinen Eintrag „The Spell Brigade“.
- `BepInEx\` enthält `cache`, `config`, `core`, `interop`, `patchers`, `plugins`, `unity-libs`, `ErrorLog.log`, `LogOutput.log`. Das Spiel lief also schon mit BepInEx.
- `BepInEx\interop\` ist vorhanden. Die Liste ist im Ausgabe-Log gekürzt. Bestätigt sind `Assembly-CSharp.dll` (28160 Byte) und `Il2Cppmscorlib.dll`. Die vollständige Liste und die Symbole kommen in Phase 1.

## Migrationstabelle

### KEEP (1:1 übernehmen)

| Pfad | Begründung |
|---|---|
| `src/components/` (ui.tsx, Ambient.tsx, Crest.tsx, AssetImage.tsx, CommandPalette.tsx, WizardPicker.tsx, SetupWizard.tsx, StatsDialog.tsx, TipsPanel.tsx, ProgressPanel.tsx, RunConfigurator.tsx, BuildPanel.tsx, MapBossPanel.tsx) | Bestehende visuelle Identität und UI-Bausteine. Keine Änderung vor Phase 4. |
| `src/data/` (spells.ts, wizards.ts, realms.ts, augmentations.ts, scrollsAndCovenants.ts, objectivesAndBosses.ts, builds.ts, tips.ts, gameNamesDe.ts) | Datenbestand. Vor der Nutzung in der Rechen-Engine gegen `docs/il2cpp-mapping.md` prüfen, nicht löschen. |
| `src/data/gameNamesDe.ts` und Script `gen:names` | Generierte Lokalisierung. Bleibt erhalten. |
| `src/lib/runLogic.ts`, `labels.ts`, `elementTokens.ts`, `forecast.ts`, `gameLabel.ts`, `nameStyle.ts`, `search.ts`, `spotlight.ts`, `storage.ts`, `exportImport.ts`, `constants.ts` | Lauflogik, Prognose und Namens-Darstellung, durch 49 Tests abgesichert. |
| `src/lib/playerLog.ts` und `src/store/recorder.ts`, `history.ts`, `historyStore.ts`, `indexedDbHistory.ts`, `tauriHistory.ts` | Bestehende Log-Auswertung und Run-Historie. Basis für die Debrief-Ansicht in Phase 5. |
| `src-tauri/src/tail.rs`, `history.rs`, `window.rs`, `update.rs` | Fenster-, Tray-, Update- und Log-Tail-Logik. Die Log-Auswertung bleibt als Quelle für den Modus `REPLAY` erhalten. |
| `src-tauri/src/lib.rs` (Single-Instance, Window-State, Autostart, Updater) | Desktop-Shell. Unverändert. |
| `tests/` (alle `*.test.ts`, `index.ts`, `fixtures/`) | Bestehende Test-Suite (49 Tests). Muss nach jedem Meilenstein grün bleiben. |
| `docs/KONZEPT.md`, `docs/ROADMAP.md` | Bestehende Konzeptdokumente. Ergänzen, nicht ersetzen. |
| `public/favicon.svg`, `.github/workflows/` | Assets und CI. |

### UPGRADE (erweitern oder entkoppeln)

| Pfad | Änderung |
|---|---|
| `src/hooks/useBridge.ts` | Liefert derzeit nur `connected`, `gameState`, `lastUpdate`. Erweitern um Verbindungsstatus `LIVE` / `REPLAY` / `MANUAL` / `WAITING FOR GAME`, Auto-Reconnect-Anzeige und Behandlung der neuen Nachrichtentypen. |
| `src/types/bridge.ts` | Enthält `PluginGameState`, `PluginSpell`, `PluginElement`. Ergänzen um `hello`, `tick_delta`, `combat_event`, `draft_state`, `run_lifecycle`, sobald `protocol/schema.json` steht. |
| `src/components/BridgeStatus.tsx` | Zeigt aktuell „Plugin nicht verbunden / Verbunden / Live · Lv N“. Auf die vier Modi umstellen. |
| `src/App.tsx` | Modusweiche für Context-Morphing (`COMBAT` / `DRAFT` / `PREP_DEBRIEF`) ergänzen. Bestehende Ansichten bleiben über den manuellen Modus erreichbar. |
| `src/components/LiveRunTracker.tsx` | Heute log-basiert. Um Live-Quelle erweitern, Log-Pfad bleibt Fallback. |
| `src/components/InfusionMatrix.tsx`, `src/data/infusions.ts` | Gegen die verifizierten Infusions-Regeln aus Phase 1 prüfen und anpassen. Keine Werte ohne Ground-Truth ändern. |
| `src/lib/runLogic.ts` | Um Rechen-Engine (additiv vs. multiplikativ, Soft-Caps) erweitern, ohne bestehende Funktionen zu ändern. |
| `src/components/MapBossPanel.tsx`, `src/data/objectivesAndBosses.ts` | Anbindung an `hello.map` und Boss-Events. |
| `src/store/` | Adapter-Schicht zwischen Live-Events, Log-Quelle und manueller Eingabe. |
| `src-tauri/src/bridge.rs` | Nimmt Verbindungen an und gibt `State { data }` als JSON weiter. Auf neue Nachrichtentypen erweitern. Port-Konflikt siehe unten. |

### REPLACE (sauber ablösen)

| Pfad | Begründung |
|---|---|
| `plugin/SpellSightBridge/StateReader.cs` | Liest per Reflection über eine feste Liste von Managern (`RunManager`, `GameplayPlayerManager`, `PhaseManager`, `StoreManager` u. a.). Das ist die fragile Variante: Typnamen sind nicht verifiziert, und ein Vollscan alle 0,5 s verletzt das Budget von 0,5 ms. Ersetzt durch Harmony-Postfix-Hooks und Main-Thread-Sampler mit DTO-Kopie nach Phase 1. Gelesene Teile bleiben als Referenz, bis die Hooks stehen. |
| `plugin/SpellSightBridge/Poller.cs` | Lauf per `MonoBehaviour.Update` mit Timer 0,5 s und Hash-Vergleich auf den JSON-String. Ersetzt durch den Sampler-Tick mit Delta-Encoder und Ereignis-Hooks. |
| `plugin/SpellSightBridge/Protocol.cs` | Nachrichtentyp `state` mit vollem Zustand. Ersetzt durch versioniertes Schema (`hello`, `state_snapshot`, `tick_delta`, `combat_event`, `draft_state`, `run_lifecycle`). |
| Port `19789` in `bridge.rs` und `BridgeClient.cs` | Spezifikation verlangt `ws://127.0.0.1:19420/ws`. Siehe Entscheidungspunkt 1. |

### ADD (neu ergänzen)

| Pfad | Inhalt |
|---|---|
| `plugin/` (BepInEx 6 IL2CPP, HarmonyX) | Read-Only-Hooks, Main-Thread-Sampler, `ConcurrentQueue`, WebSocket-Client (Option B, siehe Entscheidungspunkt 1), Delta-Encoder, optionaler JSONL-Recorder. Die bestehende Projektdatei nutzt `Il2Cpp`-Konstruktor (`IntPtr`) und ist damit ein Hinweis auf IL2CPP. Der Build ist noch nicht verifiziert. |
| `protocol/schema.json` und TS-/C#-Typen | Versioniertes Protokoll. |
| `docs/il2cpp-mapping.md` | Nur verifizierte Symbole mit Signatur. Ist in Phase 1 zu erstellen. |
| `tools/inspect-interop/` | Reflection- oder Mono.Cecil-Skript für die Interop-DLLs. |
| `tools/mock-server/` | Szenarien `combat`, `draft_normal`, `draft_infusion`, `coop_friendly_fire`, `boss_and_debrief`. |
| Canvas-Radar (`src/components/TacticalRadar.tsx`, Name vorläufig) | 60 FPS, Interpolation zwischen 10-Hz-Ticks. |
| Rechen-Engine (`src/lib/engine/`) | DPS, Soft-Caps, Infusions-Kompass. Mit Unit-Tests. |
| SQLite-Historie | Keine SQLite-Anbindung erkennbar. Die Historie läuft über IndexedDB, localStorage und `tauriHistory.ts`. SQLite ist neu, bestehende Historie wird per Migration übernommen. |
| `rules/achievements.json` | Erweiterbare Quest- und Achievement-Regeln. |
| `scripts/install-plugin.ps1`, `scripts/dev.ps1` | Install- und Dev-Skripte. Es gibt bereits `scripts/inspect-assembly.ps1` und `scripts/audit.ts`, diese bleiben erhalten. |

## Korrektur Interop-Befund (Zwischenstand Phase 1)

- Die erste Auswertung von `Runtime.dll` war unvollständig, weil `Il2CppInterop.Runtime` nicht aufgelöst werden konnte. Mit dem korrigierten Werkzeug enthält `Runtime.dll` 2993 Typen.
- Dort existieren `RunManager`, `GameplayPlayerManager`, `PhaseManager`, `PartyLevelManager`, `StoreManager`, `ArtifactManager`, `ImprovementsManager`, `ReviveManager`, `SpellEquipper`, `SpellInfusionsTracker`, `SpellImprovementsTracker`, `GameplayEndManager`, `SessionManager` und `ChallengeManager`. Die Namen in `plugin/SpellSightBridge/StateReader.cs` sind also belegt, aber ihre Mitglieder und Signaturen müssen noch geprüft werden.
- `Assembly-CSharp.dll` und `Assembly-CSharp-firstpass.dll` enthalten nur `_PrivateImplementationDetails_`-Typen. Die Spiellogik liegt in `Runtime.dll`.
- Enums mit Werten (verifiziert): `SpellType`, `SpellVariant`, `SpellTargetType`, `FinalUpgradeType`, `ImprovementStat`, `GameplayStatType`, `BossType` (Squid, Toad, Hydra), `BossPhaseState`, `Objective`, `PlayerStatus`, `ReviveSource`, `RunState`, `RunEndReason`.
- Offener Konflikt: Der Port steht in `src-tauri/src/bridge.rs` und `plugin/SpellSightBridge/BridgeClient.cs` auf 19789. Der Auftrag nennt `ws://127.0.0.1:19420/ws`. Das muss vor Phase 2 entschieden werden. (Erledigt: entschieden als Option B, Port 19420, siehe Entscheidungspunkt 1.)

## Entscheidungspunkte

1. **Port und Verbindungsrichtung (entschieden, Option B, verbindlich ab Phase 1):**
   - Port `19420`, Pfad `/ws`.
   - Das Cockpit (`src-tauri/src/bridge.rs`) ist WebSocket-Server auf `ws://127.0.0.1:19420/ws`. Es ist späterer Hub für SQLite-Run-Speicherung und optionalen LAN-Relay.
   - Das BepInEx-Plugin (`plugin/SpellSightBridge`) ist WebSocket-Client mit Exponential-Backoff-Reconnect auf `ws://127.0.0.1:19420/ws`. Es öffnet im Spielprozess keinen Listening-Socket.
   - Der Mock-Harness (`tools/mock-server/`) ist im Testbetrieb WebSocket-Client auf `ws://127.0.0.1:19420/ws` und streamt die 5 Szenarien ins Cockpit.
2. **Test-Framework:** Die Spezifikation nennt Vitest. Das Projekt nutzt einen eigenen TAP-Runner. Mein Vorschlag: bei dem bestehenden Runner bleiben und die Engine-Tests dort ergänzen. Das vermeidet eine zweite Test-Infrastruktur.
3. **Interop-Symbole:** Die Interop-DLLs sind vorhanden. Die Symbolliste folgt in Phase 1. Bis dahin ist keine Aussage über Klassen oder Felder verifiziert.

## Abgleich Plugin-Quellcode und Spielordner-DLL (Phase 1, UPGRADE)

| Prüfpunkt | Befund |
|---|---|
| DLL im Spielordner (`BepInEx\plugins\SpellSightBridge\SpellSightBridge.dll`) | 22016 Byte, SHA256 `09B61917…C414`, Zeitstempel 07.12.2026 22:14:41. |
| Lokaler Build (`plugin/SpellSightBridge/obj/Release/SpellSightBridge.dll`) | Identischer Hash. Die Spielordner-DLL ist also das Ergebnis eines lokalen Builds dieses Repos. |
| Port | Die DLL enthält `ws://127.0.0.1:19789` (per Typ-Inspektion als Konstante `ServerUri` bestätigt), die Zeichenkette `19420` fehlt. |
| Quellcode im HEAD | `BridgeClient.cs` nutzt `ws://127.0.0.1:19420/ws`. Commit `c3418e1` (23:37) ändert gegenüber dem Vorgänger nur diese eine Zeile. Die DLL ist älter als dieser Commit. |
| Modus | Die DLL und der HEAD-Quellcode sind beide WebSocket-**Client**. Das Zielbild verlangt einen `TcpListener`-Server im Plugin. Dieser Teil ist neu. |
| Anzahl Plugins | In `BepInEx\plugins\` liegt nur dieses eine Plugin (`SpellSightBridge\`). Es gibt keine zweite Bridge-DLL. |

Ergebnis: Das „SpellSight Bridge“ aus dem BepInEx-Log (Port 19789) ist der ältere Build von `plugin/SpellSightBridge/`. Es wird in-place aufgerüstet, es kommt kein zweites Plugin dazu. Beim Deployment wird `SpellSightBridge.dll` im selben Ordner überschrieben, damit nie zwei Bridges laden.

### Config-Zugriffspfad (funktioniert laut Log)

Die Werte `StoreSecondsLimit`, `FailedToChooseCountNeededForKick` und `SecondsBeforeWarningAboutKick` im Log stammen nicht aus einer BepInEx-Config. Sie kommen aus `StateReader.DiscoverAndLog()`:

1. `GetType(name)` durchsucht `AppDomain.CurrentDomain.GetAssemblies()` per `asm.GetType(name)`. Die Interop-Typen liegen ohne Namespace in `Runtime.dll`.
2. `FindStaticInstance(type)` sucht eine Singleton-Instanz über `Instance`, `instance`, `Singleton` und `singleton`, danach über Felder.
3. Ist keine Instanz vorhanden (Hauptmenü), listet `LogStaticMembers(type)` die öffentlichen statischen Properties per Reflection (`GetProperties(Public | Static)`). So erscheinen statische Konstanten wie `StoreSecondsLimit = 30` schon ohne laufenden Run.

Dieser Pfad wird in den Runtime-Dumper übernommen und um statische Felder, `ScriptableObject`-Instanzen und `CharacterRankProgression` erweitert. Die Instanzsuche über `FindObjectsOfType` kommt nur zum Einsatz, wenn das Interop-Symbol belegt ist (siehe `docs/il2cpp-mapping.md`).

## Gate 0

- Audit liegt vor (diese Datei).
- Bestehender Build läuft grün (typecheck, build, 49 Tests).
- Feature-Branch ist aktiv.
- Offene Punkte: Entscheidungspunkte 1 und 2.