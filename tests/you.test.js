import { describe, expect, it } from 'vitest';
import level from '../src/levels/level-10.js';
import level1 from '../src/levels/level-01.js';
import { createYouBrain } from '../src/brains/you.js';
import { createFight } from '../src/engine/fight.js';
import { strikeTurn } from '../src/engine/rules.js';
import { createRng } from '../src/engine/rng.js';
import { DIRECTIONS, mirror } from '../src/engine/directions.js';
import { bots, playFight } from './bots.js';

const brain = (over = {}, seed = 1) => createYouBrain({ ...level.brainParams, ...over }, createRng(seed));
// repeat `habit` until it's at least `sure`, then lie to `spot`
function lie(b, habit, spot, sure = 0.65) {
  for (let i = 0; i < 20; i++) {
    const t = b.predict();
    if (t.guess === habit && t.confidence >= sure) {
      b.learn(spot);
      return t;
    }
    b.learn(habit);
  }
  throw new Error('never sure');
}
// its scene: every turn until the claw goes back, as [guess, where it went, lying]
function scene(b) {
  const out = [];
  let t = b.predict();
  while (t.role === 'claw') {
    out.push(t);
    b.learn('up'); // (where you strike teaches it nothing)
    t = b.predict();
  }
  return out;
}

describe('You: its claw (Act I again)', () => {
  it('guesses exactly like the Counter until the first lie', () => {
    const a = brain();
    const c = level1.brain(level1.brainParams, createRng(1));
    for (const m of ['left', 'left', 'up', 'left', 'left']) {
      const [p, q] = [a.predict(), c.predict()];
      expect(p.guess).toBe(q.guess);
      expect(p.confidence).toBeCloseTo(q.confidence, 12);
      expect(p.role).toBe('run');
      if (p.confidence >= 0.55 && m !== p.guess) break;
      a.learn(m);
      c.learn(m);
    }
  });

  it('a lie before it is sure does not count', () => {
    const b = brain();
    expect(b.predict().confidence).toBe(0.25);
    b.learn('up');
    expect(b.predict()).toMatchObject({ role: 'run', told: 0 });
  });

  it('a spot you already lied to this round is seen: it costs 11 and does not count', () => {
    const b = brain();
    lie(b, 'left', 'up');
    scene(b);
    lie(b, 'left', 'down');
    const t = lie(b, 'left', 'down');
    expect(t.seen).toEqual(['down']);
    expect(b.predict()).toMatchObject({ role: 'run', round: 2, told: 1 });
    expect(level.rules.seen).toBe(11);
  });

  it('there is always a new way out', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const f = createFight(level, { seed });
      const bot = bots.roams.make();
      const rng = createRng(seed);
      while (!f.state.over) {
        const t = f.startTurn();
        if (t.role === 'run') expect(t.seen.length).toBeLessThan(3);
        f.resolve(bot({ ...t, rng }));
      }
    }
  });
});

