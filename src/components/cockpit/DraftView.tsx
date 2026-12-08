import type { DraftData } from '../../lib/liveStore';
import type { DraftOffer, ElementType, Maybe, StoreGenerationType } from '../../types/protocol';
import { isUnavailable, maybeValue } from '../../lib/cockpitStore';

interface DraftViewProps {
  draft: DraftData;
}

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

function OfferCard({ offer, isChosen }: { offer: DraftOffer; isChosen: boolean }) {
  const el = resolveElement(offer.element);
  const color = elColor(el);
  // spell: Maybe<SpellType> → nur string-Werte rendern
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
        {/* generationType ist plain StoreGenerationType (kein Maybe) */}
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

export function DraftView({ draft }: DraftViewProps) {
  const offers = draft.offers ?? [];
  const chosen = draft.chosenIndex; // number | null — kein Maybe

  // storeType, rerollsLeft, playersLeftToChoose sind Maybe<X> → auflösen
  const storeType = maybeValue(draft.storeType) as StoreGenerationType | null;
  const rerollsLeft = maybeValue(draft.rerollsLeft);
  const playersLeftToChoose = maybeValue(draft.playersLeftToChoose);
  const hasReroll = rerollsLeft != null && rerollsLeft > 0;

  return (
    <div
      className="flex flex-col gap-3 h-full"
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

      {/* Karten */}
      <div className="mx-3 flex flex-col gap-2 flex-1 overflow-y-auto">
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