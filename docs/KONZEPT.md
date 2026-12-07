# Spellsight · Konzept

developed by Ivo · kostenlos, für Ivo und Freunde · Arbeitsstand: [ROADMAP.md](./ROADMAP.md)

Stand: 2026-12-07 · Grundlage: die bestehende Web-App (Vite, React 18, TypeScript strict, Tailwind) und der Log-Import in `src/lib/playerLog.ts`.

## 1. Ziel

Programm installieren, Spiel starten, fertig. Spellsight findet den Fortschritt selbst und zeigt Hilfe, die zum eigenen Stand passt. Pfade, Dev-Server und Datei-Dialog sind nicht nötig.

Spellsight macht Folgendes nicht:
- Es verändert keine Spieldateien und schreibt nicht in Spielstände.
- Es entschlüsselt keine Spielstände.
- Es greift nicht in den Spielprozess ein (keine Injektion, kein Speicherauslesen). Statt eines In-Game-Overlays gibt es ein Fenster, das immer im Vordergrund bleibt.

## 2. Datenquellen

| Quelle | Inhalt | Status |
|---|---|---|
| Player.log | Rang-Blöcke, Run-Start, Run-Ende, Shops pro Run | geprüft (Phase 0), Parser vorhanden |
| Player-prev.log | dasselbe für die vorige Spielsitzung | gleiche Struktur |
| save_meta, save_slot_* | vollständiger Spielstand | verschlüsselt, wird nicht genutzt |
| scripts/data/loc-de.json | interne Namen → Anzeigenamen | aus dem Spiel, nur privat genutzt |

Laut Phase 0 stehen gewählte Zauber, Realm, Covenants, Sieg/Niederlage und die Spielversion nicht im Log. Details stehen in der Roadmap.

## 3. Kernidee: Verlauf statt Momentaufnahme

Player.log beginnt bei jedem Spielstart neu. Spellsight speichert jeden Rang-Block und jeden Run dauerhaft. Daraus entstehen:
- Rang-Zuwachs pro Run und Zauberer und daraus die Prognose „nächster Rang in etwa N Runs“;
- Zauberer, die nie oder lange nicht gespielt wurden;
- Runs und Spielzeit pro Sitzung;
- Shop-Verteilung eines Runs im Vergleich zum eigenen Durchschnitt.

## 4. Funktionen

**Version 1.0**
1. Automatische Erkennung des Log-Ordners (Windows, Linux nativ und Proton, macOS), sonst einmalige manuelle Auswahl.
2. Live-Verfolgung: nur neu angehängte Zeilen lesen (Byte-Offset), Rotation erkennen.
3. Fortschritts-Panel mit Verlauf über Sitzungen.
4. Automatischer Zauberer-Wechsel im HUD, abschaltbar.
5. Kompaktfenster: immer im Vordergrund, Position und Größe werden gespeichert.
6. Globale Tastenkürzel: Fenster ein/aus, Command Palette.
7. Tray-Symbol, optionaler Autostart, nur eine Instanz.

**Version 1.x**
- Regelbasierte Empfehlungen mit Begründung, z. B. „Kavin steht kurz vor Rang 5“.
- Statistikseite pro Zauberer.
- Export/Import des Verlaufs als JSON.
- Deutsch und Englisch.

## 5. Architektur

**Entscheidung: Tauri 2.** Der React-Code bleibt vollständig erhalten, der Installer ist klein, und der Dateizugriff lässt sich per Capabilities auf den Log-Ordner beschränken. Die Web-App bleibt als Variante ohne Installation.

Schichten:
1. **Rust-Kern (src-tauri):** Pfaderkennung, Dateiüberwachung mit der Crate notify, Tail ab Byte-Offset, Rotationserkennung. Die Datei wird mit Lese- und Schreibfreigabe geöffnet, damit das Spiel nie blockiert wird.
2. **Parser (TypeScript, gemeinsam für Desktop und Web):** zeilenweise und zustandsbehaftet (`feed(line)` liefert Events), läuft in einem Web Worker. Muster und Namenszuordnung liegen als JSON pro Spielversion vor.
3. **Speicher:** SQLite (Tauri-SQL-Plugin) auf dem Desktop, IndexedDB im Web, beide hinter derselben Repository-Schnittstelle. Tabellen: sessions, runs, rank_snapshots, store_events, settings. Vor jeder Migration wird automatisch eine Sicherung angelegt.
4. **Oberfläche:** bestehende React-App. Die Komponenten kennen nur die Schnittstelle `LogSource` aus `src/platform/`.

