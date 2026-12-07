/**
 * Flache UI-Übersetzungen für Spellsight.
 * Platzhalter: {0}, {1}, … werden zur Laufzeit ersetzt.
 */

const de = {
  /* ---- App / General -------------------------------------------------- */
  'app.search': 'Suche',
  'app.searchTooltip': 'Suche (⌘ K)',
  'app.hudView': 'HUD-Ansicht',
  'app.compactTitle': 'Spellsight · Kompakt',

  /* ---- Setup Wizard --------------------------------------------------- */
  'setup.welcome': 'Willkommen bei Spellsight',
  'setup.subtitle': 'Dein Companion für The Spell Brigade',
  'setup.step': 'Schritt {0} von {1}',
  'setup.next': 'Weiter',
  'setup.back': 'Zurück',
  'setup.finish': "Los geht's",
  'setup.skip': 'Überspringen',
  'setup.nameQuestion': 'Wie sollen Spiel-Namen angezeigt werden?',
  'setup.nameHint':
    'Steuert, ob Zauber, Zauberer usw. mit dem deutschen In-Game-Namen oder nur im englischen Original angezeigt werden.',
  'setup.nameOptionDe': 'Deutsch + Original',
  'setup.nameOptionEn': 'Nur Englisch',
  'setup.viewQuestion': 'Welche Ansicht bevorzugst du?',
  'setup.viewHint':
    'HUD zeigt alle Panels gleichzeitig. Kompakt zeigt nur den aktiven Bereich — besser auf kleinen Bildschirmen.',
  'setup.viewHud': 'HUD',
  'setup.viewCompact': 'Kompakt',
  'setup.logTitle': 'Fortschrittsdatei',
  'setup.logHint':
    'Spellsight kann den Rang-Fortschritt automatisch aus der Spielprotokoll-Datei lesen.',
  'setup.logChecking': 'Prüfe …',
  'setup.logFound': 'Datei gefunden: {0}',
  'setup.logMissing':
    'Datei nicht gefunden. Du kannst Spellsight trotzdem nutzen — der Fortschritt wird dann nicht automatisch verfolgt.',
  'setup.logBrowser': 'Die automatische Erkennung steht nur in der Desktop-Version zur Verfügung.',
  'setup.logError': 'Fehler beim Prüfen der Datei.',
  'setup.logFoundIntro':
    'Das Desktop-Programm liest diese Datei automatisch mit:',
  'setup.logAutoHint':
    'Das Spiel legt die Datei beim Start an. Bleibt der Fortschritt leer, starte das Spiel einmal.',
  'setup.nameExamplePrefix': 'Beispiel:',
  'setup.viewHudDesc':
    'Alle Panels sind nebeneinander sichtbar — ideal für große Bildschirme.',
  'setup.viewCompactDesc':
    'Nur der aktive Bereich wird angezeigt — spart Platz auf kleinen Bildschirmen.',

  /* ---- Run Configurator ----------------------------------------------- */
  'run.newRun': 'Neuer Run',
  'run.players2': '2 Spieler',
  'run.players3': '3 Spieler',
  'run.players4': '4 Spieler',
  'run.tabBuild': 'Build',
  'run.tabInfusions': 'Infusionen',
  'run.tabMap': 'Map & Bosse',
  'run.tabTips': 'Run-Tipps',
  'run.covenants': 'Covenants',
  'run.navigation': 'Bereiche',
  'run.densityUltra': 'Ultra-Kompakt',
  'run.densityStandard': 'Standard',
  'run.mode.solo': 'Solo',
  'run.mode.coop': 'Co-Op',
  'run.outfit.standard': 'Standard',
  'run.outfit.ascension': 'Ascension',

  /* ---- Stats Dialog --------------------------------------------------- */
  'stats.title': 'Statistik',
  'stats.close': 'Statistik schließen',
  'stats.loading': 'Verlauf wird geladen …',
  'stats.error':
    'Der Verlauf konnte nicht geladen werden. Details stehen in der Konsole.',
  'stats.empty':
    'Noch keine Runs gespeichert. Die Statistik füllt sich, sobald das Fortschritts-Panel einen Run mit Rang-Zuwachs erkannt hat.',
  'stats.runs': 'Runs',
  'stats.period': 'Zeitraum',
  'stats.totalGain': 'Rang-Zuwachs gesamt',
  'stats.wizardsPlayed': 'Zauberer gespielt',
  'stats.rank': 'Rang',
  'stats.ranks': 'Ränge',
  'stats.perWizard': 'Pro Zauberer',
  'stats.tableCaption':
    'Statistik pro Zauberer. Zuwachs in Prozentpunkten, 1 Rang entspricht 100.',
  'stats.colWizard': 'Zauberer',
  'stats.colCurrent': 'Aktuell',
  'stats.colRuns': 'Runs',
  'stats.colAvgGain': 'Ø Zuwachs',
  'stats.colBestRun': 'Bester Run',
  'stats.colLast': 'Zuletzt',
  'stats.gainHint':
    'Zuwachs in Prozentpunkten (1 Rang = 100). Klick auf einen Namen zeigt den Rang-Verlauf.',
  'stats.rankHistory': 'Rang-Verlauf',
  'stats.noRankData': 'Für {0} ist noch kein Rang-Stand gespeichert.',
  'stats.rankChartLabel': 'Rang-Verlauf von {0} über {1} Rang-Stände',
  'stats.of': 'von',

  /* ---- Export / Import ------------------------------------------------ */
  'stats.export': 'Exportieren',
  'stats.import': 'Importieren',
  'stats.exportTooltip': 'Verlauf als JSON exportieren',
  'stats.importTooltip': 'Verlauf aus JSON importieren',
  'stats.importConfirm': 'Der bestehende Verlauf wird ersetzt. Fortfahren?',
  'stats.importSuccess': 'Verlauf importiert: {0} Rang-Stände, {1} Runs.',
  'stats.importError': 'Import fehlgeschlagen. Ungültiges Dateiformat.',

  /* ---- Command Palette ------------------------------------------------ */
  'cmd.label': 'Schnellsuche',
  'cmd.placeholder': 'Zauberer, Zauber, Infusion suchen …',
  'cmd.noResults': 'Kein Ergebnis',
  'cmd.resultCount': '{0} Ergebnis',
  'cmd.resultCountPlural': '{0} Ergebnisse',
  'cmd.enterHint': 'Enter zum Öffnen',

  /* ---- Build Panel ---------------------------------------------------- */
  'build.recommended': 'Empfohlener Build',
  'build.noBuild': 'Kein Build ausgewählt',
  'build.startSpell': 'Start-Zauber',
  'build.coreSpells': 'Kern-Zauber',
  'build.statPriority': 'Statistik-Priorität',
  'build.augmentations': 'Augmentierungen',
  'build.risk': 'Risiko',
  'build.coopOnly': 'Nur Co-Op',
  'build.notes': 'Hinweise',
  'build.tags': 'Tags',
  'build.fits': 'Passend für',
  'build.infusions': 'Infusionen',
  'build.banPin': 'Auswahl-Steuerung',
  'build.slot': 'Slot',
  'build.startingSpell': 'Startzauber',

  /* ---- Tips Panel ----------------------------------------------------- */
  'tips.title': 'Run-Tipps',
  'tips.noTips': 'Keine Tipps für diese Konfiguration.',

  /* ---- Map & Bosses --------------------------------------------------- */
  'map.title': 'Map & Bosse',
  'map.objectives': 'Objectives',
  'map.chests': 'Truhen',
  'map.boss': 'Boss',
  'map.bosses': 'Bosse',
  'map.realmInfo': 'Realm-Info',

  /* ---- Live Run Tracker ----------------------------------------------- */
  'live.title': 'Live-Tracker',
  'live.waiting': 'Warte auf Spieldaten …',
  'live.runActive': 'Run aktiv',
  'live.runEnded': 'Run beendet',

  /* ---- Progress Panel ------------------------------------------------- */
  'progress.title': 'Fortschritt',
  'progress.rank': 'Rang',
  'progress.noData': 'Noch keine Rang-Daten.',

  /* ---- Infusion Matrix ------------------------------------------------ */
  'infusion.title': 'Infusions-Matrix',
  'infusion.element': 'Element',
  'infusion.effect': 'Effekt',

  /* ---- Labels (archetype) --------------------------------------------- */
  'label.archetype.multi-hit': 'Multi-Hit',
  'label.archetype.high-base': 'Hoher Grundschaden',
  'label.archetype.aoe': 'Flächenschaden (AoE)',
  'label.archetype.dot': 'Schaden über Zeit',
  'label.archetype.single-target': 'Einzelziel',
  'label.archetype.melee': 'Nahkampf',

  /* ---- Labels (source) ------------------------------------------------ */
  'label.source.spielwert': 'Spielwert',
  'label.source.community': 'Community-Meta',
  'label.source.unverifiziert': 'Unverifiziert',

  /* ---- Labels (tip category) ------------------------------------------ */
  'label.tipCategory.wizard': 'Zauberer',
  'label.tipCategory.realm': 'Realm',
  'label.tipCategory.objective': 'Objectives',
  'label.tipCategory.boss': 'Bosse',
  'label.tipCategory.coop': 'Solo/Co-Op',
  'label.tipCategory.covenant': 'Covenants',

  /* ---- Labels (search kind) ------------------------------------------- */
  'label.searchKind.wizard': 'Zauberer',
  'label.searchKind.spell': 'Zauber',
  'label.searchKind.infusion': 'Infusion',
  'label.searchKind.element': 'Element',
  'label.searchKind.scroll': 'Scroll',
  'label.searchKind.covenant': 'Covenant',
  'label.searchKind.build': 'Build',
  'label.searchKind.boss': 'Boss',
  'label.searchKind.realm': 'Realm',
  'label.searchKind.objective': 'Objective',
  'label.searchKind.command': 'Befehl',

  /* ---- Labels (ban/pin) ----------------------------------------------- */
  'label.banPin.ban': 'Ban',
  'label.banPin.pin': 'Pin',
  'label.banPin.situativ': 'Situativ',

  /* ---- Labels (outfit fit) -------------------------------------------- */
  'label.outfitFit.standard': 'Standard',
  'label.outfitFit.ascension': 'Ascension',
  'label.outfitFit.beide': 'Beide Outfits',

  /* ---- Labels (mode fit) ---------------------------------------------- */
  'label.modeFit.solo': 'Solo',
  'label.modeFit.coop': 'Co-Op',
  'label.modeFit.beide': 'Solo & Co-Op',

  /* ---- Labels (build tag) --------------------------------------------- */
  'label.buildTag.meta-dps': 'Meta-DPS',
  'label.buildTag.coop-safe': 'Co-Op Safe',
  'label.buildTag.support': 'Support',
  'label.buildTag.boss-melter': 'Boss-Schmelzer',
  'label.buildTag.ascension': 'Ascension-Build',
  'label.buildTag.crowd-control': 'Crowd Control',
  'label.buildTag.covenant-proof': 'Covenant-fest',

  /* ---- Labels (infusion tag) ------------------------------------------ */
  'label.infusionTag.boss-killer': 'Boss-Killer',
  'label.infusionTag.crowd-control': 'Crowd Control',
  'label.infusionTag.crit-scaling': 'Crit-Skalierung',
  'label.infusionTag.friendly-fire': 'Friendly-Fire-Gefahr',
  'label.infusionTag.coop-strong': 'Co-Op-Stark',

  /* ---- Labels (verdict) ----------------------------------------------- */
  'label.verdict.top': 'S-Tier',
  'label.verdict.situativ': 'Situativ',
  'label.verdict.meiden': 'Meiden',
};

