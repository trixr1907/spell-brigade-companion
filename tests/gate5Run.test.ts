import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildScenario } from '../tools/mock-server/scenarios.mjs';
import { INITIAL_LIVE_STATE, applyMessage, onConnected, parseProtocolMessage } from '../src/lib/liveStore';
import type { LiveState } from '../src/lib/liveStore';
import { EMPTY_TRACKER, buildNewLiveRun, trackMessage } from '../src/lib/runRecorder';
import type { FinishedRun, RunTracker } from '../src/lib/runRecorder';
import type { NewLiveRun } from '../src/lib/debriefStore';

/** Lokale Wanduhr (ms) beim ersten Mock-Ereignis; Sensorzeit t wird darauf addiert. */
const WALL_START = 1_700_000_000_000;

interface Replay {
  runs: NewLiveRun[];
  finished: FinishedRun[];
  unparsed: number;
  final: LiveState;
  /** Tracker-Zustand nach der letzten Nachricht des Szenarios. */
  tracker: RunTracker;
}

/** Spielt ein Szenario durch dieselbe Kette, die useBridge im Live-Betrieb nutzt. */
function replay(name: string): Replay {
  let live: LiveState = { ...INITIAL_LIVE_STATE, ...onConnected() };
  let tracker: RunTracker = EMPTY_TRACKER;
  const runs: NewLiveRun[] = [];
  const finished: FinishedRun[] = [];
  let unparsed = 0;

  for (const raw of buildScenario(name)) {
    const msg = parseProtocolMessage(raw);
    if (!msg) {
      unparsed++;
      continue;
    }
    const now = WALL_START + raw.t;
    const next = applyMessage(live, msg, now);
    const step = trackMessage(tracker, live, msg, now);
    tracker = step.tracker;
    if (step.finished) {
      finished.push(step.finished);
      runs.push(buildNewLiveRun(next, step.finished));
    }
    live = next;
  }
  return { runs, finished, unparsed, final: live, tracker };
}

test('Gate 5: boss_and_debrief – jede Mock-Nachricht ist protokollkonform', () => {
  assert.equal(replay('boss_and_debrief').unparsed, 0);
});

test('Gate 5: boss_and_debrief erzeugt genau einen speicherbaren Run', () => {
  const { runs } = replay('boss_and_debrief');
  assert.equal(runs.length, 1);
});

test('Gate 5: gespeicherter Run trägt Lifecycle-Daten aus run_end', () => {
  const [run] = replay('boss_and_debrief').runs;
  assert.ok(run);
  assert.equal(run.endReason, 'BossDefeated');
  assert.equal(run.runState, 'IsSuccessful');
  assert.equal(run.map, 'mock-map');
  assert.equal(run.wizard, 'mock-wizard');
  assert.equal(typeof run.wavesReached, 'number');
  assert.ok((run.wavesReached ?? 0) >= 5);
});

test('Gate 5: Dauer stammt aus run_start und run_end', () => {
  const [run] = replay('boss_and_debrief').runs;
  assert.ok(run);
  assert.ok(run.endedAt > run.startedAt, `endedAt ${run.endedAt} <= startedAt ${run.startedAt}`);
  // Der Boss-Kampf läuft mindestens bis t=10 s, der Run endet also frühestens danach.
  assert.ok(run.endedAt - run.startedAt >= 10);
});

test('Gate 5: Schaden, DPS und Spieler sind echte Aggregate statt Nullen', () => {
  const [run] = replay('boss_and_debrief').runs;
  assert.ok(run);
  assert.ok(run.totalDamage > 0, 'totalDamage ist 0');
  assert.ok(run.partyDps > 0, 'partyDps ist 0');
  assert.ok(Number.isFinite(run.partyDps));
  assert.equal(run.players.length, 2);
  const playerSum = run.players.reduce((sum, p) => sum + p.totalDamage, 0);
  assert.ok(playerSum > 0, 'kein Spieler hat Schaden');
  assert.ok(playerSum <= run.totalDamage + 1e-6, 'Spielersumme übersteigt Gesamtschaden');
  for (const p of run.players) {
    assert.ok(Number.isFinite(p.dps) && p.dps >= 0, `ungültige DPS für ${p.name}`);
  }
});

test('Gate 5: ohne Draft im Szenario bleibt die Draft-Historie leer', () => {
  const [run] = replay('boss_and_debrief').runs;
  assert.ok(run);
  assert.deepEqual(run.draftHistory, []);
});

test('Gate 5: Tracker ist nach run_end zurückgesetzt', () => {
  const { finished, tracker } = replay('boss_and_debrief');
  assert.equal(finished.length, 1);
  // Der Abschluss-Snapshot nach run_end darf keinen neuen Run anfangen und nichts aggregieren.
  assert.equal(tracker.startedAt, null);
  assert.deepEqual(tracker.draftChoices, []);
  assert.equal(tracker.agg.totalDamage, 0);
});

test('Gate 5: Replay ist deterministisch', () => {
  assert.deepEqual(replay('boss_and_debrief').runs, replay('boss_and_debrief').runs);
});