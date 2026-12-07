import { useEffect, useMemo, useRef, useState } from 'react';
import { Languages, LayoutGrid, Shrink, X } from 'lucide-react';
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

const VIEW_OPTIONS: readonly SegOption<ViewMode>[] = [
  { value: 'hud', label: 'HUD', icon: LayoutGrid },
  { value: 'compact', label: 'Kompakt', icon: Shrink },
];

const NAME_OPTIONS: readonly SegOption<NameStyle>[] = [
  { value: 'de', label: 'Deutsch + Original', icon: Languages },
  { value: 'en', label: 'Nur Englisch' },
];

const BTN =
  'inline-flex items-center gap-1 rounded border border-slate-line bg-slate-hud px-3 py-1.5 text-xs text-slate-300 transition-colors hover:border-slate-soft hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-soft';
const BTN_PRIMARY = `${BTN} border-el-fire/50 text-el-fire hover:border-el-fire hover:text-el-fire`;

function LogStep({ status }: { status: LogStatus }) {
  return (
    <>
      <h3 className="text-sm font-semibold text-slate-100">Player.log</h3>
      <p>
        Spellsight liest den Fortschritt aus der Log-Datei des Spiels. Am Spiel selbst wird nichts verändert.
      </p>
      {status.kind === 'checking' ? <p className="text-slate-400">Pfad wird ermittelt …</p> : null}
      {status.kind === 'found' ? (
        <>
          <p>Das Desktop-Programm liest diese Datei automatisch mit:</p>
          <code className="block break-all rounded border border-slate-line bg-obsidian px-2 py-1.5 text-xs text-slate-200">
            {status.path}
          </code>
          <p className="text-slate-400">
            Das Spiel legt die Datei beim Start an. Bleibt der Fortschritt leer, starte das Spiel einmal.
          </p>
        </>
      ) : null}
      {status.kind === 'missing' ? (
        <p className="text-amber-300">
          Der Pfad zu Player.log wurde nicht gefunden, weil die Umgebungsvariable USERPROFILE fehlt. Ohne sie
          funktioniert das Mitlesen nicht.
        </p>
      ) : null}
      {status.kind === 'error' ? (
        <p className="text-amber-300">
          Der Pfad zu Player.log konnte nicht abgefragt werden. Die übrigen Funktionen laufen trotzdem.
        </p>
      ) : null}
      {status.kind === 'browser' ? (
        <p>
          Im Browser liest Spellsight die Datei nur, wenn du Player.log im Fortschritts-Panel auswählst. Das geht in
          Chrome und Edge. Das Desktop-Programm findet die Datei selbst.
        </p>
      ) : null}
    </>
  );
}

function NameStep({ nameStyle, onNameStyle }: { nameStyle: NameStyle; onNameStyle: (style: NameStyle) => void }) {
  return (
    <>
      <h3 className="text-sm font-semibold text-slate-100">Spielnamen</h3>
      <Segmented options={NAME_OPTIONS} value={nameStyle} onChange={onNameStyle} ariaLabel="Spielnamen wählen" />
      <p>
        Beispiel: <GameName name="Aether Beam" className="font-semibold text-slate-100" />
      </p>
      <p className="text-slate-400">
        Die Suche findet Einträge in beiden Sprachen. Später ändern: Schnellsuche (Strg+K), Befehl „Spielnamen
        umschalten“.
      </p>
    </>
  );
}

function ViewStep({ viewMode, onViewMode }: { viewMode: ViewMode; onViewMode: (mode: ViewMode) => void }) {
  return (
    <>
      <h3 className="text-sm font-semibold text-slate-100">Ansicht</h3>
      <Segmented options={VIEW_OPTIONS} value={viewMode} onChange={onViewMode} ariaLabel="Ansicht wählen" />
      <p>
        {viewMode === 'hud'
          ? 'HUD zeigt Build, Run-Tracker, Infusionen, Tipps und Karte in drei Spalten. Gut für einen zweiten Monitor.'
          : 'Kompakt zeigt nur den aktuellen Run, den aktiven Zauberer und den nächsten Rang. Gut für ein kleines Fenster neben dem Spiel.'}
      </p>
      <p className="text-slate-400">
        Später umschalten: Knopf „Kompakt“ oder „HUD-Ansicht“, Tray-Menü oder Schnellsuche (Strg+K).
      </p>
    </>
  );
}

export function SetupWizard({ viewMode, onViewMode, nameStyle, onNameStyle, onFinish }: Props) {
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

  // Fokus auf die Überschrift, damit Tastatur und Screenreader beim Schrittwechsel mitkommen.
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
            Einrichtung · Schritt {step + 1} von {STEP_COUNT}
          </h2>
          <button
            type="button"
            onClick={onFinish}
            aria-label="Einrichtung überspringen"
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
            Überspringen
          </button>
          <div className="flex gap-2">
            {step > 0 ? (
              <button type="button" className={BTN} onClick={() => setStep((s) => Math.max(0, s - 1))}>
                Zurück
              </button>
            ) : null}
            {last ? (
              <button type="button" className={BTN_PRIMARY} onClick={onFinish}>
                Fertig
              </button>
            ) : (
              <button
                type="button"
                className={BTN_PRIMARY}
                onClick={() => setStep((s) => Math.min(STEP_COUNT - 1, s + 1))}
              >
                Weiter
              </button>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}