type TKey = keyof typeof de;

const en: Record<TKey, string> = {
  /* ---- App / General -------------------------------------------------- */
  'app.search': 'Search',
  'app.searchTooltip': 'Search (⌘ K)',
  'app.hudView': 'HUD View',
  'app.compactTitle': 'Spellsight · Compact',

  /* ---- Setup Wizard --------------------------------------------------- */
  'setup.welcome': 'Welcome to Spellsight',
  'setup.subtitle': 'Your Companion for The Spell Brigade',
  'setup.step': 'Step {0} of {1}',
  'setup.next': 'Next',
  'setup.back': 'Back',
  'setup.finish': "Let's go",
  'setup.skip': 'Skip',
  'setup.nameQuestion': 'How should game names be displayed?',
  'setup.nameHint':
    'Controls whether spells, wizards, etc. are shown with their German in-game name or only the English original.',
  'setup.nameOptionDe': 'German + Original',
  'setup.nameOptionEn': 'English Only',
  'setup.viewQuestion': 'Which view do you prefer?',
  'setup.viewHint':
    'HUD shows all panels at once. Compact shows only the active section — better on small screens.',
  'setup.viewHud': 'HUD',
  'setup.viewCompact': 'Compact',
  'setup.logTitle': 'Progress File',
  'setup.logHint':
    'Spellsight can automatically read rank progress from the game log file.',
  'setup.logChecking': 'Checking…',
  'setup.logFound': 'File found: {0}',
  'setup.logMissing':
    "File not found. You can still use Spellsight — progress just won't be tracked automatically.",
  'setup.logBrowser': 'Automatic detection is only available in the desktop version.',
  'setup.logError': 'Error while checking the file.',
  'setup.logFoundIntro':
    'The desktop app reads this file automatically:',
  'setup.logAutoHint':
    'The game creates this file on startup. If progress stays empty, start the game once.',
  'setup.nameExamplePrefix': 'Example:',
  'setup.viewHudDesc':
    'All panels are visible side by side — ideal for large screens.',
  'setup.viewCompactDesc':
    'Only the active section is shown — saves space on small screens.',

  /* ---- Run Configurator ----------------------------------------------- */
  'run.newRun': 'New Run',
  'run.players2': '2 Players',
  'run.players3': '3 Players',
  'run.players4': '4 Players',
  'run.tabBuild': 'Build',
  'run.tabInfusions': 'Infusions',
  'run.tabMap': 'Map & Bosses',
  'run.tabTips': 'Run Tips',
  'run.covenants': 'Covenants',
  'run.navigation': 'Navigation',
  'run.densityUltra': 'Ultra-Compact',
  'run.densityStandard': 'Standard',
  'run.mode.solo': 'Solo',
  'run.mode.coop': 'Co-Op',
  'run.outfit.standard': 'Standard',
  'run.outfit.ascension': 'Ascension',

  /* ---- Stats Dialog --------------------------------------------------- */
  'stats.title': 'Statistics',
  'stats.close': 'Close statistics',
  'stats.loading': 'Loading history…',
  'stats.error': 'History could not be loaded. See console for details.',
  'stats.empty':
    'No runs saved yet. Statistics will populate once the progress panel detects a run with rank gain.',
  'stats.runs': 'Runs',
  'stats.period': 'Period',
  'stats.totalGain': 'Total Rank Gain',
  'stats.wizardsPlayed': 'Wizards Played',
  'stats.rank': 'Rank',
  'stats.ranks': 'Ranks',
  'stats.perWizard': 'Per Wizard',
  'stats.tableCaption':
    'Statistics per wizard. Gain in percentage points, 1 rank equals 100.',
  'stats.colWizard': 'Wizard',
  'stats.colCurrent': 'Current',
  'stats.colRuns': 'Runs',
  'stats.colAvgGain': 'Avg Gain',
  'stats.colBestRun': 'Best Run',
  'stats.colLast': 'Last',
  'stats.gainHint':
    'Gain in percentage points (1 rank = 100). Click a name to view rank history.',
  'stats.rankHistory': 'Rank History',
  'stats.noRankData': 'No rank data saved for {0} yet.',
  'stats.rankChartLabel': 'Rank history of {0} over {1} snapshots',
  'stats.of': 'of',

  /* ---- Export / Import ------------------------------------------------ */
  'stats.export': 'Export',
  'stats.import': 'Import',
  'stats.exportTooltip': 'Export history as JSON',
  'stats.importTooltip': 'Import history from JSON',
  'stats.importConfirm': 'Existing history will be replaced. Continue?',
  'stats.importSuccess': 'History imported: {0} snapshots, {1} runs.',
  'stats.importError': 'Import failed. Invalid file format.',

  /* ---- Command Palette ------------------------------------------------ */
  'cmd.label': 'Quick Search',
  'cmd.placeholder': 'Search wizards, spells, infusions…',
  'cmd.noResults': 'No results',
  'cmd.resultCount': '{0} result',
  'cmd.resultCountPlural': '{0} results',
  'cmd.enterHint': 'Enter to open',

  /* ---- Build Panel ---------------------------------------------------- */
  'build.recommended': 'Recommended Build',
  'build.noBuild': 'No build selected',
  'build.startSpell': 'Starting Spell',
  'build.coreSpells': 'Core Spells',
  'build.statPriority': 'Stat Priority',
  'build.augmentations': 'Augmentations',
  'build.risk': 'Risk',
  'build.coopOnly': 'Co-Op Only',
  'build.notes': 'Notes',
  'build.tags': 'Tags',
  'build.fits': 'Fits',
  'build.infusions': 'Infusions',
  'build.banPin': 'Selection Control',
  'build.slot': 'Slot',
  'build.startingSpell': 'Starting Spell',

  /* ---- Tips Panel ----------------------------------------------------- */
  'tips.title': 'Run Tips',
  'tips.noTips': 'No tips for this configuration.',

  /* ---- Map & Bosses --------------------------------------------------- */
  'map.title': 'Map & Bosses',
  'map.objectives': 'Objectives',
  'map.chests': 'Chests',
  'map.boss': 'Boss',
  'map.bosses': 'Bosses',
  'map.realmInfo': 'Realm Info',

  /* ---- Live Run Tracker ----------------------------------------------- */
  'live.title': 'Live Tracker',
  'live.waiting': 'Waiting for game data…',
  'live.runActive': 'Run active',
  'live.runEnded': 'Run ended',

  /* ---- Progress Panel ------------------------------------------------- */
  'progress.title': 'Progress',
  'progress.rank': 'Rank',
  'progress.noData': 'No rank data yet.',

  /* ---- Infusion Matrix ------------------------------------------------ */
  'infusion.title': 'Infusion Matrix',
  'infusion.element': 'Element',
  'infusion.effect': 'Effect',

  /* ---- Labels (archetype) --------------------------------------------- */
  'label.archetype.multi-hit': 'Multi-Hit',
  'label.archetype.high-base': 'High Base Damage',
  'label.archetype.aoe': 'Area Damage (AoE)',
  'label.archetype.dot': 'Damage over Time',
  'label.archetype.single-target': 'Single Target',
  'label.archetype.melee': 'Melee',

  /* ---- Labels (source) ------------------------------------------------ */
  'label.source.spielwert': 'Game Value',
  'label.source.community': 'Community Meta',
  'label.source.unverifiziert': 'Unverified',

  /* ---- Labels (tip category) ------------------------------------------ */
  'label.tipCategory.wizard': 'Wizard',
  'label.tipCategory.realm': 'Realm',
  'label.tipCategory.objective': 'Objectives',
  'label.tipCategory.boss': 'Bosses',
  'label.tipCategory.coop': 'Solo/Co-Op',
  'label.tipCategory.covenant': 'Covenants',

  /* ---- Labels (search kind) ------------------------------------------- */
  'label.searchKind.wizard': 'Wizard',
  'label.searchKind.spell': 'Spell',
  'label.searchKind.infusion': 'Infusion',
  'label.searchKind.element': 'Element',
  'label.searchKind.scroll': 'Scroll',
  'label.searchKind.covenant': 'Covenant',
  'label.searchKind.build': 'Build',
  'label.searchKind.boss': 'Boss',
  'label.searchKind.realm': 'Realm',
  'label.searchKind.objective': 'Objective',
  'label.searchKind.command': 'Command',

  /* ---- Labels (ban/pin) ----------------------------------------------- */
  'label.banPin.ban': 'Ban',
  'label.banPin.pin': 'Pin',
  'label.banPin.situativ': 'Situational',

  /* ---- Labels (outfit fit) -------------------------------------------- */
  'label.outfitFit.standard': 'Standard',
  'label.outfitFit.ascension': 'Ascension',
  'label.outfitFit.beide': 'Both Outfits',

  /* ---- Labels (mode fit) ---------------------------------------------- */
  'label.modeFit.solo': 'Solo',
  'label.modeFit.coop': 'Co-Op',
  'label.modeFit.beide': 'Solo & Co-Op',

  /* ---- Labels (build tag) --------------------------------------------- */
  'label.buildTag.meta-dps': 'Meta-DPS',
  'label.buildTag.coop-safe': 'Co-Op Safe',
  'label.buildTag.support': 'Support',
  'label.buildTag.boss-melter': 'Boss Melter',
  'label.buildTag.ascension': 'Ascension Build',
  'label.buildTag.crowd-control': 'Crowd Control',
  'label.buildTag.covenant-proof': 'Covenant-Proof',

  /* ---- Labels (infusion tag) ------------------------------------------ */
  'label.infusionTag.boss-killer': 'Boss-Killer',
  'label.infusionTag.crowd-control': 'Crowd Control',
  'label.infusionTag.crit-scaling': 'Crit Scaling',
  'label.infusionTag.friendly-fire': 'Friendly Fire Risk',
  'label.infusionTag.coop-strong': 'Co-Op Strong',

  /* ---- Labels (verdict) ----------------------------------------------- */
  'label.verdict.top': 'S-Tier',
  'label.verdict.situativ': 'Situational',
  'label.verdict.meiden': 'Avoid',
};

export type { TKey };
export const translations: Record<'de' | 'en', Record<TKey, string>> = { de, en };