import { describe, expect, it } from 'vitest';
import { createPrompterBrain } from '../src/brains/prompter.js';
import { createCounterBrain } from '../src/brains/counter.js';
import { DIRECTIONS } from '../src/engine/directions.js';
import { createFight } from '../src/engine/fight.js';
import { createRng } from '../src/engine/rng.js';
import { levels } from '../src/levels/index.js';
import level1 from '../src/levels/level-01.js';
import level7 from '../src/levels/level-07.js';
import { bots, playFight, winRate } from './bots.js';

const first = { next: () => 0, pick: (l) => l[0] };
const make = (rng = first) => createPrompterBrain(level7.brainParams, rng);
const pct = (brain) => Math.round(brain.predict().confidence * 100);
const teach = (brain, n, move = 'left', at = 'early') => {
  for (let i = 0; i < n; i++) brain.learn(move, at);
  return brain;
};

describe('The Prompter brain', () => {
  it('the same move at the same time: 13, 44, 57, 64, 69, 72%', () => {
    const brain = make();
    const seen = [];
    for (let i = 0; i < 6; i++) {
      seen.push(pct(brain));
      brain.learn('left', 'early');
    }
    expect(seen).toEqual([13, 44, 57, 64, 69, 72]);
    expect(brain.predict()).toMatchObject({ guess: 'left', when: 'early' });
  });

  it("its place half is exactly Act I's Counter", () => {
    const rng = createRng(4);
    const counter = createCounterBrain(level1.brainParams, first);
    const brain = make();
    for (let i = 0; i < 100; i++) {
      const [a, b] = [brain.predict(), counter.predict()];
      expect(a.guess).toBe(b.guess);
      for (const d of DIRECTIONS) expect(a.probs[d]).toBeCloseTo(b.probs[d], 12);
      expect(a.confidence).toBeLessThanOrEqual(b.confidence);
      const move = rng.pick(DIRECTIONS);
      brain.learn(move, rng.pick(['early', 'late']));
      counter.learn(move);
    }
  });

  it('a lie shakes only the half you lied about, and lying about both is worst', () => {
    const place = teach(make(), 5);
    place.learn('up', 'early');
    const time = teach(make(), 5);
    time.learn('left', 'late');
    const both = teach(make(), 5);
    both.learn('up', 'late');
    expect(place.memory()).toMatchObject({ late: 0, up: 1 });
    expect(time.memory()).toMatchObject({ late: 1, up: 0 });
    expect(pct(both)).toBeLessThan(Math.min(pct(place), pct(time)));
    for (const b of [place, time, both]) expect(b.predict()).toMatchObject({ guess: 'left', when: 'early' });
  });

  it('learns a late habit just as well', () => {
    expect(teach(make(), 4, 'down', 'late').predict()).toMatchObject({ guess: 'down', when: 'late' });
  });

  it('reset forgets both halves; its memory has six rows', () => {
    const brain = teach(make(), 3);
    brain.reset();
    expect(brain.memory()).toEqual({ left: 0, right: 0, up: 0, down: 0, early: 0, late: 0 });
    expect(brain.predict().confidence).toBeCloseTo(0.125, 10);
  });

  it('rejects unknown moves and times', () => {
    expect(() => make().learn('sideways', 'early')).toThrow();
    expect(() => make().learn('left', 'soon')).toThrow();
    expect(() => make().learn('left')).toThrow();
  });
});

