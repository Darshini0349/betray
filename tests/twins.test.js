import { describe, expect, it } from 'vitest';
import { createTwinsBrain } from '../src/brains/twins.js';
import { DIRECTIONS } from '../src/engine/directions.js';
import { createFight } from '../src/engine/fight.js';
import { createRng } from '../src/engine/rng.js';
import { levels } from '../src/levels/index.js';
import level1 from '../src/levels/level-01.js';
import level8 from '../src/levels/level-08.js';
import { bots, playFight, winRate } from './bots.js';

const first = { next: () => 0, pick: (l) => l[0] };
const make = (rng = first) => createTwinsBrain(level8.brainParams, rng);
const pct = (c) => Math.round(c * 100);
const teach = (brain, ...moves) => {
  for (const m of moves) brain.learn(m);
  return brain;
};

describe('The Twins brain', () => {
  it('the same move over and over: Tragedy gives 25, 54, 66, 72, 76, 78, 80%', () => {
    const brain = make();
    const seen = [];
    for (let i = 0; i < 7; i++) {
      seen.push(pct(brain.predict().confidence));
      brain.learn('left');
    }
    expect(seen).toEqual([25, 54, 66, 72, 76, 78, 80]);
  });

  it('Comedy always guesses your last move, and is always sure of it (59 to 71%)', () => {
    const rng = createRng(3);
    const brain = make();
    for (let i = 0; i < 500; i++) {
      const move = rng.pick(DIRECTIONS);
      brain.learn(move);
      const { second } = brain.predict();
      expect(second.guess).toBe(move);
      expect(second.confidence).toBeGreaterThan(0.58);
      expect(second.confidence).toBeLessThan(0.715);
    }
  });

  it('one step away and they disagree, with Tragedy still sure', () => {
    const turn = teach(make(), 'left', 'left', 'left', 'left', 'left', 'up').predict();
    expect(turn).toMatchObject({ guess: 'left', second: { guess: 'up' } });
    expect(Math.min(turn.confidence, turn.second.confidence)).toBeGreaterThan(0.55);
  });

  it('memory is the four tallies of Tragedy; reset forgets everything', () => {
    const brain = teach(make(), 'left', 'up');
    expect(brain.memory()).toEqual({ left: 0.88, right: 0, up: 1, down: 0 });
    brain.reset();
    expect(brain.memory()).toEqual({ left: 0, right: 0, up: 0, down: 0 });
    expect(brain.predict().second.confidence).toBeCloseTo(0.25, 10);
    expect(() => brain.learn('sideways')).toThrow();
  });
});

