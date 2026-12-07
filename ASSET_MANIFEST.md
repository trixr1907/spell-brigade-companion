# Asset-Manifest: Spellsight

Stand: Projektprüfung vor dem Visual- und Motion-Polish-Pass.

## Ist-Zustand

- Der Ordner `public/assets/` existiert nicht.
- Im Ordner `public/` liegt nur `favicon.svg`.
- Im Quellcode unter `src/` gibt es keine Verweise auf Rasterbilder (`.png`, `.jpg`, `.webp`, `.avif`).
- Alle Bild-Slots nutzen deshalb einen gestalteten SVG-Fallback: ein Wappen oder Element-Icon mit farbigem Glow.

## Erwartete Assets

Die Pfade gelten ab `public/assets/`. Sobald eine Datei am Pfad liegt, zeigt die App sie an. Fehlt sie, greift der Fallback.

| Kategorie | Anzahl laut Projekt | Erwarteter Pfad | Status | Fallback |
|---|---|---|---|---|
| Hero-Art (Key-Art-Backdrop) | 1 | `assets/hero/key-art.webp` | fehlt | Radial-Gradient und Vignette, ohne Bild voll nutzbar |
| Zauberer (Wizards) | 16 (`src/data/wizards.ts`) | `assets/wizards/<wizardId>.webp` | fehlt | Wappen mit Zauberer-Farbe und Initialen |
| Zauber (Spells) | 24 (`src/data/spells.ts`) | `assets/spells/<spellId>.webp` | fehlt | Element-Icon, falls ein Element bekannt ist, sonst neutrales Wappen |
| Elemente | 5 (`fire`, `lightning`, `acid`, `ice`, `dark`) | `assets/elements/<elementId>.svg` | fehlt | Eigenes SVG-Icon pro Element mit Icon-Aura |
| Element-Kombinationen | 15 Advanced Infusions (`src/data/infusions.ts`) | `assets/infusions/<infusionId>.webp` | fehlt | Zwei überlagerte Element-Punkte |
| Relikte (Relics) | 29 Scrolls (`src/data/scrollsAndCovenants.ts`, im Early Access „Relics“ genannt) | `assets/relics/<relicId>.webp` | fehlt | Neutrales Rauten-Wappen |

## Hinweise

- Die Element-Farben stehen in `src/data/infusions.ts` (`ELEMENTS`). Die Design-Tokens übernehmen diese Werte.
- Die Dateinamen müssen den IDs aus den Datendateien exakt entsprechen.
- Die Kombinationen Plasma, Wildfire, Hellfire und Void erhalten Tokens aus den Element-Paaren in den Infusions-Daten.