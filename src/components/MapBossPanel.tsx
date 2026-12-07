import { Mountain, Skull, Target, ThumbsDown, ThumbsUp } from 'lucide-react';
import { getInfusion } from '../data/infusions';
import { BOSSES, OBJECTIVES } from '../data/objectivesAndBosses';
import { getRealm } from '../data/realms';
import { GameName, InfusionName, OrigBadge, Panel, SectionTitle, SourceBadge } from './ui';
import type { RealmId } from '../types';

export function MapBossPanel({ realmId }: { realmId: RealmId }) {
  const realm = getRealm(realmId);

  return (
    <div className="space-y-3">
      <Panel title={`Realm · ${realm.name}`} icon={Mountain} actions={<SourceBadge source={realm.source} />}>
        <ul className="space-y-1">
          {realm.hazards.map((hazard) => (
            <li key={hazard.name} className="text-xs">
              <OrigBadge>{hazard.name}</OrigBadge> <span className="text-slate-300">{hazard.effectDe}</span>
            </li>
          ))}
        </ul>
        {realm.tacticsDe.length > 0 ? (
          <div className="mt-2">
            <SectionTitle>Karten-Taktik</SectionTitle>
            <ul className="space-y-0.5 text-xs text-slate-300">
              {realm.tacticsDe.map((tactic) => (
                <li key={tactic} className="flex gap-1">
                  <span style={{ color: realm.color }} aria-hidden>
                    ›
                  </span>
                  <span>{tactic}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </Panel>

      <Panel title="Boss-Konter" icon={Skull}>
        <div className="stagger-in space-y-2">
          {BOSSES.map((boss) => (
            <article key={boss.id} className="rounded border border-slate-line bg-obsidian/60 p-2">
              <header className="flex flex-wrap items-center gap-1.5">
                <GameName name={boss.name} className="text-sm font-bold text-white" />
                <SourceBadge source={boss.source} />
              </header>
              <p className="mt-0.5 text-xs text-slate-400">{boss.summaryDe}</p>
              <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
                <ul className="space-y-0.5 text-xs">
                  {boss.dosDe.map((item) => (
                    <li key={item} className="flex items-start gap-1 text-emerald-200">
                      <ThumbsUp className="mt-0.5 h-3 w-3 shrink-0" aria-label="Do" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <ul className="space-y-0.5 text-xs">
                  {boss.dontsDe.map((item) => (
                    <li key={item} className="flex items-start gap-1 text-red-300">
                      <ThumbsDown className="mt-0.5 h-3 w-3 shrink-0" aria-label="Don't" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              {boss.bestInfusions.length > 0 ? (
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="text-slate-500">Beste Infusions:</span>
                  {boss.bestInfusions.map((id) => (
                    <InfusionName key={id} infusion={getInfusion(id)} />
                  ))}
                </div>
              ) : null}
            </article>
          ))}
        </div>
      </Panel>

      <Panel title="Objective-Schnellhilfe" icon={Target}>
        <div className="stagger-in space-y-1">
          {OBJECTIVES.map((objective) => (
            <details key={objective.id} className="group rounded border border-slate-line bg-obsidian/60">
              <summary className="flex cursor-pointer items-center gap-1.5 px-2 py-1.5 text-xs">
                <GameName name={objective.name} className="font-semibold text-slate-100" />
                <span className="min-w-0 truncate text-slate-500">{objective.summaryDe}</span>
              </summary>
              <div className="space-y-1 border-t border-slate-line px-2 py-1.5 text-xs">
                {objective.tipsDe.map((tip) => (
                  <p key={tip} className="text-slate-300">
                    › {tip}
                  </p>
                ))}
                {objective.variants.map((variant) => (
                  <p key={variant.name}>
                    <OrigBadge>{variant.name}</OrigBadge> <span className="text-slate-400">{variant.tipDe}</span>
                  </p>
                ))}
              </div>
            </details>
          ))}
        </div>
      </Panel>
    </div>
  );
}