describe('the rules of Act VIII', () => {
  // a fight after these moves, on the next turn
  const after = (...moves) => {
    const fight = createFight(level8, { seed: 1 });
    for (const m of moves) {
      fight.startTurn();
      fight.resolve(m);
    }
    fight.startTurn();
    return fight;
  };
  const hold = Array(5).fill('left');

  it("uses Act I's damage and clock, with 145 boss HP", () => {
    expect(level8.rules).toEqual(level1.rules);
    expect(level8.timing).toEqual(level1.timing);
    expect(createFight(level8, { seed: 1 }).state).toMatchObject({ bossHp: 145, playerHp: 100 });
  });

  it('both on your spot: one hit, from the surer one', () => {
    const fight = after(...hold);
    const { confidence, second } = fight.pending;
    expect(second.guess).toBe('left');
    const r = fight.resolve('left');
    expect(r).toMatchObject({ outcome: 'read', by: 'both' });
    expect(r.playerDamage).toBeCloseTo(1 + 10 * (1 - Math.max(confidence, second.confidence)), 10);
  });

  it('stepping away when both are sure and agree is a split: nobody is hurt, and it is not a lie', () => {
    for (const move of ['right', 'up', 'down']) {
      const fight = after(...hold);
      const { lies } = fight.state.stats;
      expect(fight.resolve(move)).toMatchObject({ outcome: 'split', playerDamage: 0, bossDamage: 0 });
      expect(fight.state.stats).toMatchObject({ splits: 1, lies, believed: 0 });
    }
  });

  it('stepping away too soon is not fooling them', () => {
    expect(after('left').resolve('up')).toMatchObject({ outcome: 'unfooled', playerDamage: 6 });
  });

  it('after a split, a spot neither is on makes them crash: both damages add up', () => {
    for (const move of ['right', 'down']) {
      const fight = after(...hold, 'up');
      const { confidence, second } = fight.pending;
      const r = fight.resolve(move);
      expect(r).toMatchObject({ outcome: 'betrayal', playerDamage: 0 });
      expect(r.bossDamage).toBeCloseTo(65 * confidence ** 3 + 65 * second.confidence ** 3, 10);
      expect(fight.state.stats).toMatchObject({ believed: 1, bestLie: { guess: 'left', second: { guess: 'up' }, move } });
    }
  });

  it('after a split, either claw can still get you', () => {
    expect(after(...hold, 'up').resolve('left')).toMatchObject({ outcome: 'read', by: 'first' });
    const fight = after(...hold, 'up');
    const { lies } = fight.state.stats;
    const { second } = fight.pending;
    const r = fight.resolve('up');
    expect(r).toMatchObject({ outcome: 'read', by: 'second' });
    expect(r.playerDamage).toBeCloseTo(1 + 10 * (1 - second.confidence), 10);
    expect(fight.state.stats.lies).toBe(lies); // walking into a claw isn't a lie
    expect(fight.state.history.at(-1)).toMatchObject({ by: 'second', second: { guess: 'up' } });
  });

  it('once Tragedy is unsure, nothing crashes', () => {
    const fight = after('left', 'left', 'up', 'down');
    expect(fight.pending.confidence).toBeLessThan(0.55);
    const free = DIRECTIONS.find((d) => d !== fight.pending.guess && d !== fight.pending.second.guess);
    expect(fight.resolve(free)).toMatchObject({ outcome: 'unfooled', playerDamage: 6 });
  });

  it('too slow: 11 damage, and neither of them learns anything', () => {
    const fight = after(...hold);
    const { guess, confidence, second } = fight.pending;
    expect(fight.resolve(null)).toMatchObject({ outcome: 'timeout', playerDamage: 11 });
    expect(fight.startTurn()).toMatchObject({ guess, confidence, second });
  });

  it('no other act has a second claw or a split', () => {
    for (const level of levels.filter((l) => !l.comingSoon && l.id !== 8)) {
      const fight = createFight(level, { seed: 5 });
      const rng = createRng(6);
      for (let i = 0; i < 40 && !fight.state.over; i++) {
        const turn = fight.startTurn();
        expect(turn.second).toBeNull();
        expect(fight.resolve(rng.pick(DIRECTIONS.filter((d) => d !== turn.closed)), 'early').outcome).not.toBe('split');
      }
      expect(fight.state.stats.splits).toBe(0);
    }
  });
});

describe('2,000 fights per bot against The Twins', () => {
  it('random moves and never lying never win', () => {
    for (const bot of ['random', 'alwaysLeft']) expect(winRate(level8, bots[bot]), bot).toBeLessThan(0.01);
  });
  it.each(['followThenBreak', 'followThenBreak60', 'neverRepeats', 'awayFromBoth'])('watching only one of them wins under 1%%: %s', (bot) => {
    expect(winRate(level8, bots[bot])).toBeLessThan(0.01);
  });
  it('one crash per split, or splitting too soon, wins under 1%', () => {
    for (const bot of ['oneCrash', 'splitsTooSoon']) expect(winRate(level8, bots[bot]), bot).toBeLessThan(0.01);
  });
  it("the dance wins over 85%, split right at the meter's mark; forgetting Comedy wins far less", () => {
    const dance = winRate(level8, bots.dances);
    expect(dance).toBeGreaterThan(0.85);
    expect(winRate(level8, bots.forgetsComedy)).toBeLessThan(0.25);
    const left = Array.from({ length: 200 }, (_, i) => playFight(level8, bots.dances, i + 1)).filter((s) => s.winner === 'player').map((s) => s.playerHp);
    expect(Math.max(...left)).toBeLessThan(15);
  });
  it('people with slips win some, and more care wins more', () => {
    const [careful, good, rough] = ['dancesCarefully', 'dancesWell', 'dancesBadly'].map((b) => winRate(level8, bots[b]));
    expect(careful).toBeGreaterThan(good);
    expect(good).toBeGreaterThan(rough);
    expect(careful).toBeGreaterThan(0.1);
    expect(careful).toBeLessThan(0.45);
  });
  it('no short rhythm played without looking wins', () => {
    // 6 of the same, then a loop of up to 6 moves (the first new direction is always the next one)
    const loops = [];
    const grow = (p, used) => {
      if (p.length > 1) loops.push(p);
      if (p.length < 6) for (let i = 0; i <= Math.min(3, used); i++) grow([...p, i], Math.max(used, i + 1));
    };
    grow([0], 1);
    const wins = loops.filter((loop) => {
      const fight = createFight(level8, { seed: 1 });
      for (let i = 0; !fight.state.over; i++) {
        fight.startTurn();
        fight.resolve(DIRECTIONS[i < 6 ? 0 : loop[(i - 6) % loop.length]]);
      }
      return fight.state.winner === 'player';
    });
    expect(loops.length).toBeGreaterThan(250);
    expect(wins).toEqual([]);
  });
});
