# Spellsight · Roadmap

developed by Ivo · kostenlos, für Ivo und Freunde · Konzept: [KONZEPT.md](./KONZEPT.md)

Diese Datei ist der verbindliche Arbeitsstand. Sie wird nach jedem Arbeitsschritt aktualisiert.
Ein neuer Schritt beginnt immer bei „Nächster Schritt“.

## Status

| Phase | Inhalt | Status |
|---|---|---|
| 0 | Log-Format analysieren | erledigt (2026-12-07) |
| 0.5 | Branding: Spellsight, „developed by Ivo“ in Titel, package.json und App-Kopfzeile | erledigt (2026-12-07) |
| 1 | Zeilenweiser Parser, Regeln als JSON, Tests mit Beispiel-Logs | erledigt (2026-12-07) |
| 2 | Plattformschicht `LogSource`, Speicher-Schnittstelle, IndexedDB-Verlauf | erledigt (2026-12-07) |
| 3 | Tauri-2-Programm: Pfaderkennung, Tail, Rotation, SQLite | fertig (Test im laufenden Fenster steht aus) |
| 4 | Kompaktfenster, Always-on-top, Tray, globale Hotkeys, Einrichtungsassistent | fertig bis auf den Test im laufenden Fenster |
| 5 | Statistikseite, Prognosen, Empfehlungen mit Begründung | erledigt (2026-12-07, Test im Programm durch Ivo bestanden) |
| 6 | Installer über GitHub Releases, Auto-Update, CI | erledigt (2026-12-07, Update von 0.1.0 auf 0.1.1 durch Ivo bestätigt) |

## Nächster Schritt

Alle Phasen 0 bis 6 sind abgeschlossen. Der Endnutzer-Feinschliff ist erledigt (2026-12-07): Meldung „Log-Format unbekannt“ und README mit SmartScreen-Hinweis. Offen und von Ivo zu entscheiden:
1. Version 1.x: Export und Import des Verlaufs als JSON, Englisch als zweite Sprache.
2. Linux- und macOS-Pfade: bisher ungeprüft, braucht Zugriff auf diese Systeme.

Phase 4:
1. Nur eine Instanz, Fensterposition und -größe speichern, Tray-Symbol mit „Immer im Vordergrund“, globales Tastenkürzel `Strg+Alt+S` (erledigt 2026-12-07, Test im Fenster steht aus).
2. Kompaktmodus in der Oberfläche: aktueller Run, aktiver Zauberer, nächster Rang. Umschalten per Tray und Command Palette (erledigt 2026-12-07 über Tray, Knopf „Kompakt“, „HUD-Ansicht“ und den Befehl „Kompaktmodus umschalten“ in der Command Palette. Test im Fenster steht aus).
3. Optionaler Autostart (`tauri-plugin-autostart`), schaltbar im Tray (erledigt 2026-12-07, Test im Fenster steht aus).
4. Einrichtungsassistent beim ersten Start: Log gefunden, Sprache, Fenstermodus (erledigt 2026-12-07 mit drei Schritten: „Player.log“, „Spielnamen“ und „Ansicht“. Test im Fenster steht aus).
5. Test im laufenden Fenster für Phase 3 und 4 durch Ivo: bestanden (2026-12-07).

## Phase 0 · Ergebnisse

Grundlage: Player.log (34 168 Zeilen) und Player-prev.log (27 260 Zeilen), Spielversion 1.0.2.16727, Unity 6000.0.74f1.

| Muster | Bedeutung | Vorkommen in Player.log |
|---|---|---|
| `<Name> \| Rank: <n> \| Progress to next rank: <p>%` | Rang-Block, ein Eintrag pro Zauberer | 7 Blöcke |
| `[PlayerRespawners] Initialized with` | Run-Start | 8× |
| `[StoreManager] Not showing stores, run is ending!` | Run-Ende (nicht bei jedem Run) | 1× |
| `[StoreManager] Entering a <Art> Store` | Shop betreten | 21× NewSpell, 11× Infusion, 8× Artifact |
| `[StoreManager] Starting StoreRpc for a <Art> Store` | Shop im Co-Op/Host-Pfad | 8× Artifact |
| `Initialize engine version: …` | Unity-Version, keine Spielversion | 1× |

