import { describe, expect, it } from 'vitest';
import { createActorBrain } from '../src/brains/actor.js';
import { createCounterBrain } from '../src/brains/counter.js';
import { createFight } from '../src/engine/fight.js';
import { createRng } from '../src/engine/rng.js';
import { resolveTurn } from '../src/engine/rules.js';
import level1 from '../src/levels/level-01.js';
import level2 from '../src/levels/level-02.js';
import level3 from '../src/levels/level-03.js';
import { bots, playFight, winRate } from './bots.js';

// next() always 0: it fakes whenever it can. Always 0.99: it never does.
const eager = { next: () => 0, pick: (l) => l[0] };
const shy = { next: () => 0.99, pick: (l) => l[0] };
const make = (rng = eager, params = level3.brainParams) => createActorBrain(params, rng);
const play = (brain, ...moves) => {
  for (const m of moves) {
    brain.predict();
    brain.learn(m);
  }
  return brain.predict();
};
const L4 = ['left', 'left', 'left', 'left']; // 81% sure of LEFT

describe('The Actor brain', () => {
  it('before your first run it is the Counter: 0.625, 0.732, 0.782, 0.810, no pin, no fakes', () => {
    const brain = make();
    const seen = [];
    for (let i = 0; i < 4; i++) {
      const p = play(brain, 'left');
      expect(p).toMatchObject({ guess: 'left', fake: false, pin: null, watch: false });
      seen.push(+p.confidence.toFixed(3));
    }
    expect(seen).toEqual([0.625, 0.732, 0.782, 0.81]);
  });

  it('its habit is always the Counter, move for move', () => {
    const rng = createRng(7);
    const a = make(shy);
    const c = createCounterBrain(level1.brainParams, shy);
    for (let i = 0; i < 60; i++) {
      const p = a.predict();
      expect(p.confidence).toBeCloseTo(c.predict().confidence, 12);
      const move = rng.pick(['left', 'left', 'left', 'up', 'down']);
      a.learn(move);
      c.learn(move);
    }
  });

  it('pins the point where you first ran', () => {
    expect(play(make(), ...L4, 'up').pin).toBeCloseTo(0.81, 3);
  });

  it('an unsure miss is not a run: no pin', () => {
    expect(play(make(), 'left', 'up', 'down').pin).toBeCloseTo(0.625, 10); // only the first one (62.5%) counts
    const brain = make();
    const first = brain.predict(); // 25% sure
    brain.learn(first.guess === 'left' ? 'up' : 'left');
    expect(brain.predict().pin).toBeNull();
  });

  it('the pin moves halfway to each new run', () => {
    const brain = make(shy); // no fakes in the way
    play(brain, ...L4, 'up'); // ran at 0.810
    let p = brain.predict();
    while (p.confidence < 0.7) p = play(brain, 'left');
    const c = p.confidence;
    brain.learn('up');
    expect(brain.predict().pin).toBeCloseTo((0.8101 + c) / 2, 3);
  });

  it('never fakes below the pin, and can from the pin on', () => {
    const brain = make(eager);
    play(brain, ...L4, 'up');
    for (let i = 0; i < 12; i++) {
      const p = brain.predict();
      expect(p.watch).toBe(p.confidence >= p.pin - 0.01);
      expect(p.fake).toBe(p.watch); // eager: it fakes whenever it can
      if (p.fake) return;
      brain.learn('left');
    }
    throw new Error('it never reached the pin');
  });

  // Teach it LEFT, run at 81%, then repeat LEFT until it fakes.
  const toFake = (brain) => {
    play(brain, ...L4, 'up');
    for (let i = 0; i < 20; i++) {
      const p = brain.predict();
      if (p.fake) return p;
      brain.learn('left');
    }
    throw new Error('no fake');
  };

  it('caught faking, it stops until you run again', () => {
    const brain = make(eager);
    toFake(brain);
    brain.learn('left'); // walked into the claw
    for (let i = 0; i < 15; i++) {
      const p = brain.predict();
      expect(p.fake).toBe(false);
      brain.learn('left');
    }
    brain.predict();
    brain.learn('up'); // ran: armed again
    let faked = false;
    for (let i = 0; i < 15 && !faked; i++) {
      faked = brain.predict().fake;
      brain.learn('left');
    }
    expect(faked).toBe(true);
  });

  it('a trick that works keeps it faking', () => {
    const brain = make(eager);
    toFake(brain);
    brain.learn('up'); // ran from the fake
    let faked = false;
    for (let i = 0; i < 15 && !faked; i++) {
      faked = brain.predict().fake;
      brain.learn('left');
    }
    expect(faked).toBe(true);
  });

  it('at the pin it fakes about 3 times in 4', () => {
    let fakes = 0;
    for (let seed = 1; seed <= 1000; seed++) {
      const brain = make(createRng(seed));
      play(brain, ...L4, 'up');
      let p = brain.predict();
      while (!p.watch) {
        brain.learn('left');
        p = brain.predict();
      }
      if (p.fake) fakes++;
    }
    expect(fakes / 1000).toBeGreaterThan(0.7);
    expect(fakes / 1000).toBeLessThan(0.8);
  });

  it('reset forgets the habit, the pin and the nerve', () => {
    const brain = make(eager);
    toFake(brain);
    brain.reset();
    expect(brain.memory()).toEqual({ left: 0, right: 0, up: 0, down: 0 });
    expect(play(brain, ...L4)).toMatchObject({ pin: null, fake: false });
  });

  it('rejects unknown moves', () => {
    expect(() => make().learn('sideways')).toThrow();
  });
});

