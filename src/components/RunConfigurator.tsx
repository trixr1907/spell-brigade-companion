import { useEffect, useState } from 'react';
import { getVersion } from '@tauri-apps/api/app';
import { isTauri } from '@tauri-apps/api/core';
import { Crown, Maximize2, Minimize2, RotateCcw, Search, Shirt, ShieldAlert, Shrink, User, Users } from 'lucide-react';
import { motion } from 'motion/react';
import { REALMS, getRealm } from '../data/realms';
import { STANDARD_COVENANTS, TRIAL_COVENANTS } from '../data/scrollsAndCovenants';
import { gameLabel } from '../lib/gameLabel';
import { useNameStyle } from '../lib/nameStyle';
import type { ConfigPatch } from '../lib/runLogic';
import { AssetImage, assetUrl } from './AssetImage';
import { BridgeStatus } from './BridgeStatus';
import { SporeField } from './Ambient';
import { GameName, Segmented } from './ui';
import type { SegOption } from './ui';
import { WizardPicker } from './WizardPicker';
import type { BridgeState } from '../hooks/useBridge';
import type { CovenantId, GameMode, HudDensity, MobileTab, Outfit, RunState } from '../types';

const MODE_OPTIONS: readonly SegOption<GameMode>[] = [
  { value: 'solo', label: 'Solo', icon: User },
  { value: 'coop', label: 'Co-Op', icon: Users },
];

const OUTFIT_OPTIONS: readonly SegOption<Outfit>[] = [
  { value: 'standard', label: 'Standard', icon: Shirt },
  { value: 'ascension', label: 'Ascension', icon: Crown },
];

const TABS: readonly { id: MobileTab; label: string }[] = [
  { id: 'build', label: 'Build' },
  { id: 'infusions', label: 'Infusionen' },
  { id: 'map', label: 'Map & Bosse' },
  { id: 'tips', label: 'Run-Tipps' },
];

const BTN =
  'inline-flex items-center gap-1 rounded border border-slate-line bg-slate-hud px-2 py-1 text-xs text-slate-300 transition-colors hover:border-slate-soft hover:text-white';

interface Props {
  run: RunState;
  onConfig: (patch: ConfigPatch) => void;
  onReset: () => void;
  density: HudDensity;
  onDensity: (density: HudDensity) => void;
  onOpenPalette: () => void;
  onCompact: () => void;
  activeTab: MobileTab;
  onTab: (tab: MobileTab) => void;
  bridge: BridgeState;
}

