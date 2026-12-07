import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { FolderOpen, Radio, RefreshCw, Trash2, TrendingUp, Upload, X } from 'lucide-react';
import { WIZARDS } from '../data/wizards';
import { useLocalStorage } from '../hooks/useLocalStorage';
import {
  GAME_VERSION,
  PLAYER_LOG_DIR,
  PROGRESS_STORAGE_KEY,
  STORE_ORDER,
  ProgressTracker,
  isMissingWizard,
  sanitizeSnapshot,
  storeLabel,
} from '../lib/playerLog';
import { forecastRanks, recentRuns } from '../lib/forecast';
import type { WizardForecast } from '../lib/forecast';
import { recommend } from '../insights/recommendations';
import type { Recommendation } from '../insights/recommendations';
import { createDesktopLogSource, isDesktop, playerLogPath } from '../platform/tauriLogSource';
import { createFileHandleSource } from '../platform/webLogSource';
import type { RunRecord } from '../store/history';
import { getHistoryRepository } from '../store/historyStore';
import { HistoryRecorder } from '../store/recorder';
import type { CurrentRun, ProgressSnapshot, RankEntry } from '../lib/playerLog';
import type { WizardId } from '../types';
import { Panel, SectionTitle } from './ui';

const POLL_MS = 4000;

/** Fehler beim Speichern des Verlaufs sollen die Live-Anzeige nicht unterbrechen. */
function logHistoryError(e: unknown): void {
  console.error('Verlauf konnte nicht gespeichert werden:', e);
}

const BTN =
  'inline-flex items-center gap-1 rounded border border-slate-line bg-slate-hud px-2 py-1 text-xs text-slate-300 transition-colors hover:border-slate-soft hover:text-white disabled:cursor-not-allowed disabled:opacity-50';

const pct = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });
const clock = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const when = new Intl.DateTimeFormat('de-DE', { dateStyle: 'short', timeStyle: 'short' });

/** Anzahl der Runs im Abschnitt „Letzte Runs“. */
const RECENT_RUNS = 5;

/** Teil der File System Access API, der nicht in der TypeScript-DOM-Bibliothek steht. */
interface FilePickerOptions {
  id?: string;
  multiple?: boolean;
  types?: { description?: string; accept: Record<string, string[]> }[];
}
type ShowOpenFilePicker = (options?: FilePickerOptions) => Promise<FileSystemFileHandle[]>;

function getFilePicker(): ShowOpenFilePicker | null {
  const w = window as Window & { showOpenFilePicker?: ShowOpenFilePicker };
  return typeof w.showOpenFilePicker === 'function' ? w.showOpenFilePicker.bind(window) : null;
}

function errorText(e: unknown): string {
  if (e instanceof DOMException) {
    if (e.name === 'NotAllowedError') return 'Kein Lesezugriff auf die Datei. Bitte Player.log erneut wählen.';
    if (e.name === 'SecurityError') return 'Live-Zugriff ist hier blockiert. Lade die Datei über „Einmalig laden“.';
    if (e.name === 'NotFoundError') return 'Player.log wurde nicht mehr gefunden. Bitte erneut wählen.';
  }
  return e instanceof Error ? e.message : 'Die Datei konnte nicht gelesen werden.';
}

function gainLabel(entry: RankEntry): string | null {
  if (entry.prevRank === null || entry.prevProgress === null) return null;
  if (entry.rank > entry.prevRank) return `+${entry.rank - entry.prevRank} Rang`;
  const delta = entry.progress - entry.prevProgress;
  return delta >= 0.01 ? `+${pct.format(delta)} %` : null;
}

interface RankRowProps {
  entry: RankEntry;
  name: string;
  color: string;
  active: boolean;
  forecast: WizardForecast | undefined;
}

