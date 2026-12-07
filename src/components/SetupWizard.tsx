import { useEffect, useMemo, useRef, useState } from 'react';
import { Languages, LayoutGrid, Shrink, X } from 'lucide-react';
import { useT } from '../i18n/useT';
import { isDesktop, playerLogPath } from '../platform/tauriLogSource';
import { GameName, Segmented } from './ui';
import type { SegOption } from './ui';
import type { NameStyle, ViewMode } from '../types';

interface Props {
  viewMode: ViewMode;
  onViewMode: (mode: ViewMode) => void;
  nameStyle: NameStyle;
  onNameStyle: (style: NameStyle) => void;
  /** Schließt den Assistenten und merkt sich, dass die Einrichtung erledigt ist. */
  onFinish: () => void;
}

type LogStatus =
  | { kind: 'checking' }
  | { kind: 'found'; path: string }
  | { kind: 'missing' }
  | { kind: 'error' }
  | { kind: 'browser' };

const STEP_COUNT = 3;

const BTN =
  'inline-flex items-center gap-1 rounded border border-slate-line bg-slate-hud px-3 py-1.5 text-xs text-slate-300 transition-colors hover:border-slate-soft hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-soft';
const BTN_PRIMARY = `${BTN} border-el-fire/50 text-el-fire hover:border-el-fire hover:text-el-fire`;

function LogStep({ status }: { status: LogStatus }) {
  const t = useT();
  return (
    <>
      <h3 className="text-sm font-semibold text-slate-100">{t('setup.logTitle')}</h3>
      <p>{t('setup.logHint')}</p>
      {status.kind === 'checking' ? <p className="text-slate-400">{t('setup.logChecking')}</p> : null}
      {status.kind === 'found' ? (
        <>
          <p>{t('setup.logFoundIntro')}</p>
          <code className="block break-all rounded border border-slate-line bg-obsidian px-2 py-1.5 text-xs text-slate-200">
            {status.path}
          </code>
          <p className="text-slate-400">{t('setup.logAutoHint')}</p>
        </>
      ) : null}
      {status.kind === 'missing' ? (
        <p className="text-amber-300">{t('setup.logMissing')}</p>
      ) : null}
      {status.kind === 'error' ? (
        <p className="text-amber-300">{t('setup.logError')}</p>
      ) : null}
      {status.kind === 'browser' ? (
        <p>{t('setup.logBrowser')}</p>
      ) : null}
    </>
  );
}

function NameStep({ nameStyle, onNameStyle }: { nameStyle: NameStyle; onNameStyle: (style: NameStyle) => void }) {
  const t = useT();
  const nameOptions: readonly SegOption<NameStyle>[] = useMemo(
    () => [
      { value: 'de', label: t('setup.nameOptionDe'), icon: Languages },
      { value: 'en', label: t('setup.nameOptionEn') },
    ],
    [t],
  );
  return (
    <>
      <h3 className="text-sm font-semibold text-slate-100">{t('setup.nameQuestion')}</h3>
      <Segmented options={nameOptions} value={nameStyle} onChange={onNameStyle} ariaLabel={t('setup.nameQuestion')} />
      <p>
        {t('setup.nameExamplePrefix')} <GameName name="Aether Beam" className="font-semibold text-slate-100" />
      </p>
      <p className="text-slate-400">{t('setup.nameHint')}</p>
    </>
  );
}

function ViewStep({ viewMode, onViewMode }: { viewMode: ViewMode; onViewMode: (mode: ViewMode) => void }) {
  const t = useT();
  const viewOptions: readonly SegOption<ViewMode>[] = useMemo(
    () => [
      { value: 'hud', label: t('setup.viewHud'), icon: LayoutGrid },
      { value: 'compact', label: t('setup.viewCompact'), icon: Shrink },
    ],
    [t],
  );
  return (
    <>
      <h3 className="text-sm font-semibold text-slate-100">{t('setup.viewQuestion')}</h3>
      <Segmented options={viewOptions} value={viewMode} onChange={onViewMode} ariaLabel={t('setup.viewQuestion')} />
      <p>
        {viewMode === 'hud' ? t('setup.viewHudDesc') : t('setup.viewCompactDesc')}
      </p>
      <p className="text-slate-400">{t('setup.viewHint')}</p>
    </>
  );
}

export function SetupWizard({ viewMode, onViewMode, nameStyle, onNameStyle, onFinish }: Props) {
  const t = useT();
  const desktop = useMemo(() => isDesktop(), []);
  const [step, setStep] = useState(0);
  const [logStatus, setLogStatus] = useState<LogStatus>(desktop ? { kind: 'checking' } : { kind: 'browser' });
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!desktop) return undefined;
    let cancelled = false;
    playerLogPath().then(
      (path) => {
        if (!cancelled) setLogStatus(path ? { kind: 'found', path } : { kind: 'missing' });
      },
      (e: unknown) => {
        console.warn('player_log_path fehlgeschlagen', e);
        if (!cancelled) setLogStatus({ kind: 'error' });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [desktop]);

  useEffect(() => {
    headingRef.current?.focus();
  }, [step]);

  const last = step === STEP_COUNT - 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 px-3 py-[10vh]"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          onFinish();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="setup-title"
        className="w-full max-w-lg rounded-md border border-slate-line bg-slate-hud shadow-2xl shadow-black/70"
      >
        <header className="flex items-center justify-between gap-2 border-b border-slate-line px-4 py-3">
          <h2
            id="setup-title"
            ref={headingRef}
            tabIndex={-1}
            className="text-sm font-semibold text-white focus:outline-none"
          >
            {t('setup.step', step + 1, STEP_COUNT)}
          </h2>
          <button
            type="button"
            onClick={onFinish}
            aria-label={t('setup.skip')}
            className="text-slate-500 hover:text-slate-200"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </header>

        <div className="space-y-3 p-4 text-sm text-slate-300">
          {step === 0 ? <LogStep status={logStatus} /> : null}
          {step === 1 ? <NameStep nameStyle={nameStyle} onNameStyle={onNameStyle} /> : null}
          {step === 2 ? <ViewStep viewMode={viewMode} onViewMode={onViewMode} /> : null}
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-line px-4 py-3">
          <button type="button" className={BTN} onClick={onFinish}>
            {t('setup.skip')}
          </button>
          <div className="flex gap-2">
            {step > 0 ? (
              <button type="button" className={BTN} onClick={() => setStep((s) => Math.max(0, s - 1))}>
                {t('setup.back')}
              </button>
            ) : null}
            {last ? (
              <button type="button" className={BTN_PRIMARY} onClick={onFinish}>
                {t('setup.finish')}
              </button>
            ) : (
              <button
                type="button"
                className={BTN_PRIMARY}
                onClick={() => setStep((s) => Math.min(STEP_COUNT - 1, s + 1))}
              >
                {t('setup.next')}
              </button>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}