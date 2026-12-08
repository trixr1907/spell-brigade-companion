import { Fragment } from 'react';
import type { DraftData } from '../../lib/liveStore';
import type { DraftOffer, ElementType, Maybe, StoreGenerationType } from '../../types/protocol';
import { isUnavailable, maybeValue } from '../../lib/cockpitStore';

interface DraftViewProps {
  draft: DraftData;
}

/* ------------------------------------------------------------------ */
/* Konstanten                                                          */
/* ------------------------------------------------------------------ */

const EL_COLORS: Partial<Record<string, string>> = {
  fire:            '#FF5A1F',
  firedouble:      '#FF5A1F',
  ice:             '#38BDF8',
  icedouble:       '#38BDF8',
  lightning:       '#FACC15',
  lightningdouble: '#FACC15',
  acid:            '#84CC16',
  aciddouble:      '#84CC16',
  dark:            '#A855F7',
  darkdouble:      '#A855F7',
  firelightning:   '#FF8C00',
  fireice:         '#BB99FF',
  acidfire:        '#B5CC16',
  acidlightning:   '#C4E815',
  acidice:         '#6EE7B7',
  icelightning:    '#93C5FD',
  darkfire:        '#D946EF',
  darklightning:   '#C084FC',
};

/** Feste Reihenfolge der 5 Basis-Elemente für das Grid. */
const BASE_ELEMENTS: ElementType[] = ['Fire', 'Ice', 'Lightning', 'Acid', 'Dark'];

/** Infusions-Kombination (sortiert) → Farbe. */
const INFUSION_COLORS: Record<string, string> = {
  'fire+ice':        '#BB99FF',
  'fire+lightning':  '#FF8C00',
  'fire+acid':       '#B5CC16',
  'fire+dark':       '#D946EF',
  'ice+lightning':   '#93C5FD',
  'ice+acid':        '#6EE7B7',
  'ice+dark':        '#A78BFA',
  'lightning+acid':  '#C4E815',
  'lightning+dark':  '#C084FC',
  'acid+dark':       '#86EFAC',
};

function infusionKey(a: ElementType, b: ElementType): string {
  return [a.toLowerCase(), b.toLowerCase()].sort().join('+');
}

function infusionColor(a: ElementType, b: ElementType): string {
  return INFUSION_COLORS[infusionKey(a, b)] ?? '#4B5563';
}

/* ------------------------------------------------------------------ */
/* Hilfsfunktionen                                                     */
/* ------------------------------------------------------------------ */

function resolveElement(el: Maybe<ElementType> | undefined): ElementType | null {
  if (!el) return null;
  if (isUnavailable(el)) return null;
  if (el === 'None') return null;
  return el;
}

function elColor(el: ElementType | null): string {
  if (!el) return '#8E9AB0';
  return EL_COLORS[el.toLowerCase()] ?? '#8E9AB0';
}

/** Zählt wie oft jedes Basis-Element in den aktuellen Angeboten vorkommt. */
function countElements(offers: DraftOffer[]): Map<ElementType, number> {
  const m = new Map<ElementType, number>();
  for (const o of offers) {
    const el = resolveElement(o.element);
    if (el) {
      // Normalisieren: "firedouble" → "fire"
      const base = BASE_ELEMENTS.find((b) => el.toLowerCase().startsWith(b.toLowerCase()));
      if (base) m.set(base, (m.get(base) ?? 0) + 1);
    }
  }
  return m;
}

/* ------------------------------------------------------------------ */
/* 5×5 Infusions-Synergie-Grid                                        */
/* ------------------------------------------------------------------ */

/**
 * Zeigt eine 5×5-Matrix der 10 Infusions-Kombinationen.
 * Achsen = Basis-Elemente; Diagonale = Doubled (Einzel-Infusion).
 * Felder mit Elementen, die in den aktuellen Angeboten vorkommen, werden hervorgehoben.
 * Die Verwässerungswarnung erscheint wenn ≥3 verschiedene Elemente angeboten werden.
 */