export function RunConfigurator({ run, onConfig, onReset, density, onDensity, onOpenPalette, onCompact, activeTab, onTab, bridge }: Props) {
  const nameStyle = useNameStyle();
  const [showCovenants, setShowCovenants] = useState(run.covenants.length > 0);
  const [appVersion, setAppVersion] = useState<string | null>(null);

  useEffect(() => {
    if (!isTauri()) return;
    let active = true;
    getVersion().then(
      (v) => {
        if (active) setAppVersion(v);
      },
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, []);
  const realm = getRealm(run.realmId);

  const toggleCovenant = (id: CovenantId) => {
    onConfig({
      covenants: run.covenants.includes(id) ? run.covenants.filter((c) => c !== id) : [...run.covenants, id],
    });
  };

  const onRealmChange = (value: string) => {
    const next = REALMS.find((r) => r.id === value);
    if (next) onConfig({ realmId: next.id });
  };

  return (
    <header className="sticky top-0 z-30 isolate shrink-0 overflow-hidden border-b border-slate-line bg-obsidian/95 backdrop-blur">
      <AssetImage
        src={assetUrl('hero', 'key-art')}
        className="hero-backdrop"
        imgClassName="hero-backdrop-img"
        fallback={null}
      />
      <SporeField count={10} />
      <div className="flex flex-wrap items-center gap-2 px-3 py-2">
        <span className="mr-1 hidden items-baseline gap-1.5 sm:inline-flex" title="Spellsight · developed by Ivo">
          <span className="font-mono text-[11px] font-bold tracking-widest text-el-ice">SPELLSIGHT</span>
          <span className="hidden text-[10px] text-slate-500 lg:inline">developed by Ivo</span>
          {appVersion ? (
            <span className="font-mono text-[10px] text-slate-500" title="Installierte Version">
              v{appVersion}
            </span>
          ) : null}
          <BridgeStatus bridge={bridge} />
        </span>

        <WizardPicker value={run.wizardId} onChange={(wizardId) => onConfig({ wizardId })} />

        <Segmented ariaLabel="Spielmodus" options={MODE_OPTIONS} value={run.mode} onChange={(mode) => onConfig({ mode })} />

        {run.mode === 'coop' ? (
          <label className="inline-flex items-center gap-1 text-xs text-slate-400">
            <span className="sr-only">Spielerzahl</span>
            <select
              value={String(run.playerCount)}
              onChange={(e) => {
                const v = e.target.value;
                onConfig({ playerCount: v === '3' ? 3 : v === '4' ? 4 : 2 });
              }}
              className="rounded border border-slate-line bg-slate-hud px-1.5 py-1 text-xs text-slate-200"
            >
              <option value="2">2 Spieler</option>
              <option value="3">3 Spieler</option>
              <option value="4">4 Spieler</option>
            </select>
          </label>
        ) : null}

        <Segmented ariaLabel="Outfit / Startzauber" options={OUTFIT_OPTIONS} value={run.outfit} onChange={(outfit) => onConfig({ outfit })} />

        <label className="inline-flex items-center gap-1.5 rounded border border-slate-line bg-slate-hud pl-2">
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: realm.color }} aria-hidden />
          <span className="sr-only">Gebiet wählen</span>
          <select
            value={run.realmId}
            onChange={(e) => onRealmChange(e.target.value)}
            className="bg-transparent py-1 pr-1.5 text-xs text-slate-200 focus:outline-none"
          >
            {REALMS.map((r) => (
              <option key={r.id} value={r.id} className="bg-slate-hud">
                {gameLabel(r.name, nameStyle)}
              </option>
            ))}
          </select>
        </label>

        <div className="ml-auto flex flex-wrap items-center gap-1">
          <button
            type="button"
            className={BTN}
            aria-expanded={showCovenants}
            onClick={() => setShowCovenants((s) => !s)}
            title="Covenants ein-/ausblenden"
          >
            <ShieldAlert className="h-3.5 w-3.5" aria-hidden />
            Covenants
            {run.covenants.length > 0 ? (
              <span className="rounded bg-red-500/80 px-1 font-mono text-[10px] text-white">{run.covenants.length}</span>
            ) : null}
          </button>
          <button type="button" className={BTN} onClick={onOpenPalette} title="Suche (Strg+K oder /)">
            <Search className="h-3.5 w-3.5" aria-hidden />
            <span className="hidden sm:inline">Suche</span>
            <kbd className="rounded border border-slate-soft px-1 font-mono text-[10px] text-slate-500">/</kbd>
          </button>
          <button
            type="button"
            className={BTN}
            aria-pressed={density === 'ultra'}
            onClick={() => onDensity(density === 'ultra' ? 'standard' : 'ultra')}
            title="HUD-Dichte umschalten"
          >
            {density === 'ultra' ? <Maximize2 className="h-3.5 w-3.5" aria-hidden /> : <Minimize2 className="h-3.5 w-3.5" aria-hidden />}
            {density === 'ultra' ? 'Ultra-Kompakt' : 'Standard'}
          </button>
          <button
            type="button"
            className={BTN}
            onClick={onCompact}
            title="Kompaktmodus: nur aktueller Run, aktiver Zauberer und nächster Rang"
          >
            <Shrink className="h-3.5 w-3.5" aria-hidden />
            Kompakt
          </button>
          <button
            type="button"
            className={`${BTN} border-el-fire/50 text-el-fire hover:border-el-fire`}
            onClick={onReset}
            title="Spell-Slots aus dem Build neu laden und Checkliste leeren"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            Neuer Run
          </button>
        </div>
      </div>

      {showCovenants ? (
        <div className="flex flex-col gap-1 border-t border-slate-line px-3 py-1.5">
          {[
            { label: 'Trial Covenants', list: TRIAL_COVENANTS },
            { label: 'Covenants', list: STANDARD_COVENANTS },
          ].map((group) => (
            <div key={group.label} className="flex flex-wrap items-center gap-1" role="group" aria-label={`Aktive ${group.label}`}>
              <span className="hud-title mr-1">{group.label}</span>
              {group.list.map((covenant) => {
                const active = run.covenants.includes(covenant.id);
                const devotion = covenant.devotion.length > 0 ? ` · Devotion ${covenant.devotion.join('/')}` : '';
                return (
                  <button
                    key={covenant.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleCovenant(covenant.id)}
                    title={`${covenant.effectDe ?? 'Effekt nicht verifiziert'}${devotion}`}
                    className={`chip ${
                      active ? 'border-red-500/70 bg-red-500/15 text-red-200' : 'border-slate-line text-slate-400 hover:border-slate-soft hover:text-slate-200'
                    }`}
                  >
                    <GameName name={covenant.name} />
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      ) : null}

      <nav className="flex border-t border-slate-line hud:hidden" aria-label="Bereiche">
        {TABS.map((tab) => {
          const active = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => onTab(tab.id)}
              className={`relative flex-1 border-b-2 border-transparent px-1 py-2 text-xs font-semibold transition-colors active:bg-white/5 ${
                active ? 'text-white' : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              {tab.label}
              {active ? (
                <motion.span
                  layoutId="nav-tab-indicator"
                  className="absolute inset-x-3 -bottom-0.5 h-0.5 rounded-full bg-el-ice"
                  style={{ boxShadow: '0 0 10px rgba(56, 189, 248, 0.7)' }}
                  transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                  aria-hidden
                />
              ) : null}
            </button>
          );
        })}
      </nav>
    </header>
  );
}