Nicht im Log gefunden: gewählte Zauber, Infusionen, Realm, Covenants, Sieg/Niederlage, Spielversion.
Folge: Der Live-Run-Tracker kann sich nicht selbst ausfüllen. Automatisch erkennbar sind nur „welcher Zauberer hat Fortschritt gemacht“ und „wie viele Shops welcher Art“.

Zauberer: loc-de.json kennt 15 Zauberer plus `Character_Locked`. Das Log nennt dieselben 15. Eugenie gibt es in Version 1.0.2.16727 nicht.

Einschränkung: Die Suche lief über Schlüsselwörter. Zeilen ohne diese Wörter wurden nicht ausgewertet.

## Entscheidungen

| Datum | Entscheidung |
|---|---|
| 2026-12-07 | Produktname **Spellsight**, Zusatz „developed by Ivo“ |
| 2026-12-07 | Kostenlos, nur privat für Ivo und Freunde: kein Code-Signing, keine Lizenzwahl, keine öffentliche Veröffentlichung |
| 2026-12-07 | Desktop-Variante mit Tauri 2, Web-Variante bleibt aus demselben Code |
| 2026-12-07 | Spielstände werden nicht entschlüsselt, nur Player.log wird gelesen |
| 2026-12-07 | Paketname `spell-brigade-companion` in package.json bleibt (nur intern sichtbar, spart Änderungen an package-lock.json) |

## Protokoll

- **2026-12-07:** Endnutzer-Feinschliff: Der Tracker setzt `formatUnknown`, wenn nach 2000 nicht leeren Zeilen weder Rang-Block, Run-Start, Shop noch Zauberer erkannt wurde. Das Panel zeigt dann „Log-Format unbekannt“ (`src/lib/playerLog.ts`, `src/components/ProgressPanel.tsx`). Neuer Test in `tests/formatCheck.test.ts`. `README.md` mit Installation, SmartScreen-Hinweis und Hinweis zum Log-Format angelegt. `npm test`: 49 von 49 bestanden, `npx tsc --noEmit` ohne Fehler. Offen: Test der Meldung im laufenden Programm.