function InfusionGrid({ offers }: { offers: DraftOffer[] }) {
  const counts = countElements(offers);
  const active = new Set<ElementType>(
    BASE_ELEMENTS.filter((e) => (counts.get(e) ?? 0) > 0),
  );
  const dilution = active.size >= 3;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <span
          className="text-[9px] font-bold uppercase tracking-wider text-slate-600"
        >
          Infusions-Synergie
        </span>
        {dilution && (
          <span
            className="text-[9px] font-bold px-1.5 py-0.5 rounded"
            style={{ color: '#FACC15', background: '#FACC1510', border: '1px solid #FACC1540' }}
          >
            ⚠ Verwässerung ({active.size} Elemente)
          </span>
        )}
      </div>

      {/* Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `20px repeat(${BASE_ELEMENTS.length}, 1fr)`,
          gap: '2px',
        }}
      >
        {/* Leerfeld oben-links */}
        <div />
        {/* Spalten-Köpfe */}
        {BASE_ELEMENTS.map((el) => (
          <div
            key={el}
            className="text-center text-[8px] font-bold uppercase pb-0.5 truncate"
            style={{
              color: active.has(el) ? elColor(el) : '#475569',
            }}
            title={el}
          >
            {el.slice(0, 3)}
          </div>
        ))}

        {/* Zeilen */}
        {BASE_ELEMENTS.map((rowEl, ri) => (
          <Fragment key={rowEl}>
            {/* Zeilen-Kopf */}
            <div
              key={`row-${rowEl}`}
              className="text-[8px] font-bold uppercase flex items-center justify-end pr-0.5 truncate"
              style={{
                color: active.has(rowEl) ? elColor(rowEl) : '#475569',
              }}
              title={rowEl}
            >
              {rowEl.slice(0, 3)}
            </div>

            {/* Zellen */}
            {BASE_ELEMENTS.map((colEl, ci) => {
              if (ci < ri) {
                // Untere Hälfte: leer (Spiegelung)
                return (
                  <div
                    key={`${rowEl}-${colEl}`}
                    style={{ background: '#07090E' }}
                    className="rounded-sm"
                  />
                );
              }
              if (ci === ri) {
                // Diagonale: Doubled (gleiche Element-Infusion)
                const isActive = active.has(rowEl);
                const color = elColor(rowEl);
                return (
                  <div
                    key={`${rowEl}-diag`}
                    className="rounded-sm flex items-center justify-center"
                    style={{
                      background: isActive ? `${color}25` : '#0D111A',
                      border: `1px solid ${isActive ? color : '#1E2636'}`,
                      minHeight: '20px',
                      opacity: isActive ? 1 : 0.4,
                    }}
                    title={`${rowEl} Double`}
                  >
                    <span
                      className="text-[7px] font-bold leading-none"
                      style={{ color: isActive ? color : '#475569' }}
                    >
                      ×2
                    </span>
                  </div>
                );
              }
              // Obere Hälfte: Infusion aus zwei verschiedenen Elementen
              const bothActive = active.has(rowEl) && active.has(colEl);
              const eitherActive = active.has(rowEl) || active.has(colEl);
              const iColor = infusionColor(rowEl, colEl);
              return (
                <div
                  key={`${rowEl}-${colEl}`}
                  className="rounded-sm flex items-center justify-center"
                  style={{
                    background: bothActive ? `${iColor}20` : '#0D111A',
                    border: `1px solid ${bothActive ? iColor : eitherActive ? '#2A3447' : '#141B27'}`,
                    minHeight: '20px',
                    opacity: bothActive ? 1 : eitherActive ? 0.6 : 0.3,
                    transition: 'opacity 0.15s, border-color 0.15s',
                  }}
                  title={`${rowEl} + ${colEl}`}
                >
                  <span
                    className="text-[7px] leading-none font-semibold truncate px-0.5"
                    style={{ color: bothActive ? iColor : '#374151' }}
                  >
                    {rowEl.slice(0, 2)}+{colEl.slice(0, 2)}
                  </span>
                </div>
              );
            })}
          </Fragment>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Soft-Cap-Warnung                                                    */
/* ------------------------------------------------------------------ */

function SoftCapWarning({ offers, chosen }: { offers: DraftOffer[]; chosen: number | null }) {
  if (chosen !== null) return null;
  const counts: Record<string, number> = {};
  for (const o of offers) {
    const el = resolveElement(o.element);
    if (el) counts[el] = (counts[el] ?? 0) + 1;
  }
  const warnings = Object.entries(counts)
    .filter(([, n]) => n > 1)
    .map(([el]) => el as ElementType);
  if (warnings.length === 0) return null;

  return (
    <div
      className="flex items-center gap-2 px-2 py-1.5 rounded text-[10px]"
      style={{ background: '#1A120A', border: '1px solid #FACC1540' }}
    >
      <span className="text-yellow-400 font-bold">⚠</span>
      <span className="text-yellow-300">
        Viele{' '}
        {warnings.map((el, i) => (
          <span key={el}>
            {i > 0 && ', '}
            <span style={{ color: elColor(el) }}>{el}</span>
          </span>
        ))}
        {' '}— Soft-Cap prüfen
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Angebots-Karte                                                      */
/* ------------------------------------------------------------------ */

function OfferCard({ offer, isChosen }: { offer: DraftOffer; isChosen: boolean }) {
  const el = resolveElement(offer.element);
  const color = elColor(el);
  const spellLabel = offer.spell && !isUnavailable(offer.spell) ? String(offer.spell) : null;

  return (
    <div
      className="flex flex-col gap-2 p-3 rounded-lg transition-all"
      style={{
        background: isChosen ? `${color}18` : '#0D111A',
        border: `1px solid ${isChosen ? color : '#1E2636'}`,
        boxShadow: isChosen ? `0 0 12px ${color}30` : undefined,
      }}
    >
      <div className="flex items-center gap-2 flex-wrap">
        {el && (
          <span
            className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded"
            style={{ color, background: `${color}20`, border: `1px solid ${color}50` }}
          >
            {el}
          </span>
        )}
        <span className="text-[9px] text-slate-500 uppercase tracking-wider">
          {offer.generationType}
        </span>
        {isChosen && (
          <span className="ml-auto text-[9px] font-bold text-green-400">✓ Gewählt</span>
        )}
        <span className="text-[9px] text-slate-600 tabular-nums ml-auto">#{offer.index}</span>
      </div>

      <div className="font-semibold text-sm text-slate-100 leading-tight">
        {offer.titleEntry || <span className="text-slate-500 italic">Unbekannt</span>}
      </div>

      {offer.descriptionEntry && (
        <div className="text-[11px] text-slate-400 leading-snug">{offer.descriptionEntry}</div>
      )}

      {spellLabel && (
        <div className="mt-auto">
          <span
            className="text-[9px] font-mono px-1 py-0.5 rounded"
            style={{ color: '#8E9AB0', border: '1px solid #2A3447', background: '#161D2C' }}
          >
            {spellLabel}
          </span>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Haupt-View                                                          */
/* ------------------------------------------------------------------ */

export function DraftView({ draft }: DraftViewProps) {
  const offers = draft.offers ?? [];
  const chosen = draft.chosenIndex;

  const storeType = maybeValue(draft.storeType) as StoreGenerationType | null;
  const rerollsLeft = maybeValue(draft.rerollsLeft);
  const playersLeftToChoose = maybeValue(draft.playersLeftToChoose);
  const hasReroll = rerollsLeft != null && rerollsLeft > 0;

  return (
    <div
      className="flex flex-col gap-3 h-full overflow-y-auto"
      style={{ background: '#07090E', color: '#D1D9E6' }}
    >
      {/* Header */}
      <div
        className="flex items-center gap-3 px-3 py-2 flex-shrink-0"
        style={{ borderBottom: '1px solid #1E2636' }}
      >
        <span className="text-xs font-bold text-slate-200 uppercase tracking-wider">Draft</span>
        {storeType && (
          <span className="text-[10px] text-slate-400 uppercase tracking-wider">{storeType}</span>
        )}
        <div className="flex-1" />
        {playersLeftToChoose != null && playersLeftToChoose > 0 && (
          <span className="text-[10px] text-slate-400 tabular-nums">
            {playersLeftToChoose} wählen noch
          </span>
        )}
        {hasReroll && rerollsLeft != null && (
          <span
            className="text-[10px] px-2 py-0.5 rounded tabular-nums font-bold"
            style={{ color: '#38BDF8', border: '1px solid #38BDF840', background: '#38BDF812' }}
          >
            {rerollsLeft}× Reroll
          </span>
        )}
      </div>

      {/* Soft-Cap-Warnung */}
      {offers.length > 0 && (
        <div className="mx-3 flex-shrink-0">
          <SoftCapWarning offers={offers} chosen={chosen} />
        </div>
      )}

      {/* 5×5 Infusions-Synergie-Grid */}
      {offers.length > 0 && chosen === null && (
        <div
          className="mx-3 p-2 rounded flex-shrink-0"
          style={{ border: '1px solid #1E2636', background: '#0A0D14' }}
        >
          <InfusionGrid offers={offers} />
        </div>
      )}

      {/* Angebots-Karten */}
      <div className="mx-3 flex flex-col gap-2 flex-shrink-0">
        {offers.length === 0 ? (
          <div className="flex items-center justify-center h-24 text-slate-600 italic text-sm">
            Keine Angebote
          </div>
        ) : (
          offers.map((offer) => (
            <OfferCard key={offer.index} offer={offer} isChosen={chosen === offer.index} />
          ))
        )}
      </div>

      {/* Reroll-Hinweis */}
      {!hasReroll && rerollsLeft === 0 && chosen === null && (
        <div
          className="mx-3 mb-2 px-2 py-1 rounded text-[10px] text-slate-500 text-center flex-shrink-0"
          style={{ border: '1px solid #1E2636' }}
        >
          Keine Rerolls mehr
        </div>
      )}
    </div>
  );
}