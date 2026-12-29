import { describe, expect, it } from 'vitest';
import { createDirectorBrain } from '../src/brains/director.js';
import { createCounterBrain } from '../src/brains/counter.js';
import { createFight } from '../src/engine/fight.js';
import { createRng } from '../src/engine/rng.js';
import { resolveTurn } from '../src/engine/rules.js';
import level1 from '../src/levels/level-01.js';
import level2 from '../src/levels/level-02.js';
import level3 from '../src/levels/level-03.js';
import level4 from '../src/levels/level-04.js';
import level5 from '../src/levels/level-05.js';
import { bots, playFight, winRate } from './bots.js';

const eager = { next: () => 0, pick: (l) => l[0] }; // fakes whenever it can
const honest = { next: () => 0.99, pick: (l) => l[0] }; // never fakes
const make = (rng = honest) => createDirectorBrain(level5.brainParams, rng);
const play = (brain, ...moves) => {
  for (const m of moves) {
    brain.predict();
    brain.learn(m);
  }
  return brain.predict();
};
const L3 = ['left', 'left', 'left']; // 77% sure of LEFT

describe('The Director brain', () => {
  it('its habit is always the Counter, move for move', () => {
    const rng = createRng(7);
    const a = make();
    const c = createCounterBrain({ decay: 0.75, prior: 0.25 }, honest);
    for (let i = 0; i < 60; i++) {
      expect(a.predict()).toMatchObject(c.predict());
      const move = rng.pick(['left', 'left', 'left', 'up', 'down']);
      a.learn(move);
      c.learn(move);
    }
  });

  it('has no pin, no fakes and no used lies until you lie', () => {
    const p = play(make(eager), ...L3, ...L3);
    expect(p).toMatchObject({ pin: null, watch: false, fake: false, seen: [] });
  });

  it('one lie does both: it sets the pin, and it is used up', () => {
    const p = play(make(), ...L3, 'up', 'left');
    expect(p.pin).toBeCloseTo(0.774, 3);
    expect(p.seen).toEqual(['up']);
  });

  it('watches from the pin on, and only then can it fake', () => {
    const brain = make(eager);
    let p = play(brain, ...L3, 'up', 'left');
    for (let i = 0; i < 12; i++) {
      expect(p.watch).toBe(p.confidence >= p.pin - 0.01);
      expect(p.fake).toBe(p.watch);
      if (p.watch) return;
      p = play(brain, 'left');
    }
    throw new Error('it never reached the pin');
  });

  it('fakes at most twice on one side, then twice on the next', () => {
    const brain = make(eager);
    const count = (dir, n) => {
      let fakes = 0;
      for (let i = 0; i < n; i++) {
        if (brain.predict().fake) fakes += 1;
        brain.learn(dir);
      }
      return fakes;
    };
    play(brain, ...L3, 'up');
    expect(count('left', 20)).toBe(2);
    expect(count('up', 20)).toBe(2);
    expect(count('left', 20)).toBe(0);
  });

  it('running from a fake moves the pin, but is not a used lie', () => {
    const brain = make(eager);
    let p = play(brain, ...L3, 'up');
    while (!p.fake) p = play(brain, 'left');
    const { pin, confidence } = p;
    p = play(brain, 'down');
    expect(p.pin).toBeCloseTo(pin + 0.5 * (confidence - pin), 10);
    p = play(brain, 'left', 'left', 'left');
    expect(p.seen).toEqual(['up']);
  });

  it('reset forgets everything', () => {
    const brain = make(eager);
    play(brain, ...L3, 'up', ...L3, ...L3);
    brain.reset();
    expect(brain.memory()).toEqual({ left: 0, right: 0, up: 0, down: 0 });
    expect(play(brain, ...L3)).toMatchObject({ pin: null, watch: false, fake: false, seen: [] });
  });

  it('rejects unknown moves', () => {
    expect(() => make().learn('sideways')).toThrow();
  });
});