describe('the rules of Act VII', () => {
  // a fight where it's sure of LEFT, EARLY (57%)
  const sure = () => {
    const fight = createFight(level7, { seed: 1 });
    for (let i = 0; i < 2; i++) {
      fight.startTurn();
      fight.resolve('left', 'early');
    }
    expect(fight.startTurn()).toMatchObject({ guess: 'left', when: 'early' });
    return fight;
  };

  it("uses Act I's damage and clock, with 125 boss HP", () => {
    expect(level7.rules).toEqual(level1.rules);
    expect(level7.timing).toEqual(level1.timing);
    expect(createFight(level7, { seed: 1 }).state).toMatchObject({ bossHp: 125, playerHp: 100 });
  });

  it('only the right spot at the right time is a hit', () => {
    expect(sure().resolve('left', 'early').outcome).toBe('read');
    for (const lie of [['left', 'late'], ['up', 'early'], ['up', 'late']]) {
      const r = sure().resolve(...lie);
      expect(r, lie.join()).toMatchObject({ outcome: 'betrayal', playerDamage: 0 });
      expect(r.bossDamage).toBeCloseTo(65 * r.confidence ** 3, 10);
    }
  });

  it('a lie about the time before it is sure is not fooling it', () => {
    const fight = createFight(level7, { seed: 1 });
    fight.startTurn();
    fight.resolve('left', 'early');
    const turn = fight.startTurn(); // 44%
    expect(fight.resolve(turn.guess, 'late')).toMatchObject({ outcome: 'unfooled', playerDamage: 6 });
  });

  it('a lie about the time counts as a lie, and is remembered with both times', () => {
    const fight = sure();
    const before = fight.state.stats.lies;
    fight.resolve('left', 'late');
    expect(fight.state.stats).toMatchObject({ lies: before + 1, believed: 1 });
    expect(fight.state.stats.bestLie).toMatchObject({ guess: 'left', move: 'left', when: 'early', at: 'late' });
    expect(fight.state.history.at(-1)).toMatchObject({ outcome: 'betrayal', when: 'early', at: 'late' });
  });

  it('needs to know when you moved, and the turn goes on if it does not', () => {
    const fight = sure();
    const turn = fight.pending;
    expect(() => fight.resolve('up')).toThrow();
    expect(fight.pending).toBe(turn);
  });

  it('too slow: 11 damage, and it learns nothing', () => {
    const fight = sure();
    const before = fight.memory();
    expect(fight.resolve(null)).toMatchObject({ outcome: 'timeout', playerDamage: 11 });
    expect(fight.memory()).toEqual(before);
  });

  it('no other act cares when you move', () => {
    // (but Act IX, which wears the Prompter's mask some of the time: see understudy.test.js)
    for (const level of levels.filter((l) => !l.comingSoon && l.id !== 7 && l.id !== 9)) {
      const [a, b] = [createFight(level, { seed: 5 }), createFight(level, { seed: 5 })];
      const rng = createRng(6);
      for (let i = 0; i < 12 && !a.state.over; i++) {
        const turn = a.startTurn();
        b.startTurn();
        expect(turn.when).toBeNull();
        const move = rng.pick(DIRECTIONS.filter((d) => d !== turn.closed));
        expect(b.resolve(move, 'late')).toEqual(a.resolve(move));
      }
    }
  });
});

describe('2,000 fights per bot against The Prompter', () => {
  it('random moves and never lying never win', () => {
    for (const bot of ['randomTimed', 'sameCue']) expect(winRate(level7, bots[bot]), bot).toBeLessThan(0.01);
  });
  // (one test per bot: together they get too close to the 5 second limit on a busy computer)
  it.each(['placeOnly', 'placeOnly65', 'timeOnly', 'timeOnly65', 'bothAtOnce'])('only one kind of lie, or both at once, wins under 1%%: %s', (bot) => {
    expect(winRate(level7, bots[bot])).toBeLessThan(0.01);
  });
  it('waiting for a high meter loses', () => {
    expect(winRate(level7, bots.turnsWait70)).toBeLessThan(0.01);
  });
  it('taking turns wins over 85%, with only a few HP left; mixing at random wins less', () => {
    const turns = winRate(level7, bots.takesTurns);
    expect(turns).toBeGreaterThan(0.85);
    expect(winRate(level7, bots.mixesAtRandom)).toBeLessThan(turns - 0.2);
    const left = Array.from({ length: 200 }, (_, i) => playFight(level7, bots.takesTurns, i + 1)).filter((s) => s.winner === 'player').map((s) => s.playerHp);
    expect(Math.max(...left)).toBeLessThan(10);
  });
  it('people with slips win some, and more care wins more', () => {
    const [careful, good, rough] = ['cueCarefully', 'cueWell', 'cueBadly'].map((b) => winRate(level7, bots[b]));
    expect(careful).toBeGreaterThan(good);
    expect(good).toBeGreaterThan(rough);
    expect(careful).toBeLessThan(0.3);
  });
});