function RankRow({ entry, name, color, active, forecast }: RankRowProps) {
  const gain = gainLabel(entry);
  const width = Math.min(100, Math.max(0, entry.progress));
  return (
    <li className={`rounded px-1.5 py-1 ${active ? 'bg-slate-line/60' : ''}`}>
      <div className="flex items-center gap-2 text-xs">
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} aria-hidden />
        <span className="min-w-0 flex-1 truncate font-medium text-slate-200">{name}</span>
        {gain ? (
          <span className="shrink-0 font-mono text-[11px] text-el-acid" title="Seit der letzten Änderung in dieser Spielsitzung">
            {gain}
          </span>
        ) : null}
        <span className="shrink-0 font-mono text-[11px] text-slate-300">Rang {entry.rank}</span>
      </div>
      <div
        className="mt-1 h-1 overflow-hidden rounded bg-slate-line"
        role="progressbar"
        aria-label={`${name}: Fortschritt zum nächsten Rang`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(width)}
        title={`${pct.format(entry.progress)} % zum nächsten Rang`}
      >
        <div className="h-full rounded" style={{ width: `${width}%`, backgroundColor: color }} />
      </div>
      {forecast ? (
        <p
          className="mt-0.5 text-[11px] text-slate-500"
          title={`Durchschnitt aus ${forecast.runs} ${forecast.runs === 1 ? 'Run' : 'Runs'} mit Zuwachs`}
        >
          nächster Rang in ca. {forecast.runsToNextRank} {forecast.runsToNextRank === 1 ? 'Run' : 'Runs'} · Ø +
          {pct.format(forecast.avgGain)} % pro Run
        </p>
      ) : null}
    </li>
  );
}

