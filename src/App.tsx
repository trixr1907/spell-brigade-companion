import { useCallback, useEffect, useMemo, useState } from 'react';
import { LayoutGrid, Search } from 'lucide-react';
import { CockpitShell } from './components/cockpit/CockpitShell';
import { BridgeStatus } from './components/BridgeStatus';
import { BuildPanel } from './components/BuildPanel';
import { CommandPalette } from './components/CommandPalette';
import { InfusionMatrix } from './components/InfusionMatrix';
import { LiveRunTracker } from './components/LiveRunTracker';
import { MapBossPanel } from './components/MapBossPanel';
import { ProgressPanel } from './components/ProgressPanel';
import { RunConfigurator } from './components/RunConfigurator';
import { SetupWizard } from './components/SetupWizard';
import { StatsDialog } from './components/StatsDialog';
import { TipsPanel } from './components/TipsPanel';
import { getBuild } from './data/builds';
import { REALMS } from './data/realms';
import { COVENANTS } from './data/scrollsAndCovenants';
import { WIZARDS } from './data/wizards';
import { useBridge } from './hooks/useBridge';
import { useLocalStorage } from './hooks/useLocalStorage';
import { applyConfig, createInitialRun, rankBuilds, resetRun, selectBuild, toggle3, toggle4 } from './lib/runLogic';
import type { ConfigPatch } from './lib/runLogic';
import { DEFAULT_UI, DEFAULT_USER, STORAGE_KEYS, sanitizeRun, sanitizeUi, sanitizeUser } from './lib/storage';
import { NameStyleContext } from './lib/nameStyle';
import { onToggleCompact } from './platform/tauriWindow';
import type { MobileTab, SearchEntry, SlotKey, TrackedSlot } from './types';

const COLUMN = 'contents hud:flex hud:min-h-0 hud:flex-col hud:gap-3 hud:overflow-y-auto hud:pr-1';
const MAIN_HUD =
  'hud-main grid min-w-0 flex-1 grid-cols-1 gap-3 p-3 hud:min-h-0 hud:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.75fr)] hud:overflow-hidden max-w-[2400px] mx-auto w-full';
const MAIN_COMPACT = 'flex min-w-0 flex-1 flex-col gap-3 p-2';
const HEADER_BTN =
  'inline-flex items-center gap-1 rounded border border-slate-line bg-slate-hud px-2 py-1 text-xs text-slate-300 transition-colors hover:border-slate-soft hover:text-white';

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

