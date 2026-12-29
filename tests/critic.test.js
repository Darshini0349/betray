import { describe, expect, it } from 'vitest';
import { createCriticBrain } from '../src/brains/critic.js';
import { createCounterBrain } from '../src/brains/counter.js';
import { DIRECTIONS } from '../src/engine/directions.js';
import { createFight } from '../src/engine/fight.js';
import { createRng } from '../src/engine/rng.js';
import { resolveTurn } from '../src/engine/rules.js';
import level1 from '../src/levels/level-01.js';
import level2 from '../src/levels/level-02.js';
import level3 from '../src/levels/level-03.js';
import level4 from '../src/levels/level-04.js';
import { bots, playFight, winRate } from './bots.js';

const first = { next: () => 0, pick: (l) => l[0] };
const make = (rng = first) => createCriticBrain(level4.brainParams, rng);
const play = (brain, ...moves) => {
  for (const m of moves) {
    brain.predict();
    brain.learn(m);
  }
  return brain.predict();
};
const L3 = ['left', 'left', 'left']; // 77% sure of LEFT

describe('The Critic brain', () => {
  it('counts like the Counter with a shorter memory: 0.625, 0.727, 0.774, 0.799', () => {
    const brain = make();
    const seen = [];
    for (let i = 0; i < 4; i++) seen.push(+play(brain, 'left').confidence.toFixed(3));
    expect(seen).toEqual([0.625, 0.727, 0.774, 0.799]);
  });

  it('its habit is always the Counter, move for move', () => {
    const rng = createRng(7);
    const a = make();
    const c = createCounterBrain({ decay: 0.75, prior: 0.25 }, first);
    for (let i = 0; i < 60; i++) {
      const p = a.predict();
      expect(p).toMatchObject(c.predict());
      const move = rng.pick(['left', 'left', 'left', 'up', 'down']);
      a.learn(move);
      c.learn(move);
    }
  });

  it('has seen nothing until you lie', () => {
    expect(play(make(), ...L3).seen).toEqual([]);
  });

  it('remembers a lie for as long as the claw comes from the same side', () => {
    const brain = make();
    expect(play(brain, ...L3, 'up', 'left').seen).toEqual(['up']);
    expect(play(brain, 'left', 'left', 'down', 'left').seen.sort()).toEqual(['down', 'up']);
  });

  it('LEFT -> UP is not UP -> LEFT: a new habit starts clean', () => {
    const brain = make();
    play(brain, ...L3, 'up', 'left');
    const p = play(brain, 'up', 'up', 'up', 'up');
    expect(p.guess).toBe('up');
    expect(p.seen).toEqual([]);
  });

  it('comes back to an old habit and still remembers its lies', () => {
    const brain = make();
    play(brain, ...L3, 'up', 'up', 'up', 'up', 'up');
    const p = play(brain, 'left', 'left', 'left', 'left', 'left');
    expect(p.guess).toBe('left');
    expect(p.seen).toEqual(['up']);
  });

  it('an unsure miss is not a lie', () => {
    const brain = make();
    const p = brain.predict(); // 25% sure
    brain.learn(DIRECTIONS.find((d) => d !== p.guess));
    for (const d of DIRECTIONS) play(brain, d, d, d);
    expect(play(make(), ...L3, 'up').confidence).toBeLessThan(0.55);
    const b2 = make();
    play(b2, ...L3, 'up', 'down'); // the DOWN was told at under 55%
    expect(play(b2, 'left', 'left', 'left').seen).toEqual(['up']);
  });

  it('reset forgets the habit and the lies', () => {
    const brain = make();
    play(brain, ...L3, 'up', 'left');
    brain.reset();
    expect(brain.memory()).toEqual({ left: 0, right: 0, up: 0, down: 0 });
    expect(play(brain, ...L3).seen).toEqual([]);
  });

  it('rejects unknown moves', () => {
    expect(() => make().learn('sideways')).toThrow();
  });
});