Zielstruktur:

    src/
      platform/     LogSource-Schnittstelle, tauri- und web-Implementierung
      parser/       zeilenweiser Parser, Regeln pro Spielversion, Worker
      store/        Repository-Schnittstelle, SQLite- und IndexedDB-Umsetzung
      insights/     Empfehlungen und Prognosen (reine Funktionen)
      components/   bestehende Panels plus Statistik und Einstellungen
      data/         bestehende Spieldaten
    src-tauri/
      src/paths.rs    Pfaderkennung
      src/watcher.rs  Tail und Rotation
      capabilities/   nur Lesezugriff auf den Log-Ordner
    tests/fixtures/   anonymisierte Log-Ausschnitte pro Spielversion

## 6. Pfaderkennung

| System | Ort |
|---|---|
| Windows | `%USERPROFILE%\AppData\LocalLow\BoltBlasterGames\TheSpellBrigade\` (geprüft) |
| Linux nativ | `~/.config/unity3d/BoltBlasterGames/TheSpellBrigade/` |
| Linux mit Proton | `<Steam-Bibliothek>/steamapps/compatdata/<AppID>/pfx/drive_c/users/steamuser/AppData/LocalLow/BoltBlasterGames/TheSpellBrigade/` |
| macOS | `~/Library/Logs/BoltBlasterGames/TheSpellBrigade/` |

Die Linux- und macOS-Pfade folgen der Unity-Dokumentation und sind ungeprüft. Wird nichts gefunden, hilft ein Assistent bei der manuellen Auswahl.

## 7. Robustheit gegen Spiel-Updates

- Muster und Namenszuordnung als versionierte JSON-Regeln, nicht im Code.
- Selbstdiagnose: Kommen keine Rang-Blöcke, aber viele unbekannte Zeilen, zeigt Spellsight „Log-Format unbekannt“ statt falscher Werte.
- Unbekannte Zauberernamen werden angezeigt.

## 8. Bedienung

- Erster Start: Assistent (Log gefunden, Sprache, Fenstermodus).
- Modi: HUD (drei Spalten), Kompakt (aktueller Run, aktiver Zauberer, nächster Rang), Statistik.
- Bestehendes bleibt: dunkles Design, Dichte Standard/Ultra, Command Palette (Strg+K), Tastaturbedienung, sichtbarer Fokus, `aria`-Attribute.

## 9. Datenschutz und Sicherheit

- Alles bleibt lokal. Die einzige Netzwerkverbindung ist die abschaltbare Update-Prüfung. Keine Telemetrie.
- Lesezugriff nur auf den Log-Ordner, kein Shell-Zugriff aus der Oberfläche, strikte Content-Security-Policy.
- Pfade und Benutzernamen aus dem Log werden weder gespeichert noch exportiert.
- Updates sind mit einem eigenen Tauri-Updater-Schlüssel signiert. Der Schlüssel liegt nur im CI-Secret-Speicher.

## 10. Qualitätssicherung

- Golden Tests für den Parser mit anonymisierten Log-Ausschnitten.
- Sonderfälle: abgeschnittene letzte Zeile, Rotation während des Lesens, leeres Log, Log ohne Rang-Block, unbekannter Zauberer, Log über 50 MB.
- Empfehlungsregeln als reine Funktionen mit festen Verläufen testen.
- CI über GitHub Actions: Typprüfung, Tests, Build für Windows, Linux und macOS.

## 11. Verteilung (kostenlos, privat)

- Windows: NSIS-Installer über GitHub Releases, ohne Code-Signing. SmartScreen warnt beim ersten Start: „Weitere Informationen“ → „Trotzdem ausführen“.
- Linux: AppImage. macOS: `.dmg` ohne Notarisierung (Rechtsklick → Öffnen).
- Die Web-Variante bleibt auf GitHub Pages (heutige `base: './'`-Konfiguration).
- Keine öffentliche Veröffentlichung, deshalb keine Lizenzwahl und keine Rückfrage zu `loc-de.json` nötig.

## 12. Risiken

- Spiel-Updates können das Log-Format ändern. Gegenmaßnahmen stehen in Abschnitt 7.
- Linux- und macOS-Pfade sind ungeprüft.
- Das Log enthält keine Zauber- oder Realm-Auswahl. Der Run-Tracker bleibt deshalb teilweise manuell.