describe('the rule for a fake claw', () => {
  const at = (move) => resolveTurn({ guess: 'left', confidence: 0.8, move, fake: true }, level3.rules);
  it('into the claw is a betrayal, 65 * c^3', () => {
    expect(at('left')).toMatchObject({ outcome: 'betrayal', playerDamage: 0 });
    expect(at('left').bossDamage).toBeCloseTo(65 * 0.8 ** 3, 10);
  });
  it('anywhere else is a trick: I lose 11', () => {
    for (const m of ['right', 'up', 'down']) expect(at(m)).toEqual({ outcome: 'tricked', playerDamage: 11, bossDamage: 0 });
  });
  it('too slow is still too slow', () => {
    expect(at(null)).toMatchObject({ outcome: 'timeout', playerDamage: 11 });
  });
  it('a real claw scores exactly as in Act I', () => {
    for (const move of ['left', 'up', null])
      for (const confidence of [0.3, 0.55, 0.81])
        expect(resolveTurn({ guess: 'left', confidence, move }, level3.rules)).toEqual(resolveTurn({ guess: 'left', confidence, move }, level1.rules));
  });
  it('Acts I and II never fake', () => {
    for (const level of [level1, level2])
      for (let seed = 1; seed <= 50; seed++) {
        const s = playFight(level, bots.runAtOnce, seed);
        expect(s.history.some((h) => h.fake)).toBe(false);
        expect(s.stats).toMatchObject({ caught: 0, tricked: 0 });
      }
  });
});

describe('what the fight writes down', () => {
  it('a caught fake is a betrayal but not a lie; a trick is a lie it never believed', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const s = playFight(level3, bots.missesSome, seed);
      const n = (fn) => s.history.filter(fn).length;
      expect(s.stats.caught).toBe(n((h) => h.fake && h.outcome === 'betrayal'));
      expect(s.stats.tricked).toBe(n((h) => h.outcome === 'tricked'));
      expect(s.stats.believed + s.stats.caught).toBe(n((h) => h.outcome === 'betrayal'));
      expect(s.stats.believed).toBeLessThanOrEqual(s.stats.lies);
      // the best lie is one that worked, never a trick
      const { turn } = s.stats.bestLie;
      expect(s.history[turn - 1].fake).toBe(false);
    }
  });

  it('starts at 130 boss HP and 100 of yours', () => {
    expect(createFight(level3, { seed: 1 }).state).toMatchObject({ bossHp: 130, playerHp: 100 });
  });
});

describe('2,000 fights per bot against The Actor', () => {
  it('random wins under 8%; always-left and alternating never win', () => {
    expect(winRate(level3, bots.random)).toBeLessThan(0.08);
    expect(winRate(level3, bots.alwaysLeft)).toBe(0);
    expect(winRate(level3, bots.alternating)).toBe(0);
  });
  it('running at a fixed point (80%, 70%, or as soon as it is sure) wins under 20%', () => {
    expect(winRate(level3, bots.followThenBreak)).toBeLessThan(0.2);
    expect(winRate(level3, bots.runAt70)).toBeLessThan(0.2);
    expect(winRate(level3, bots.runAtOnce)).toBeLessThan(0.2);
  });
  it('running once then always taking the claw, or taking turns, wins under 5%', () => {
    expect(winRate(level3, bots.runOnceThenClaw)).toBeLessThan(0.05);
    expect(winRate(level3, bots.runClawRunClaw)).toBeLessThan(0.05);
  });
  it('reading its eyes wins over 90%, and still over 85% if you miss 1 fake in 5', () => {
    expect(winRate(level3, bots.readsEyes)).toBeGreaterThan(0.9);
    expect(winRate(level3, bots.missesSome)).toBeGreaterThan(0.85);
  });
});