describe('You: your claw', () => {
  it('rounds of one lie, two lies, then three (and three from there on)', () => {
    const b = brain({ mirrorFrom: 99 });
    const spots = ['up', 'right', 'down'];
    [1, 2, 3, 3].forEach((n, i) => {
      for (let k = 0; k < n; k++) {
        expect(b.predict()).toMatchObject({ role: 'run', round: i + 1, of: n, told: k });
        lie(b, 'left', spots[k]);
      }
      const back = scene(b).filter((t) => t.lying);
      expect(back.map((t) => t.goes)).toEqual(spots.slice(0, n)); // the same lies, in the same order
      expect(back.map((t) => t.told)).toEqual([...Array(n).keys()]);
    });
  });

  it('it repeats the habit, and only lies from the point where you told that lie', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const b = brain({}, seed);
      const told = lie(b, 'left', 'up', 0.7);
      for (const t of scene(b)) {
        expect(t.guess).toBe('left');
        expect(t.pin).toBe(told.confidence);
        expect(t.goes).toBe(t.lying ? 'up' : 'left');
        if (t.lying) expect(t.confidence).toBeGreaterThanOrEqual(told.confidence - 0.011);
        expect(t.watch).toBe(t.confidence >= told.confidence - 0.01);
      }
    }
  });

  it('past the mark it lies about half the time', () => {
    let watch = 0;
    let lying = 0;
    for (let seed = 1; seed <= 800; seed++) {
      const b = brain({}, seed);
      lie(b, 'left', 'up');
      for (const t of scene(b)) {
        watch += t.watch;
        lying += t.lying;
      }
    }
    expect(lying / watch).toBeGreaterThan(0.45);
    expect(lying / watch).toBeLessThan(0.55);
  });

  it('a lie told from another habit comes back with that habit', () => {
    const b = brain();
    lie(b, 'left', 'up');
    scene(b);
    lie(b, 'left', 'up');
    lie(b, 'down', 'right');
    expect(scene(b).filter((t) => t.lying).map((t) => [t.guess, t.goes])).toEqual([['left', 'up'], ['down', 'right']]);
  });

  it('round 3 is your reflection: left and right change places, and change back after it', () => {
    const b = brain();
    lie(b, 'left', 'up');
    expect(scene(b).every((t) => !t.mirrored)).toBe(true);
    lie(b, 'left', 'up');
    lie(b, 'left', 'right');
    expect(scene(b).every((t) => !t.mirrored)).toBe(true);
    lie(b, 'left', 'up');
    lie(b, 'left', 'right');
    lie(b, 'left', 'down');
    const m = scene(b);
    expect(m.every((t) => t.mirrored && t.guess === 'right')).toBe(true);
    expect(m.filter((t) => t.lying).map((t) => t.goes)).toEqual(['up', 'left', 'down']);
    const after = b.predict();
    expect(after).toMatchObject({ role: 'run', round: 4, mirrored: false, seen: [] });
    expect(after.guess).toBe('left');
    for (const d of DIRECTIONS) expect(mirror(mirror(d))).toBe(d);
  });

  it('shows where you lied, but never in which order, and never where it goes', () => {
    const b = brain({ mirrorFrom: 99 });
    lie(b, 'left', 'up');
    scene(b);
    lie(b, 'left', 'down');
    lie(b, 'left', 'right');
    const turns = scene(b);
    for (const t of turns) expect(t.spots).toEqual(['right', 'down']); // always the order of DIRECTIONS
  });

  it('too slow: it learns nothing, and still has to tell that lie', () => {
    const f = createFight(level, { seed: 4 });
    const bot = bots.knowsItself.make();
    const rng = createRng(4);
    let t = f.startTurn();
    while (t.role === 'run') {
      f.resolve(bot({ ...t, rng }));
      t = f.startTurn();
    }
    const before = f.memory();
    const r = f.resolve(null);
    expect(r).toMatchObject({ outcome: 'timeout', playerDamage: 11, bossDamage: 0 });
    expect(f.memory()).toEqual(before);
    expect(f.startTurn()).toMatchObject({ role: 'claw', told: 0, guess: t.guess });
  });
});

describe('You: what a strike costs', () => {
  const base = { confidence: 0.7, goes: 'left', lying: false };
  const R = level.rules;
  it.each([
    ['on its habit', base, 'left', { outcome: 'strike', bossDamage: 4, playerDamage: 0 }],
    ['somewhere else, too soon', base, 'up', { outcome: 'early', bossDamage: 0, playerDamage: 11 }],
    ['on its lie', { ...base, goes: 'up', lying: true }, 'up', { outcome: 'caught', bossDamage: 65 * 0.7 ** 3, playerDamage: 0 }],
    ['on the habit while it lies', { ...base, goes: 'up', lying: true }, 'left', { outcome: 'fooled', bossDamage: 0, playerDamage: 65 * 0.7 ** 3 }],
    ['not at all', base, null, { outcome: 'timeout', bossDamage: 0, playerDamage: 11 }],
  ])('%s', (_, turn, move, want) => {
    const r = strikeTurn({ ...turn, move }, R);
    expect(r.outcome).toBe(want.outcome);
    expect(r.bossDamage).toBeCloseTo(want.bossDamage, 9);
    expect(r.playerDamage).toBeCloseTo(want.playerDamage, 9);
  });

  it('counts strikes apart from lies', () => {
    const s = playFight(level, bots.knowsItself, 3).stats;
    expect(s.lies).toBe(s.believed);
    expect(s.catches).toBeGreaterThan(2);
    expect(s.strikes).toBeGreaterThan(8);
    expect(s.fooled).toBe(0);
    expect(s.reads + s.lies + s.strikes + s.catches).toBeGreaterThan(30);
  });

  it('every other act still has its own claw', () => {
    expect(createFight(level1, { seed: 1 }).startTurn()).toMatchObject({ role: null, goes: null, lying: false });
  });
});