- **2026-12-07:** Ivo hat bestätigt, dass das Auto-Update von 0.1.0 auf 0.1.1 funktioniert und die Tests im laufenden Fenster (Phasen 3 bis 5) bestanden sind. Phase 6 ist damit abgeschlossen.
- **2026-12-07:** Phase 6: Versionsanzeige „v<Version>“ in der Kopfzeile von `RunConfigurator` (Version über `getVersion()` aus Tauri, im Browser leer). Version in `package.json` und `tauri.conf.json` auf 0.1.1 gesetzt, auf `main` gepusht, Tag `v0.1.1` angelegt. CI, Deploy auf GitHub Pages und Release-Workflow liefen erfolgreich. Der Release-Entwurf enthielt `latest.json`, den NSIS-Installer, die MSI und die `.sig`-Dateien. Er wurde veröffentlicht und ist „Latest“. Offen: Update von 0.1.0 auf 0.1.1 auf Ivos PC prüfen.
- **2026-12-07:** Phase 6: Secret `TAURI_SIGNING_PRIVATE_KEY` mit `gh secret set` direkt aus `%USERPROFILE%\.tauri\spellsight.key` im Repo `trixr1907/spell-brigade-companion` angelegt, `gh secret list` bestätigt es. Offen: Workflows committen und pushen, dann den ersten Release über einen Tag `v<Version>` auslösen und den Entwurf freigeben.
- **2026-12-07:** Phase 6, Auto-Update: Schlüsselpaar ohne Passwort mit `tauri signer generate` erzeugt, abgelegt außerhalb des Projekts unter `%USERPROFILE%\.tauri\spellsight.key` (privat) und `spellsight.key.pub` (öffentlich). `tauri-plugin-updater` ist in `Cargo.toml` und `lib.rs` eingetragen. `tauri.conf.json` enthält den öffentlichen Schlüssel, `createUpdaterArtifacts: true` und als Update-Adresse `releases/latest/download/latest.json`; `installMode` ist `passive`. `src-tauri/src/update.rs` prüft nur im Release-Programm beim Start auf ein Update, installiert es und startet neu. `release.yml` liest `TAURI_SIGNING_PRIVATE_KEY` aus dem GitHub-Secret und setzt das Passwort leer. `cargo check --release` ohne Fehler, `cargo test` mit 9 bestandenen Tests. Offen: Secret `TAURI_SIGNING_PRIVATE_KEY` auf GitHub anlegen. Ein lokales `tauri build` braucht ab jetzt ebenfalls `TAURI_SIGNING_PRIVATE_KEY` als Umgebungsvariable, sonst bricht die Signierung ab.
- **2026-12-07:** Phase 6: `.github/workflows/ci.yml` läuft bei Push auf `main`, bei Pull Requests und manuell. Der Job „web“ (Ubuntu) führt Typprüfung, Tests und Web-Build aus, der Job „desktop“ (Windows) Web-Build und `cargo test`. `.github/workflows/release.yml` startet bei Tags `v*`. Es prüft, ob der Tag zu den Versionen in `package.json` und `tauri.conf.json` passt, führt Typprüfung und Tests aus und baut dann mit `tauri-apps/tauri-action` den Windows-Installer als Release-Entwurf. `deploy.yml` für GitHub Pages bleibt unverändert. Lokal: `cargo test` mit 9 bestandenen Tests. Offen: Auto-Update (`tauri-plugin-updater`) braucht ein Schlüsselpaar aus `tauri signer generate`, den öffentlichen Schlüssel in `tauri.conf.json` und den privaten als GitHub-Secret `TAURI_SIGNING_PRIVATE_KEY`. Die Workflows laufen erst, wenn sie committet und gepusht sind.
- **2026-12-07:** Phase 5: Statistikseite als Dialog `StatsDialog` (`src/components/StatsDialog.tsx`), geöffnet über den Befehl „Statistik öffnen“ in der Schnellsuche (Strg+K). Sie zeigt einen Überblick (Runs, Zeitraum, Rang-Zuwachs gesamt, gespielte Zauberer) und eine Tabelle pro Zauberer mit aktuellem Rang, Runs mit Anteil, Ø Zuwachs, bestem Run und dem Datum des letzten Zuwachses. Ein Klick auf einen Namen zeigt den Rang-Verlauf als Linie und die letzten 8 Rang-Stände. Die Berechnung steckt in reinen Funktionen in `src/insights/stats.ts`, die Tests in `tests/stats.test.ts`. Abweichung von KONZEPT.md: Die Statistik ist ein Dialog und kein dritter Modus neben HUD und Kompakt. So liest das Fortschritts-Panel das Log ohne Unterbrechung weiter. Typprüfung ohne Fehler, 47 Tests bestehen.
- **2026-12-07:** Phase 5: Neuer Abschnitt „Empfehlungen“ im Fortschritts-Panel (`RecommendationsView` in `src/components/ProgressPanel.tsx`), direkt über „Letzte Runs“. Er zeigt höchstens 5 Einträge mit Titel und Begründung und ist in der Kompaktansicht ausgeblendet. Die Empfehlungen werden neu berechnet, sobald sich Verlauf oder Rang-Stand ändern. Das Alter für „lange nicht gespielt“ zählt also ab dem letzten Einlesen. Typprüfung ohne Fehler, 43 Tests bestehen.
- **2026-12-07:** Phase 5 begonnen: reine Funktion `recommend()` in `src/insights/recommendations.ts`. Regeln: „kurz vor dem nächsten Rang“ (Prognose höchstens 2 Runs), „lange nicht gespielt“ (letzter Rang-Zuwachs vor 14 oder mehr Tagen), „noch nicht gespielt“ (kein Zuwachs in mindestens 5 gespeicherten Runs). Jede Empfehlung hat eine Begründung, pro Zauberer gibt es höchstens eine. Im Code gibt es keinen Höchstrang, deshalb hat „kurz vor dem nächsten Rang“ keine Obergrenze. Tests in `tests/recommendations.test.ts`. Typprüfung ohne Fehler, 43 Tests bestehen.
- **2026-12-07:** Phase 4, Schritt 4 abgeschlossen: neue Einstellung `UiSettings.nameStyle` (`de` = deutscher Name mit Original, `en` = nur englisches Original, ungültige Werte fallen auf `de` zurück). Die Einstellung wird über `NameStyleContext` (`src/lib/nameStyle.ts`) an `GameName` und `OrigBadge` verteilt. `gameLabel` bekommt sie als Parameter, so auch in `LiveRunTracker` und `RunConfigurator`. `WizardPicker` und die Suche finden weiter beide Sprachen. Im Assistenten gibt es den neuen Schritt „Spielnamen“ mit Beispiel, in der Command Palette den Befehl „Spielnamen umschalten“ (`command:toggle-names`). Neue Tests in `tests/gameLabel.test.ts`, `tests/storage.test.ts` erweitert. Typprüfung ohne Fehler, 37 Tests bestehen.
- **2026-12-07:** Phase 4, Schritt 4: Einrichtungsassistent `src/components/SetupWizard.tsx` mit zwei Schritten. Schritt „Player.log“: Pfad aus `player_log_path`, im Browser ein Hinweis zur Dateiauswahl. Schritt „Ansicht“: HUD oder Kompakt, wirkt sofort. Neues Feld `UiSettings.setupDone`. Ohne gespeicherte Einstellungen ist es `false`, ältere Einstellungen ohne das Feld gelten als eingerichtet. Über den Befehl „Einrichtung erneut öffnen“ (`command:setup`) in der Command Palette lässt sich der Assistent wieder aufrufen. Neue Tests in `tests/storage.test.ts`. Typprüfung ohne Fehler, 34 Tests bestehen.
- **2026-12-07:** Phase 4, Schritt 3: Autostart über `tauri-plugin-autostart`, nur auf der Rust-Seite eingebunden, also ohne zusätzliche Rechte für die Oberfläche. Im Tray gibt es das Häkchen „Mit Windows starten“. Es liest beim Start den tatsächlichen Zustand aus und springt bei einem Fehler zurück. Standardmäßig aus. Clippy ohne Warnungen, `tauri build --no-bundle` läuft durch.
- **2026-12-07:** Command Palette kennt Befehle: neue Suchart `command` (Anzeige „Befehl“, ohne Bewertungsplakette). Erster Befehl `command:toggle-compact`, ausgeführt in `onPick` in `App.tsx`. Typprüfung ohne Fehler, 31 Tests bestehen.
- **2026-12-07:** Phase 4, zweiter Teil: Kompaktmodus. `UiSettings.viewMode` (`hud` | `compact`). Gespeicherte Einstellungen ohne diesen Wert starten im HUD-Modus. `ProgressPanel` bekommt `compact`, zeigt dann nur den Rang des aktiven Zauberers (ersatzweise den zuletzt gespielten) und blendet den Verlauf aus. Das Panel bleibt eingehängt, damit Player.log weiter mitgelesen wird. Umschalten über den Knopf „Kompakt“ in `RunConfigurator`, über „HUD-Ansicht“ in der kompakten Kopfzeile und über den Tray-Eintrag „Kompaktmodus umschalten“ (Ereignis `toggle-compact`, Empfänger in `src/platform/tauriWindow.ts`). Typprüfung ohne Fehler, 31 Tests bestehen, Clippy ohne Warnungen, `tauri build --no-bundle` läuft durch.
- **2026-12-07:** Phase 4, erster Teil: `src-tauri/src/window.rs` mit Tray-Symbol (Linksklick blendet ein/aus, Menü „Anzeigen/Ausblenden“, „Immer im Vordergrund“, „Beenden“) und globalem Tastenkürzel `Strg+Alt+S`. Ist das Kürzel belegt, startet die App ohne Kürzel. Plugins `single-instance` (ein zweiter Start holt das Fenster nach vorn), `window-state` (Position und Größe werden gespeichert, die Sichtbarkeit nicht) und `global-shortcut`. Tauri-Feature `tray-icon`. Clippy ohne Warnungen, 9 Rust-Tests bestehen, `tauri build --no-bundle` läuft durch.
- **2026-12-07:** Phase 3, zweiter Teil: Verlauf im Desktop-Programm in SQLite (`rusqlite` 0.43 mit `bundled`, Datei `history.sqlite3` im App-Datenordner `%APPDATA%\dev.ivo.spellsight`). `src-tauri/src/history.rs` stellt die sechs Operationen von `HistoryRepository` als Tauri-Befehle bereit. Das Schema wird über `PRAGMA user_version` versioniert. `src/store/tauriHistory.ts` prüft jeden gelesenen Datensatz mit den vorhandenen sanitize-Funktionen. `historyStore.ts` wählt im Desktop-Programm SQLite und im Browser IndexedDB. Lässt sich die Datenbank nicht öffnen, hält die App den Verlauf nur im Arbeitsspeicher. 9 Rust-Tests und 31 JS-Tests bestehen, Clippy läuft ohne Warnungen.
- **2026-12-07:** Phase 3, erster Teil: Tauri-2-Grundgerüst unter `src-tauri/` (Identifier `dev.ivo.spellsight`, Fenster 1200×800, Crate `spellsight`). `src-tauri/src/tail.rs` ermittelt den Pfad zu Player.log aus `USERPROFILE`. Die Oberfläche kann keinen eigenen Pfad übergeben. Ein Hintergrund-Thread prüft die Datei alle 500 ms und schickt vollständige Zeilen über einen Tauri-Channel. Ist die Datei kürzer geworden oder hat sich ihr Erstellungsdatum geändert, gilt das als Spielneustart, und das Programm liest von vorn. `src/platform/tauriLogSource.ts` setzt `LogSource` für das Desktop-Programm um. Das Fortschritts-Panel verbindet sich dort beim Start selbst. 4 Rust-Tests und 31 JS-Tests bestehen, `cargo check` und `npm run build` laufen ohne Fehler.
- **2026-12-07:** Schaltfläche „Verlauf löschen“ im Fortschritts-Panel. Sie erscheint nur, wenn Runs gespeichert sind, fragt vor dem Löschen nach und leert beide IndexedDB-Tabellen. Die Testdateien werden jetzt typgeprüft: `tsconfig.test.json` erweitert `tsconfig.json` um `tests` und die Node-Typen (`@types/node@^22`, passend zu Node 22). `tests/env.d.ts` deklariert die `.log`-Fixtures als Text. `npm run typecheck` prüft App und Tests. `npm test` führt 31 Tests aus, alle bestanden.
- **2026-12-07:** Verlaufs- und Prognoseansicht im Fortschritts-Panel. `src/lib/forecast.ts` berechnet pro Zauberer den durchschnittlichen Zuwachs aus den letzten 10 Runs mit Zuwachs und schätzt daraus die Runs bis zum nächsten Rang. Unter jeder Rang-Leiste steht jetzt „nächster Rang in ca. N Runs“. Der Abschnitt „Letzte Runs“ zeigt die 5 neuesten gespeicherten Runs mit Shops und Zuwachs. Beim Live-Mitlesen lädt die App den Verlauf nur nach einem neuen Rang-Block neu. `npm test` führt 31 Tests aus, alle bestanden.
- **2026-12-07:** Phase 2 abgeschlossen. `src/platform/logSource.ts` definiert `LogSource` und `LineSplitter`. `src/platform/webLogSource.ts` liest bei jeder Abfrage nur die neu angehängten Bytes und beginnt nach einem Spielneustart von vorn. Das Fortschritts-Panel füttert `ProgressTracker` jetzt Zeile für Zeile. Der Verlauf liegt in IndexedDB (`sbc.history`, Tabellen `rank_snapshots` und `runs`). Ohne IndexedDB hält die App ihn im Arbeitsspeicher. `HistoryRecorder` speichert einen Rang-Stand nur, wenn er bei mindestens einem Zauberer weiter ist als der zuletzt gespeicherte. So entstehen beim erneuten Einlesen keine Duplikate. Der alte Stand aus `sbc.progress.v1` wird einmalig übernommen. `npm test` führt 26 Tests aus, alle bestanden.
- **2026-12-07:** Phase 1 abgeschlossen. Zeilenweiser Parser in `src/parser/lineParser.ts`, Regeln in `src/parser/rules/1.0.2.16727.json` mit Prüfung in `src/parser/rules.ts`. `parsePlayerLog` nutzt den neuen Parser. Eugenie wird als „nicht in Version 1.0.2.16727“ angezeigt. `npm test` führt 11 Tests aus, alle bestanden. Die gebündelte Testdatei wird direkt mit `node` gestartet, weil `node --test` Pfade unter `node_modules` nicht findet.
- **2026-12-07:** Branding abgeschlossen: Titel in index.html, Beschreibung in package.json, Schriftzug „SPELLSIGHT · developed by Ivo“ in der Kopfzeile (`src/components/RunConfigurator.tsx`). Phase 1 begonnen.
- **2026-12-07:** Phase 0 abgeschlossen. `docs/` angelegt, KONZEPT.md und ROADMAP.md geschrieben.
- **2026-12-06:** Log-Import (`src/lib/playerLog.ts`, `src/components/ProgressPanel.tsx`) in die Web-App eingebaut; Typprüfung und Build ohne Fehler.