function RunView({ run }: { run: CurrentRun }) {
  const known = STORE_ORDER.filter((kind) => (run.stores[kind] ?? 0) > 0);
  const other = Object.keys(run.stores)
    .filter((kind) => !STORE_ORDER.includes(kind))
    .sort();
  const kinds = [...known, ...other];
  const title = run.ranked ? 'Letzter Run' : run.ending ? 'Aktueller Run · endet' : 'Aktueller Run · läuft';

  return (
    <div>
      <SectionTitle>{title}</SectionTitle>
      {kinds.length === 0 ? (
        <p className="text-xs text-slate-500">Noch keine Shops in diesem Run.</p>
      ) : (
        <ul className="flex flex-wrap gap-1" aria-label="Shops in diesem Run">
          {kinds.map((kind) => (
            <li key={kind} className="chip border-slate-line text-slate-300">
              <span className="font-mono font-semibold text-white">{run.stores[kind] ?? 0}</span>
              {storeLabel(kind)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Höchstens so viele Empfehlungen zeigt das Panel an. */
const MAX_RECOMMENDATIONS = 5;

interface RecommendationsProps {
  items: readonly Recommendation[];
  wizards: ReadonlyMap<WizardId, { name: string; color: string }>;
}

function RecommendationsView({ items, wizards }: RecommendationsProps) {
  return (
    <div>
      <SectionTitle>Empfehlungen</SectionTitle>
      <ul className="stagger-in flex flex-col gap-1">
        {items.map((rec) => {
          const wizard = wizards.get(rec.wizardId);
          return (
            <li key={`${rec.kind}:${rec.wizardId}`} className="rounded border border-slate-line px-1.5 py-1 text-[11px]">
              <div className="flex min-w-0 items-center gap-1 text-xs font-semibold text-slate-100">
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: wizard?.color ?? '#64748B' }}
                  aria-hidden
                />
                <span className="min-w-0 break-words">{rec.title}</span>
              </div>
              <p className="mt-0.5 break-words text-slate-400">{rec.reason}</p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

interface RecentRunsProps {
  runs: readonly RunRecord[];
  wizards: ReadonlyMap<WizardId, { name: string; color: string }>;
}

function RecentRunsView({ runs, wizards }: RecentRunsProps) {
  return (
    <div>
      <SectionTitle>Letzte Runs</SectionTitle>
      <ul className="stagger-in flex flex-col gap-1">
        {runs.map((run) => {
          const shops = Object.values(run.stores).reduce((sum, n) => sum + n, 0);
          return (
            <li
              key={run.id}
              className="flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded border border-slate-line px-1.5 py-1 text-[11px]"
            >
              <span className="font-mono text-slate-500">{when.format(run.endedAt)}</span>
              <span className="text-slate-400">
                {shops} {shops === 1 ? 'Shop' : 'Shops'}
              </span>
              {run.gains.map((g) => {
                const wizard = wizards.get(g.wizardId);
                return (
                  <span key={g.wizardId} className="inline-flex min-w-0 items-center gap-1 text-slate-300">
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: wizard?.color ?? '#64748B' }}
                      aria-hidden
                    />
                    <span className="truncate">{wizard?.name ?? g.wizardId}</span>
                    <span className="shrink-0 font-mono text-el-acid">+{pct.format(g.gain)} %</span>
                  </span>
                );
              })}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

interface Props {
  activeWizardId: WizardId;
  onSelectWizard: (wizardId: WizardId) => void;
  /** Kompaktmodus: nur aktueller Run und Rang des aktiven Zauberers, ohne Verlauf. */
  compact?: boolean;
}

/**
 * Zeigt Rang und Rang-Fortschritt aller Zauberer aus Player.log.
 * Chrome und Edge lesen die gewählte Datei alle paar Sekunden neu ein; andere Browser laden sie einmalig.
 * Die Datei wird nur gelesen. Der zuletzt eingelesene Stand bleibt in localStorage erhalten.
 */
export function ProgressPanel({ activeWizardId, onSelectWizard, compact = false }: Props) {
  const [snapshot, setSnapshot] = useLocalStorage<ProgressSnapshot | null>(PROGRESS_STORAGE_KEY, () => null, sanitizeSnapshot);
  const [handle, setHandle] = useState<FileSystemFileHandle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const [generation, setGeneration] = useState(0);
  const canWatch = useMemo(() => getFilePicker() !== null, []);
  const wizards = useMemo(() => new Map(WIZARDS.map((w) => [w.id, w] as const)), []);
  const [runs, setRuns] = useState<RunRecord[]>([]);
  // Im Desktop-Programm liest Rust Player.log selbst mit; das Mitlesen startet automatisch.
  const desktop = useMemo(() => isDesktop(), []);
  const [desktopLive, setDesktopLive] = useState(desktop);
  const [logPath, setLogPath] = useState<string | null>(null);
  const live = handle !== null || desktopLive;

  useEffect(() => {
    if (!desktop) return undefined;
    let cancelled = false;
    playerLogPath().then(
      (p) => {
        if (!cancelled) setLogPath(p);
      },
      (e: unknown) => console.warn('player_log_path fehlgeschlagen', e),
    );
    return () => {
      cancelled = true;
    };
  }, [desktop]);

  const reloadHistory = useCallback(() => {
    void getHistoryRepository().listRuns().then(setRuns, logHistoryError);
  }, []);

  useEffect(() => {
    reloadHistory();
  }, [reloadHistory]);

  const forecasts = useMemo(() => forecastRanks(runs, snapshot?.ranks ?? []), [runs, snapshot]);
  const latestRuns = useMemo(() => recentRuns(runs, RECENT_RUNS), [runs]);
  const recommendations = useMemo(
    () => recommend(runs, snapshot?.ranks ?? [], Date.now()).slice(0, MAX_RECOMMENDATIONS),
    [runs, snapshot],
  );

  const apply = useCallback(
    (next: ProgressSnapshot) => {
      if (next.ranks.length === 0 && next.currentRun === null) {
        setError('In der Datei stehen noch keine Fortschrittsdaten. Ist es die Player.log von The Spell Brigade?');
        return;
      }
      // Frisches Log ohne Rang-Block: bekannte Ränge behalten, nur den Run aktualisieren.
      setSnapshot((prev) =>
        next.ranks.length === 0 && prev ? { ...next, ranks: prev.ranks, lastWizardId: prev.lastWizardId } : next,
      );
      setError(null);
    },
    [setSnapshot],
  );

  const ingest = useCallback(
    async (file: File) => {
      const text = await file.text();
      const tracker = new ProgressTracker();
      const recorder = new HistoryRecorder(getHistoryRepository(), GAME_VERSION, logHistoryError);
      for (const line of text.split(/\r?\n/)) recorder.handle(tracker.feed(line), file.lastModified);
      recorder.handle(tracker.flush(), file.lastModified);
      apply(tracker.snapshot(file.name, file.lastModified));
      void recorder.idle().then(reloadHistory);
    },
    [apply, reloadHistory],
  );

  // Live: Es werden nur neu angehängte Zeilen gelesen. Nach einem Spielneustart beginnt der Tracker von vorn.
  // generation erzwingt einen Neustart der Quelle („Neu einlesen“).
  useEffect(() => {
    const source = handle ? createFileHandleSource(handle, POLL_MS) : desktopLive ? createDesktopLogSource() : null;
    if (!source) return undefined;
    const tracker = new ProgressTracker();
    const recorder = new HistoryRecorder(getHistoryRepository(), GAME_VERSION, logHistoryError);
    return source.start({
      onReset: () => {
        tracker.reset();
        recorder.reset();
      },
      onLines: (lines, info) => {
        const at = Date.now();
        let ranked = false;
        for (const line of lines) {
          const events = tracker.feed(line);
          if (events.some((e) => e.type === 'rankBlock')) ranked = true;
          recorder.handle(events, at);
        }
        apply(tracker.snapshot(info.fileName, info.fileModified));
        // Neue Runs entstehen nur mit einem Rang-Block; sonst bleibt der Verlauf unverändert.
        if (ranked) void recorder.idle().then(reloadHistory);
      },
      onError: (e) => {
        setError(errorText(e));
        setHandle(null);
        setDesktopLive(false);
      },
    });
  }, [handle, desktopLive, generation, apply, reloadHistory]);

  const connectDesktop = () => {
    setError(null);
    setHandle(null);
    setDesktopLive(true);
  };

  const disconnect = () => {
    setHandle(null);
    setDesktopLive(false);
  };

  const connect = async () => {
    setError(null);
    const picker = getFilePicker();
    if (!picker) {
      inputRef.current?.click();
      return;
    }
    try {
      const [picked] = await picker({
        id: 'sbc-player-log',
        multiple: false,
        types: [{ description: 'Unity-Log (Player.log)', accept: { 'text/plain': ['.log'] } }],
      });
      if (picked) setHandle(picked);
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      setError(errorText(e));
    }
  };

  /** Liest die Datei von vorn neu ein, indem die Live-Quelle neu startet. */
  const refresh = () => {
    if (!live) return;
    setError(null);
    setGeneration((g) => g + 1);
  };

  const onInput = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setHandle(null);
    setDesktopLive(false);
    setBusy(true);
    ingest(file)
      .catch((err: unknown) => setError(errorText(err)))
      .finally(() => setBusy(false));
  };

  const clear = () => {
    setSnapshot(null);
    setHandle(null);
    setDesktopLive(false);
    setError(null);
  };

  /** Löscht alle gespeicherten Rang-Stände und Runs aus IndexedDB, nach Rückfrage. */
  const clearHistory = () => {
    if (!window.confirm('Gesamten Verlauf mit allen gespeicherten Runs löschen? Das lässt sich nicht rückgängig machen.')) return;
    getHistoryRepository()
      .clear()
      .then(
        () => setRuns([]),
        (e: unknown) => setError(errorText(e)),
      );
  };

  const sorted = snapshot ? [...snapshot.ranks].sort((a, b) => b.rank - a.rank || b.progress - a.progress) : [];
  const missing = snapshot && snapshot.ranks.length > 0 ? WIZARDS.filter((w) => !snapshot.ranks.some((r) => r.wizardId === w.id)) : [];
  const lastWizard = snapshot?.lastWizardId ? wizards.get(snapshot.lastWizardId) : undefined;
  // Kompaktmodus: nur der aktive Zauberer, ersatzweise der zuletzt gespielte.
  const activeRanks = sorted.filter((r) => r.wizardId === activeWizardId);
  const shownRanks = !compact
    ? sorted
    : activeRanks.length > 0
      ? activeRanks
      : sorted.filter((r) => r.wizardId === snapshot?.lastWizardId);
  const shownMissing = compact ? [] : missing;

  return (
    <Panel
      title="Spielfortschritt"
      icon={TrendingUp}
      actions={
        live ? (
          <span
            className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-el-acid"
            title={
              handle
                ? `Liest ${handle.name} alle ${POLL_MS / 1000} Sekunden neu ein`
                : `Liest ${logPath ?? 'Player.log'} laufend mit`
            }
          >
            <Radio className="h-3 w-3" aria-hidden />
            Live
          </span>
        ) : null
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-1">
          {desktop ? (
            <>
              {!desktopLive ? (
                <button type="button" className={BTN} onClick={connectDesktop}>
                  <Radio className="h-3.5 w-3.5" aria-hidden />
                  Live verbinden
                </button>
              ) : null}
              <button type="button" className={BTN} onClick={() => inputRef.current?.click()} disabled={busy}>
                <Upload className="h-3.5 w-3.5" aria-hidden />
                Einmalig laden
              </button>
            </>
          ) : canWatch ? (
            <>
              <button type="button" className={BTN} onClick={() => void connect()}>
                <FolderOpen className="h-3.5 w-3.5" aria-hidden />
                {handle ? 'Andere Datei' : 'Live verbinden'}
              </button>
              <button type="button" className={BTN} onClick={() => inputRef.current?.click()} disabled={busy}>
                <Upload className="h-3.5 w-3.5" aria-hidden />
                Einmalig laden
              </button>
            </>
          ) : (
            <button type="button" className={BTN} onClick={() => inputRef.current?.click()} disabled={busy}>
              <FolderOpen className="h-3.5 w-3.5" aria-hidden />
              Player.log laden
            </button>
          )}
          {live ? (
            <>
              <button type="button" className={BTN} onClick={() => void refresh()} disabled={busy}>
                <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} aria-hidden />
                Neu einlesen
              </button>
              <button type="button" className={BTN} onClick={disconnect}>
                <X className="h-3.5 w-3.5" aria-hidden />
                Trennen
              </button>
            </>
          ) : null}
          {snapshot ? (
            <button type="button" className={`${BTN} ml-auto`} onClick={clear} title="Gespeicherten Fortschritt aus dieser App löschen">
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
              Löschen
            </button>
          ) : null}
          {runs.length > 0 ? (
            <button
              type="button"
              className={`${BTN} ${snapshot ? '' : 'ml-auto'}`}
              onClick={clearHistory}
              title="Alle gespeicherten Runs und Prognosen löschen"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
              Verlauf löschen
            </button>
          ) : null}
          <input ref={inputRef} type="file" accept=".log,text/plain" className="hidden" onChange={onInput} />
        </div>

        {error ? (
          <p role="alert" className="rounded border border-red-900 bg-red-950/40 px-2 py-1 text-xs text-red-300">
            {error}
          </p>
        ) : null}

        {!snapshot && desktop ? (
          <div className="space-y-1.5 text-xs text-slate-400">
            <p>
              {desktopLive
                ? 'Spellsight liest die Logdatei des Spiels automatisch mit. Sobald das Spiel Rang-Daten schreibt, erscheinen sie hier.'
                : 'Das Mitlesen ist getrennt. Mit „Live verbinden“ startet es wieder.'}
            </p>
            {logPath ? (
              <code className="block break-all rounded bg-obsidian px-1.5 py-1 font-mono text-[11px] text-slate-300">{logPath}</code>
            ) : null}
          </div>
        ) : !snapshot ? (
          <div className="space-y-1.5 text-xs text-slate-400">
            <p>
              Die Spielstände sind verschlüsselt. Rang und Fortschritt aller Zauberer schreibt das Spiel aber in seine
              Logdatei. Die App liest sie nur, und die Daten bleiben auf deinem PC.
            </p>
            <p>
              Ordner im Datei-Dialog in die Adresszeile einfügen und <span className="font-mono text-slate-300">Player.log</span>{' '}
              wählen:
            </p>
            <code className="block break-all rounded bg-obsidian px-1.5 py-1 font-mono text-[11px] text-slate-300">{PLAYER_LOG_DIR}</code>
            {!canWatch ? (
              <p>Dieser Browser kann die Datei nicht live beobachten. Lade sie nach einem Run erneut; Chrome und Edge aktualisieren automatisch.</p>
            ) : null}
          </div>
        ) : (
          <>
            <p className="text-[11px] text-slate-500">
              {snapshot.fileName} · Stand {clock.format(snapshot.importedAt)} · {snapshot.runsWithStores}{' '}
              {snapshot.runsWithStores === 1 ? 'Run' : 'Runs'} in dieser Spielsitzung
              {live ? '' : ' · nicht verbunden'}
            </p>

            {snapshot.currentRun ? <RunView run={snapshot.currentRun} /> : null}

            {lastWizard ? (
              <div className="flex flex-wrap items-center gap-2 rounded border border-slate-line bg-obsidian px-2 py-1.5 text-xs">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: lastWizard.color }} aria-hidden />
                <span className="text-slate-400">
                  Letzter Fortschritt: <span className="font-semibold text-white">{lastWizard.name}</span>
                </span>
                {lastWizard.id !== activeWizardId ? (
                  <button type="button" className={`${BTN} ml-auto`} onClick={() => onSelectWizard(lastWizard.id)}>
                    Im HUD übernehmen
                  </button>
                ) : (
                  <span className="ml-auto text-[11px] text-slate-500">im HUD aktiv</span>
                )}
              </div>
            ) : null}

            {shownRanks.length > 0 ? (
              <div>
                <SectionTitle>Ränge</SectionTitle>
                <ul className="flex flex-col gap-0.5">
                  {shownRanks.map((entry) => {
                    const wizard = wizards.get(entry.wizardId);
                    if (!wizard) return null;
                    return (
                      <RankRow
                        key={entry.wizardId}
                        entry={entry}
                        name={wizard.name}
                        color={wizard.color}
                        active={entry.wizardId === activeWizardId}
                        forecast={forecasts.get(entry.wizardId)}
                      />
                    );
                  })}
                  {shownMissing.map((wizard) => (
                    <li key={wizard.id} className="flex items-center justify-between gap-2 px-1.5 py-1 text-xs text-slate-600">
                      <span className="truncate">{wizard.name}</span>
                      <span className="shrink-0 text-[11px]">
                        {isMissingWizard(wizard.id) ? `nicht in Version ${GAME_VERSION}` : 'keine Daten im Log'}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {compact || recommendations.length === 0 ? null : (
              <RecommendationsView items={recommendations} wizards={wizards} />
            )}

            {compact ? null : latestRuns.length > 0 ? (
              <RecentRunsView runs={latestRuns} wizards={wizards} />
            ) : sorted.length > 0 ? (
              <p className="text-[11px] text-slate-500">
                Prognosen erscheinen, sobald ein Run mit Rang-Zuwachs gespeichert ist.
              </p>
            ) : null}

            {snapshot.formatUnknown ? (
  <p className="text-[11px] text-amber-300">
    Log-Format unbekannt: Spellsight erkennt die Zeilen der Player.log nicht. Die angezeigten Werte können veraltet sein.
  </p>
) : null}
{snapshot.unknownNames.length > 0 ? (
              <p className="text-[11px] text-amber-300">Unbekannte Zauberer im Log: {snapshot.unknownNames.join(', ')}</p>
            ) : null}
          </>
        )}
      </div>
    </Panel>
  );
}