describe('the rules of Act V', () => {
  const at = (move, over = {}) => resolveTurn({ guess: 'left', confidence: 0.8, move, seen: ['up'], ...over }, level5.rules);
  it('from the pin on, a real claw costs 11', () => {
    expect(at('left', { watch: true })).toEqual({ outcome: 'read', playerDamage: 11, bossDamage: 0 });
  });
  it('before the pin it is the usual small hit', () => {
    expect(at('left')).toEqual(resolveTurn({ guess: 'left', confidence: 0.8, move: 'left' }, level1.rules));
  });
  it('a fake flips it: the claw is the betrayal, everywhere else costs 18, eye or no eye', () => {
    expect(at('left', { watch: true, fake: true })).toMatchObject({ outcome: 'betrayal', playerDamage: 0 });
    for (const move of ['up', 'down', 'right']) expect(at(move, { watch: true, fake: true })).toEqual({ outcome: 'tricked', playerDamage: 18, bossDamage: 0 });
  });
  it('a real claw: a new lie works, a used one costs 11', () => {
    expect(at('down', { watch: true })).toMatchObject({ outcome: 'betrayal', playerDamage: 0 });
    expect(at('up', { watch: true })).toEqual({ outcome: 'seen', playerDamage: 11, bossDamage: 0 });
  });
  it('no other act has the harder claw', () => {
    for (const level of [level1, level2, level3, level4]) {
      expect(level.rules.bite).toBeUndefined();
      const read = (watch) => resolveTurn({ guess: 'left', confidence: 0.8, move: 'left', watch }, level.rules);
      expect(read(true)).toEqual(read(false));
    }
  });
  it('starts at 180 boss HP and 100 of yours, on the same clock as Act I', () => {
    expect(createFight(level5, { seed: 1 }).state).toMatchObject({ bossHp: 180, playerHp: 100 });
    expect(level5.timing).toEqual(level1.timing);
  });
});

describe('what the fight writes down', () => {
  it('no lie ever works twice, and the counts add up', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const s = playFight(level5, [bots.ignoresTheEyes, bots.random, bots.everything][seed % 3], seed);
      const n = (o) => s.history.filter((h) => h.outcome === o).length;
      const worked = s.history.filter((h) => h.outcome === 'betrayal' && !h.fake).map((h) => `${h.guess}>${h.move}`);
      expect(new Set(worked).size).toBe(worked.length);
      expect(s.stats.believed).toBe(worked.length);
      expect(s.stats.believed + s.stats.caught).toBe(n('betrayal'));
      expect(s.stats.tricked).toBe(n('tricked'));
      expect(s.stats.seen).toBe(n('seen'));
      expect(s.history.every((h) => !h.fake || h.watch)).toBe(true);
    }
  });
});

describe('2,000 fights per bot against The Director', () => {
  it('no careless plan ever wins', () => {
    for (const bot of ['random', 'alwaysLeft', 'alternating']) expect(winRate(level5, bots[bot]), bot).toBe(0);
  });
  it('the plans that beat Acts I to III win under 1%', () => {
    for (const bot of ['followThenBreak', 'runAtOnce', 'readsEyes', 'missesSome']) expect(winRate(level5, bots[bot]), bot).toBeLessThan(0.01);
  });
  it("the plan that beats Act IV, blind to the fakes, wins under 25% (it needs luck)", () => {
    expect(winRate(level5, bots.newHabits)).toBeLessThan(0.25);
    expect(winRate(level5, bots.ignoresTheEyes)).toBeLessThan(0.08);
  });
  it('running from every sure claw, or keeping one habit, wins under 1%', () => {
    expect(winRate(level5, bots.everythingButEyes)).toBeLessThan(0.01);
    expect(winRate(level5, bots.oneHabit)).toBeLessThan(0.01);
  });
  it('waiting for both fakes without looking up stays a gamble (under 70%)', () => {
    expect(winRate(level5, bots.waitsForTwo)).toBeLessThan(0.7);
  });
  it('perfect play wins 60 to 85%: very hard, never hopeless', () => {
    for (const bot of ['everything', 'everything3']) {
      const rate = winRate(level5, bots[bot]);
      expect(rate, bot).toBeGreaterThan(0.6);
      expect(rate, bot).toBeLessThan(0.85);
    }
  });
});
