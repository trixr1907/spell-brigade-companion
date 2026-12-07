// Deterministische Mock-Szenarien für das Live-Protokoll v1 (protocol/schema.json).
// Alle Werte sind synthetisch (source: "mock"). Es werden keine Spielwerte behauptet.
// Gleiche Szenarien erzeugen immer exakt dieselbe Nachrichtenfolge (seeded PRNG).

const TICK_MS = 100;
const MAP = 'mock-map';
const WIZARD = 'mock-wizard';
const BOSS_HP = 12000;

function mulberry32(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r1 = (n) => Math.round(n * 10) / 10;
const r3 = (n) => Math.round(n * 1000) / 1000;

const PLAYER_DEFS = [
  {
    id: '76561198000000001',
    name: 'Mock-Alpha',
    color: '#ef4444',
    spells: [
      { spell: 'Orb', element: 'Fire', level: 3, infusions: 0, base: 420 },
      { spell: 'Laser', element: 'Lightning', level: 2, infusions: 1, base: 310 },
    ],
  },
  {
    id: '76561198000000002',
    name: 'Mock-Bravo',
    color: '#38bdf8',
    spells: [
      { spell: 'FallingStar', element: 'Ice', level: 2, infusions: 0, base: 260 },
      { spell: 'Mine', element: 'Acid', level: 1, infusions: 0, base: 150 },
    ],
  },
  {
    id: '76561198000000003',
    name: 'Mock-Charlie',
    color: '#a78bfa',
    spells: [{ spell: 'Boomerang', element: 'Dark', level: 2, infusions: 0, base: 230 }],
  },
];

const DRAFT_TABLE = {
  Improvement: [
    [['Orb', 'Fire'], ['Laser', 'Lightning'], ['FallingStar', 'Ice']],
    [['Mine', 'Acid'], ['Boomerang', 'Dark'], ['Orb', 'Fire']],
  ],
  Infusion: [
    [['Orb', 'Ice'], ['Orb', 'Lightning'], ['Laser', 'Acid']],
    [['Laser', 'Dark'], ['FallingStar', 'Fire'], ['Orb', 'Acid']],
  ],
};

function spellState(s) {
  return {
    spell: s.spell,
    element: s.element,
    level: s.level,
    infusions: s.infusions,
    totalDamage: Math.round(s.totalDamage),
    dps: s.dps,
  };
}

function publicPlayer(p) {
  return {
    id: p.id,
    name: p.name,
    color: p.color,
    status: p.status,
    revivesPerformed: p.revivesPerformed,
    pos: p.pos,
    spells: p.spells.map(spellState),
  };
}

class Session {
  constructor(playerCount, seed) {
    this.rand = mulberry32(seed);
    this.out = [];
    this.scheduled = [];
    this.entities = new Map();
    this.pendingUp = new Map();
    this.pendingDel = [];
    this.tickCount = 0;
    this.entitySeq = 0;
    this.ffSeq = 0;
    this.wave = 1;
    this.partyLevel = 1;
    this.xp = 0;
    this.progressDirty = false;
    this.boss = null;
    this.players = PLAYER_DEFS.slice(0, playerCount).map((d, i) => {
      const phase = (i * 2 * Math.PI) / playerCount;
      const radius = 6 + i * 2;
      return {
        id: d.id,
        name: d.name,
        color: d.color,
        status: 'Alive',
        revivesPerformed: 0,
        dirty: false,
        phase,
        radius,
        pos: { x: r1(Math.cos(phase) * radius), y: r1(Math.sin(phase) * radius) },
        spells: d.spells.map((s) => ({ ...s, totalDamage: 0, dps: 0 })),
      };
    });
  }

  emit(t, type, data) {
    this.out.push({ v: 1, type, seq: 0, t: Math.round(t), data });
  }

  finish() {
    return this.out
      .map((m, i) => ({ m, i }))
      .sort((a, b) => a.m.t - b.m.t || a.i - b.i)
      .map(({ m }, seq) => ({ ...m, seq }));
  }

  at(t, fn) {
    this.scheduled.push({ at: t, fn });
    this.scheduled.sort((a, b) => a.at - b.at);
  }

  randPos(range) {
    return { x: r1((this.rand() * 2 - 1) * range), y: r1((this.rand() * 2 - 1) * range) };
  }

  upsert(entity) {
    this.entities.set(entity.id, entity);
    this.pendingUp.set(entity.id, entity);
  }

  remove(id) {
    if (!this.entities.delete(id)) return;
    this.pendingUp.delete(id);
    this.pendingDel.push(id);
  }

  hello(t) {
    this.emit(t, 'hello', {
      protocolVersion: 1,
      pluginVersion: 'mock-1.0.0',
      gameVersion: 'mock',
      source: 'mock',
      isHost: true,
      map: MAP,
      wizard: WIZARD,
      capabilities: {
        players: 'available',
        spells: 'available',
        combatEvents: 'available',
        friendlyFire: 'available',
        draft: 'available',
        entities: 'available',
        bosses: 'available',
        objectives: 'available',
        challenges: 'unavailable',
        statusTimers: 'unavailable',
        arena: 'unavailable',
      },
    });
  }

  lifecycle(t, data) {
    this.emit(t, 'run_lifecycle', data);
  }

  snapshot(t, runActive = true) {
    this.pendingUp.clear();
    this.pendingDel.length = 0;
    this.progressDirty = false;
    this.emit(t, 'state_snapshot', {
      runActive,
      wave: this.wave,
      partyLevel: this.partyLevel,
      experience: this.xp,
      players: this.players.map(publicPlayer),
      entities: [...this.entities.values()],
    });
  }

  setLevel(level) {
    this.partyLevel = level;
    this.progressDirty = true;
  }

  draft(t0, kind) {
    const rounds = DRAFT_TABLE[kind];
    const offers = (round) =>
      rounds[round].map(([spell, element], index) => ({
        index,
        generationType: kind,
        titleEntry: `mock.${kind.toLowerCase()}.r${round}.${index}.title`,
        descriptionEntry: `mock.${kind.toLowerCase()}.r${round}.${index}.desc`,
        spell,
        element,
      }));
    const state = (open, round, rerollsLeft, playersLeftToChoose, chosenIndex, list) => ({
      open,
      storeType: kind,
      offers: list,
      rerollsLeft,
      playersLeftToChoose,
      chosenIndex,
    });
    this.emit(t0, 'draft_state', state(true, 0, 2, 1, null, offers(0)));
    this.emit(t0 + 3000, 'draft_state', state(true, 1, 1, 1, null, offers(1)));
    this.emit(t0 + 6000, 'draft_state', state(true, 1, 1, 0, 1, offers(1)));
    this.emit(t0 + 6600, 'draft_state', state(false, 1, 1, 0, 1, []));
  }

  spawnBoss(t) {
    this.boss = { hp: BOSS_HP, defeated: false };
    this.lifecycle(t, { event: 'boss_spawn', wave: this.wave });
    this.upsert({ id: 'boss-1', kind: 'boss', pos: { x: 0, y: -12 }, radius: 3, hpFraction: 1 });
  }

  kill(t, victimIdx, killerIdx) {
    const victim = this.players[victimIdx];
    const killer = this.players[killerIdx];
    victim.status = 'Down';
    victim.dirty = true;
    this.emit(t, 'combat_event', {
      kind: 'death',
      sourceId: killer.id,
      targetId: victim.id,
      spell: killer.spells[0].spell,
      element: killer.spells[0].element,
      amount: 120,
      isCrit: false,
      isDot: false,
      isBoss: false,
      isFriendlyFire: true,
      pos: victim.pos,
    });
    this.upsert({ id: 'revive-core-1', kind: 'revive_core', pos: victim.pos, radius: 1.5 });
  }

  revive(t, reviverIdx, targetIdx) {
    const reviver = this.players[reviverIdx];
    const target = this.players[targetIdx];
    target.status = 'Alive';
    target.dirty = true;
    reviver.revivesPerformed += 1;
    reviver.dirty = true;
    this.emit(t, 'combat_event', {
      kind: 'revive',
      sourceId: reviver.id,
      targetId: target.id,
      amount: 0,
      isCrit: false,
      isDot: false,
      isBoss: false,
      isFriendlyFire: false,
      pos: target.pos,
    });
    this.remove('revive-core-1');
  }

  damageEvent(t, alive, opts) {
    const src = alive[Math.floor(this.rand() * alive.length)];
    const spell = src.spells[Math.floor(this.rand() * src.spells.length)];
    const isBoss = Boolean(opts.boss) && this.rand() < 0.7;
    const isDot = this.rand() < 0.2;
    const isCrit = this.rand() < 0.15;
    const amount = Math.round(spell.base * (0.5 + this.rand()) * (isCrit ? 2 : 1) * (isDot ? 0.25 : 1));
    this.emit(t, 'combat_event', {
      kind: 'damage',
      sourceId: src.id,
      targetType: isBoss ? 'boss' : 'enemy',
      spell: spell.spell,
      element: spell.element,
      amount,
      isCrit,
      isDot,
      isBoss,
      isFriendlyFire: false,
      pos: { x: r1(src.pos.x + this.rand() * 6 - 3), y: r1(src.pos.y + this.rand() * 6 - 3) },
    });
  }

  friendlyFireEvent(t, alive, opts) {
    if (alive.length < 2) return;
    const src = alive[Math.floor(this.rand() * alive.length)];
    const others = alive.filter((p) => p !== src);
    const target = others[Math.floor(this.rand() * others.length)];
    const spell = src.spells[Math.floor(this.rand() * src.spells.length)];
    this.emit(t, 'combat_event', {
      kind: 'friendly_fire',
      sourceId: src.id,
      targetId: target.id,
      spell: spell.spell,
      element: spell.element,
      amount: Math.round(spell.base * 0.4),
      isCrit: false,
      isDot: false,
      isBoss: false,
      isFriendlyFire: true,
      pos: target.pos,
    });
    if (opts.ffZones) {
      const id = `ff-zone-${++this.ffSeq}`;
      this.upsert({ id, kind: 'friendly_fire_zone', pos: target.pos, radius: 2.5 });
      this.at(t + 2000, () => this.remove(id));
    }
  }

  spawnLoot(t) {
    const roll = this.rand();
    const kind = roll < 0.6 ? 'scroll' : roll < 0.8 ? 'potion' : 'magnet';
    const id = `${kind}-${++this.entitySeq}`;
    this.upsert({ id, kind, pos: this.randPos(22) });
    this.at(t + 8000, () => this.remove(id));
  }

  /** Ein Sampler-Tick. Gibt true zurück, wenn der Lauf (Boss besiegt) enden soll. */
  tick(t, opts) {
    this.tickCount += 1;
    while (this.scheduled.length > 0 && this.scheduled[0].at <= t) this.scheduled.shift().fn();

    const secs = t / 1000;
    const withSpells = this.tickCount % 10 === 0;
    const patches = [];
    for (const p of this.players) {
      const patch = { id: p.id };
      p.spells.forEach((s, i) => {
        if (p.status === 'Alive') {
          s.dps = r1(s.base * (0.75 + 0.25 * Math.sin(secs / 2 + i + p.phase)));
          s.totalDamage += (s.dps * TICK_MS) / 1000;
        } else {
          s.dps = 0;
        }
      });
      if (p.status === 'Alive') {
        const a = secs * 0.35 + p.phase;
        p.pos = { x: r1(Math.cos(a) * p.radius), y: r1(Math.sin(a) * p.radius) };
        patch.pos = p.pos;
      }
      if (p.dirty) {
        patch.status = p.status;
        patch.revivesPerformed = p.revivesPerformed;
        p.dirty = false;
      }
      if (withSpells) patch.spells = p.spells.map(spellState);
      if (Object.keys(patch).length > 1) patches.push(patch);
    }

    const alive = this.players.filter((p) => p.status === 'Alive');
    let stop = false;
    if (alive.length > 0) {
      const dmgCount = Math.floor(((opts.rate ?? 0) * TICK_MS) / 1000 + this.rand());
      for (let i = 0; i < dmgCount; i += 1) this.damageEvent(t, alive, opts);
      const ffCount = Math.floor(((opts.ff ?? 0) * TICK_MS) / 1000 + this.rand());
      for (let i = 0; i < ffCount; i += 1) this.friendlyFireEvent(t, alive, opts);
    }

    if (opts.loot && this.tickCount % 30 === 0) this.spawnLoot(t);

    if (opts.waveMs && this.tickCount % (opts.waveMs / TICK_MS) === 0) {
      this.wave += 1;
      this.progressDirty = true;
      this.lifecycle(t, { event: 'wave_start', wave: this.wave });
    }

    if (this.boss && !this.boss.defeated && alive.length > 0) {
      const dps = alive.reduce((sum, p) => sum + p.spells.reduce((a, s) => a + s.dps, 0), 0);
      this.boss.hp = Math.max(0, this.boss.hp - dps * 0.7 * (TICK_MS / 1000));
      if (this.boss.hp === 0) {
        this.boss.defeated = true;
        this.lifecycle(t, { event: 'boss_defeated', wave: this.wave });
        this.emit(t, 'combat_event', {
          kind: 'kill',
          sourceId: alive[0].id,
          targetType: 'boss',
          amount: 0,
          isCrit: false,
          isDot: false,
          isBoss: true,
          isFriendlyFire: false,
        });
        this.remove('boss-1');
        stop = Boolean(opts.stopOnBossDefeat);
      } else if (this.tickCount % 5 === 0) {
        this.upsert({
          id: 'boss-1',
          kind: 'boss',
          pos: { x: 0, y: -12 },
          radius: 3,
          hpFraction: r3(this.boss.hp / BOSS_HP),
        });
      }
    }

    const data = {};
    if (patches.length > 0) data.players = patches;
    if (this.pendingUp.size > 0) data.entitiesUpserted = [...this.pendingUp.values()];
    if (this.pendingDel.length > 0) data.entitiesRemoved = [...this.pendingDel];
    if (withSpells) {
      this.xp += 35;
      data.experience = this.xp;
    }
    if (this.progressDirty) {
      data.wave = this.wave;
      data.partyLevel = this.partyLevel;
    }
    this.pendingUp.clear();
    this.pendingDel.length = 0;
    this.progressDirty = false;
    this.emit(t, 'tick_delta', data);
    return stop;
  }

  runFor(from, to, opts = {}) {
    for (let t = from; t < to; t += TICK_MS) {
      if (this.tick(t, opts)) return t + TICK_MS;
    }
    return to;
  }

  start() {
    this.hello(0);
    this.lifecycle(100, { event: 'run_start', map: MAP, wizard: WIZARD });
  }
}

const SCENARIOS = {
  combat() {
    const s = new Session(1, 11);
    s.start();
    s.upsert({ id: 'objective-1', kind: 'objective', pos: { x: 18, y: -14 }, radius: 2 });
    s.upsert({ id: 'artifact-1', kind: 'artifact', pos: { x: -16, y: 12 } });
    s.snapshot(200);
    s.runFor(300, 30000, { rate: 6, loot: true, waveMs: 10000 });
    return s.finish();
  },

  draft_normal() {
    return draftScenario('Improvement', 17);
  },

  draft_infusion() {
    return draftScenario('Infusion', 19);
  },

  coop_friendly_fire() {
    const s = new Session(3, 23);
    s.start();
    s.snapshot(200);
    s.at(8000, () => s.kill(8000, 2, 0));
    s.at(14000, () => s.revive(14000, 0, 2));
    s.runFor(300, 24000, { rate: 8, ff: 1.5, ffZones: true, loot: true });
    return s.finish();
  },

  boss_and_debrief() {
    const s = new Session(2, 37);
    s.wave = 5;
    s.start();
    s.snapshot(200);
    s.runFor(300, 10000, { rate: 6, loot: true });
    s.spawnBoss(10000);
    const end = s.runFor(10000, 120000, { rate: 9, boss: true, stopOnBossDefeat: true });
    s.lifecycle(end + 1000, {
      event: 'run_end',
      wave: s.wave,
      endReason: 'BossDefeated',
      runState: 'IsSuccessful',
      map: MAP,
      wizard: WIZARD,
    });
    s.snapshot(end + 1100, false);
    return s.finish();
  },
};

function draftScenario(kind, seed) {
  const s = new Session(1, seed);
  s.start();
  s.snapshot(200);
  s.setLevel(2);
  s.draft(8000, kind);
  s.runFor(300, 20000, { rate: 5, loot: true });
  return s.finish();
}

export const SCENARIO_NAMES = Object.keys(SCENARIOS);

export function buildScenario(name) {
  const build = SCENARIOS[name];
  if (!build) throw new Error(`Unbekanntes Szenario "${name}". Verfügbar: ${SCENARIO_NAMES.join(', ')}`);
  return build();
}