export default function App() {
  const [run, setRun] = useLocalStorage(STORAGE_KEYS.run, createInitialRun, sanitizeRun);
  const [ui, setUi] = useLocalStorage(STORAGE_KEYS.ui, () => DEFAULT_UI, sanitizeUi);
  const [user, setUser] = useLocalStorage(STORAGE_KEYS.user, () => DEFAULT_USER, sanitizeUser);
  const bridge = useBridge();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);

  const builds = useMemo(() => rankBuilds(run.wizardId, run.mode, run.outfit), [run.wizardId, run.mode, run.outfit]);

  useEffect(() => {
    document.documentElement.dataset.density = ui.density;
  }, [ui.density]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen((open) => !open);
        return;
      }
      if (event.key === '/' && !isTypingTarget(event.target)) {
        event.preventDefault();
        setPaletteOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const setTab = useCallback((tab: MobileTab) => setUi((u) => ({ ...u, activeTab: tab })), [setUi]);
  const toggleViewMode = useCallback(
    () => setUi((u) => ({ ...u, viewMode: u.viewMode === 'compact' ? 'hud' : 'compact' })),
    [setUi],
  );

  useEffect(() => onToggleCompact(toggleViewMode), [toggleViewMode]);
  const onConfig = (patch: ConfigPatch) => setRun((r) => applyConfig(r, patch));

  const onSlotChange = (slot: SlotKey, patch: Partial<TrackedSlot>) =>
    setRun((r) => ({ ...r, slots: { ...r.slots, [slot]: { ...r.slots[slot], ...patch } } }));

  const onToggleFavorite = (id: string) =>
    setUser((u) => ({
      ...u,
      favoriteBuildIds: u.favoriteBuildIds.includes(id)
        ? u.favoriteBuildIds.filter((f) => f !== id)
        : [...u.favoriteBuildIds, id],
    }));

  const onPick = (entry: SearchEntry) => {
    const id = entry.key.slice(entry.key.indexOf(':') + 1);
    switch (entry.kind) {
      case 'wizard': {
        const wizard = WIZARDS.find((w) => w.id === id);
        if (wizard) setRun((r) => applyConfig(r, { wizardId: wizard.id }));
        setTab('build');
        break;
      }
      case 'build': {
        const build = getBuild(id);
        if (build) setRun((r) => selectBuild(applyConfig(r, { wizardId: build.wizardId }), build.id));
        setTab('build');
        break;
      }
      case 'realm': {
        const realm = REALMS.find((r) => r.id === id);
        if (realm) setRun((r) => applyConfig(r, { realmId: realm.id }));
        setTab('map');
        break;
      }
      case 'covenant': {
        const covenant = COVENANTS.find((c) => c.id === id);
        if (covenant) {
          setRun((r) => (r.covenants.includes(covenant.id) ? r : applyConfig(r, { covenants: [...r.covenants, covenant.id] })));
        }
        setTab('tips');
        break;
      }
      case 'infusion':
      case 'element':
        setTab('infusions');
        break;
      case 'boss':
      case 'objective':
        setTab('map');
        break;
      case 'spell':
      case 'scroll':
        setTab('build');
        break;
      case 'command':
        if (id === 'toggle-compact') toggleViewMode();
        else if (id === 'setup') setUi((u) => ({ ...u, setupDone: false }));
        else if (id === 'toggle-names') setUi((u) => ({ ...u, nameStyle: u.nameStyle === 'de' ? 'en' : 'de' }));
        else if (id === 'stats') setStatsOpen(true);
        break;
    }
    setPaletteOpen(false);
  };

  // Im Kompaktmodus bleibt der Komponentenbaum gleich, damit ProgressPanel das Log weiter mitliest.
  const compact = ui.viewMode === 'compact';
  const vis = (tab: MobileTab) => (compact ? 'hidden' : ui.activeTab === tab ? 'min-w-0 animate-panel-in' : 'hidden min-w-0 hud:block');
  const column = compact ? 'hidden' : COLUMN;

  const content = (
    <div
      data-density={ui.density}
      className="flex min-h-screen flex-col overflow-x-hidden bg-obsidian text-slate-200 hud:h-screen"
    >
      {compact ? (
        <header className="sticky top-0 z-30 flex shrink-0 items-center gap-2 border-b border-slate-line bg-obsidian/95 px-2 py-1.5 backdrop-blur">
          <span className="min-w-0 flex-1 truncate text-xs font-semibold text-slate-300">Spellsight · Kompakt</span>
          <BridgeStatus bridge={bridge} />
          <button type="button" className={HEADER_BTN} onClick={() => setPaletteOpen(true)} title="Suche (Strg+K oder /)">
            <Search className="h-3.5 w-3.5" aria-hidden />
            Suche
          </button>
          <button type="button" className={HEADER_BTN} onClick={toggleViewMode} title="Zur vollen HUD-Ansicht wechseln">
            <LayoutGrid className="h-3.5 w-3.5" aria-hidden />
            HUD-Ansicht
          </button>
        </header>
      ) : (
        <RunConfigurator
          run={run}
          onConfig={onConfig}
          onReset={() => setRun(resetRun)}
          density={ui.density}
          onDensity={(density) => setUi((u) => ({ ...u, density }))}
          onOpenPalette={() => setPaletteOpen(true)}
          activeTab={ui.activeTab}
          onTab={setTab}
          onCompact={toggleViewMode}
          bridge={bridge}
        />
      )}

      <main className={compact ? MAIN_COMPACT : MAIN_HUD}>
        <div className={compact ? 'flex min-w-0 flex-col gap-3' : COLUMN}>
          <div className={vis('build')}>
            <BuildPanel
              run={run}
              builds={builds}
              favorites={user.favoriteBuildIds}
              onToggleFavorite={onToggleFavorite}
              onSelectBuild={(id) => setRun((r) => selectBuild(r, id))}
            />
          </div>
          <div className={compact ? 'min-w-0' : vis('build')}>
            <ProgressPanel
              compact={compact}
              activeWizardId={run.wizardId}
              onSelectWizard={(wizardId) => {
                setRun((r) => applyConfig(r, { wizardId }));
                setTab('build');
              }}
            />
          </div>
        </div>
        <div className={column}>
          <div className={vis('build')}>
            <LiveRunTracker
              run={run}
              onSlotChange={onSlotChange}
              onToggleObjective={(i) => setRun((r) => ({ ...r, objectivesDone: toggle4(r.objectivesDone, i) }))}
              onToggleChest={(i) => setRun((r) => ({ ...r, chestsDone: toggle3(r.chestsDone, i) }))}
              notes={user.notes}
              onNotes={(notes) => setUser((u) => ({ ...u, notes }))}
            />
          </div>
          <div className={vis('infusions')}>
            <InfusionMatrix mode={run.mode} />
          </div>
        </div>
        <div className={column}>
          <div className={vis('tips')}>
            <TipsPanel run={run} />
          </div>
          <div className={vis('map')}>
            <MapBossPanel realmId={run.realmId} />
          </div>
        </div>
        {/* ── Live-Telemetry-Cockpit (2nd-Monitor-Panel, nur im HUD-Modus sichtbar) ── */}
        <div className="hidden hud:flex hud:min-h-0 hud:flex-col hud:gap-3 hud:overflow-y-auto">
          <CockpitShell bridge={bridge} className="flex-1" />
        </div>
      </main>

      {paletteOpen ? <CommandPalette onClose={() => setPaletteOpen(false)} onPick={onPick} /> : null}
      {statsOpen ? <StatsDialog onClose={() => setStatsOpen(false)} /> : null}
      {ui.setupDone ? null : (
        <SetupWizard
          viewMode={ui.viewMode}
          onViewMode={(viewMode) => setUi((u) => ({ ...u, viewMode }))}
          nameStyle={ui.nameStyle}
          onNameStyle={(nameStyle) => setUi((u) => ({ ...u, nameStyle }))}
          onFinish={() => setUi((u) => ({ ...u, setupDone: true }))}
        />
      )}
    </div>
  );

  return <NameStyleContext.Provider value={ui.nameStyle}>{content}</NameStyleContext.Provider>;
}