describe('the rule for a lie it has seen', () => {
  const at = (move, confidence = 0.8) => resolveTurn({ guess: 'left', confidence, move, seen: ['up'] }, level4.rules);
  it('costs me 11 and does nothing to the boss', () => {
    expect(at('up')).toEqual({ outcome: 'seen', playerDamage: 11, bossDamage: 0 });
    expect(at('up', 0.55).outcome).toBe('seen');
  });
  it('a new lie is a normal betrayal, 65 * c^3', () => {
    expect(at('down')).toMatchObject({ outcome: 'betrayal', playerDamage: 0 });
    expect(at('down').bossDamage).toBeCloseTo(65 * 0.8 ** 3, 10);
  });
  it('under 55% an eye changes nothing', () => {
    expect(at('up', 0.5)).toEqual(at('down', 0.5));
    expect(at('up', 0.5).outcome).toBe('unfooled');
  });
  it('the claw and the clock score exactly as in Act I', () => {
    for (const move of ['left', null])
      for (const confidence of [0.3, 0.55, 0.81]) expect(at(move, confidence)).toEqual(resolveTurn({ guess: 'left', confidence, move }, level1.rules));
  });
  it('Acts I to III never remember a lie', () => {
    for (const level of [level1, level2, level3])
      for (let seed = 1; seed <= 50; seed++) {
        const s = playFight(level, bots.runAtOnce, seed);
        expect(s.history.some((h) => h.outcome === 'seen')).toBe(false);
        expect(s.stats.seen).toBe(0);
      }
  });
});

describe('what the fight writes down', () => {
  it('counts seen lies as lies it did not believe, and never as the best lie', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const s = playFight(level4, bots.runAt70, seed);
      const n = (o) => s.history.filter((h) => h.outcome === o).length;
      expect(s.stats.seen).toBe(n('seen'));
      expect(s.stats.believed).toBe(n('betrayal'));
      expect(s.stats.lies).toBe(n('seen') + n('betrayal') + n('unfooled'));
      expect(s.history[s.stats.bestLie.turn - 1].outcome).not.toBe('seen');
    }
  });

  it('no lie ever works twice in one fight', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const s = playFight(level4, seed % 2 ? bots.ignoresTheEyes : bots.random, seed);
      const worked = s.history.filter((h) => h.outcome === 'betrayal').map((h) => `${h.guess}>${h.move}`);
      expect(new Set(worked).size).toBe(worked.length);
    }
  });

  it('starts at 116 boss HP and 100 of yours', () => {
    expect(createFight(level4, { seed: 1 }).state).toMatchObject({ bossHp: 116, playerHp: 100 });
  });
});

describe('one habit is never enough', () => {
  it('no mix of waiting times wins with the three lies of one habit', () => {
    let most = 0;
    for (let a = 2; a <= 24; a++)
      for (let b = 2; b <= 24; b++)
        for (let c = 2; c <= 24; c++) {
          const brain = createCounterBrain(level4.brainParams, first);
          let me = level4.hp.player;
          let dealt = 0;
          for (const [lie, wait] of [['right', a], ['up', b], ['down', c]])
            for (let i = 0; i <= wait && me > 0; i++) {
              const { guess, confidence } = brain.predict();
              const move = i === wait ? lie : 'left';
              const r = resolveTurn({ guess, confidence, move }, level4.rules);
              me -= r.playerDamage;
              dealt += r.bossDamage;
              brain.learn(move);
            }
          most = Math.max(most, dealt);
        }
    expect(most).toBeGreaterThan(115);
    expect(most).toBeLessThan(level4.hp.boss);
  });
});

describe('2,000 fights per bot against The Critic', () => {
  it('random wins under 8%; always-left and alternating never win', () => {
    expect(winRate(level4, bots.random)).toBeLessThan(0.08);
    expect(winRate(level4, bots.alwaysLeft)).toBe(0);
    expect(winRate(level4, bots.alternating)).toBe(0);
  });
  it('the tricks that beat Acts I, II and III win under 5%', () => {
    expect(winRate(level4, bots.followThenBreak)).toBeLessThan(0.05);
    expect(winRate(level4, bots.runAtOnce)).toBeLessThan(0.05);
    expect(winRate(level4, bots.runAt70)).toBeLessThan(0.05);
  });
  it('avoiding the eyes with one habit never wins; ignoring them wins under 25%', () => {
    expect(winRate(level4, bots.oneHabit)).toBe(0);
    expect(winRate(level4, bots.ignoresTheEyes)).toBeLessThan(0.25);
  });
  it('two new lies, then a new habit, wins over 90%', () => {
    expect(winRate(level4, bots.newHabits)).toBeGreaterThan(0.9);
  });
});
