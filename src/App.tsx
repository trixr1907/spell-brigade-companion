import { useCallback, useEffect, useMemo, useState } from 'react';
import { BuildPanel } from './components/BuildPanel';
import { CommandPalette } from './components/CommandPalette';
import { InfusionMatrix } from './components/InfusionMatrix';
import { LiveRunTracker } from './components/LiveRunTracker';
import { MapBossPanel } from './components/MapBossPanel';
import { RunConfigurator } from './components/RunConfigurator';
import { TipsPanel } from './components/TipsPanel';
import { getBuild } from './data/builds';
import { REALMS } from './data/realms';
import { COVENANTS } from './data/scrollsAndCovenants';
import { WIZARDS } from './data/wizards';
import { useLocalStorage } from './hooks/useLocalStorage';
import { applyConfig, createInitialRun, rankBuilds, resetRun, selectBuild, toggle3, toggle4 } from './lib/runLogic';
import type { ConfigPatch } from './lib/runLogic';
import { DEFAULT_UI, DEFAULT_USER, STORAGE_KEYS, sanitizeRun, sanitizeUi, sanitizeUser } from './lib/storage';
import type { MobileTab, SearchEntry, SlotKey, TrackedSlot } from './types';

const COLUMN = 'contents hud:flex hud:min-h-0 hud:flex-col hud:gap-3 hud:overflow-y-auto hud:pr-1';

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

export default function App() {
  const [run, setRun] = useLocalStorage(STORAGE_KEYS.run, createInitialRun, sanitizeRun);
  const [ui, setUi] = useLocalStorage(STORAGE_KEYS.ui, () => DEFAULT_UI, sanitizeUi);
  const [user, setUser] = useLocalStorage(STORAGE_KEYS.user, () => DEFAULT_USER, sanitizeUser);
  const [paletteOpen, setPaletteOpen] = useState(false);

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
    }
    setPaletteOpen(false);
  };

  const vis = (tab: MobileTab) => (ui.activeTab === tab ? 'min-w-0' : 'hidden min-w-0 hud:block');

  return (
    <div
      data-density={ui.density}
      className="flex min-h-screen flex-col overflow-x-hidden bg-obsidian text-slate-200 hud:h-screen"
    >
      <RunConfigurator
        run={run}
        onConfig={onConfig}
        onReset={() => setRun(resetRun)}
        density={ui.density}
        onDensity={(density) => setUi((u) => ({ ...u, density }))}
        onOpenPalette={() => setPaletteOpen(true)}
        activeTab={ui.activeTab}
        onTab={setTab}
      />

      <main className="hud-main grid min-w-0 flex-1 grid-cols-1 gap-3 p-3 hud:min-h-0 hud:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,1fr)] hud:overflow-hidden">
        <div className={COLUMN}>
          <div className={vis('build')}>
            <BuildPanel
              run={run}
              builds={builds}
              favorites={user.favoriteBuildIds}
              onToggleFavorite={onToggleFavorite}
              onSelectBuild={(id) => setRun((r) => selectBuild(r, id))}
            />
          </div>
        </div>
        <div className={COLUMN}>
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
        <div className={COLUMN}>
          <div className={vis('tips')}>
            <TipsPanel run={run} />
          </div>
          <div className={vis('map')}>
            <MapBossPanel realmId={run.realmId} />
          </div>
        </div>
      </main>

      {paletteOpen ? <CommandPalette onClose={() => setPaletteOpen(false)} onPick={onPick} /> : null}
    </div>
  );
}