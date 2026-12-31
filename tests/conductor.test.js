import { describe, expect, it } from 'vitest';
import { createConductorBrain } from '../src/brains/conductor.js';
import { DIRECTIONS } from '../src/engine/directions.js';
import { createFight } from '../src/engine/fight.js';
import { createRng } from '../src/engine/rng.js';
import level1 from '../src/levels/level-01.js';
import level2 from '../src/levels/level-02.js';
import level3 from '../src/levels/level-03.js';
import level4 from '../src/levels/level-04.js';
import level5 from '../src/levels/level-05.js';
import level6 from '../src/levels/level-06.js';
import { bots, playFight, winRate } from './bots.js';

const first = { next: () => 0, pick: (l) => l[0] };
const make = (rng = first) => createConductorBrain(level6.brainParams, rng);
const play = (brain, ...moves) => {
  for (const m of moves) brain.learn(m);
  return brain.predict();
};
const SONG = ['left', 'right', 'up'];

describe('The Conductor brain', () => {
  it('starts at 25%, with every spot open', () => {
    expect(make().predict()).toMatchObject({ confidence: 0.25, closed: null });
  });

  it('closes your last spot: never guessed, no chance, and the other three share the rest', () => {
    const rng = createRng(3);
    const brain = make(rng);
    let last = null;
    for (let i = 0; i < 200; i++) {
      const p = brain.predict();
      expect(p.closed).toBe(last);
      if (last) {
        expect(p.guess).not.toBe(last);
        expect(p.probs[last]).toBe(0);
      }
      expect(DIRECTIONS.reduce((s, d) => s + p.probs[d], 0)).toBeCloseTo(1, 10);
      last = rng.pick(DIRECTIONS.filter((d) => d !== last));
      brain.learn(last);
    }
  });

  it('has to hear a step twice: 33%, then 54% (not sure), then 64% (sure)', () => {
    const brain = make();
    const line = level6.rules.betrayalThreshold;
    expect(play(brain, ...SONG, 'left')).toMatchObject({ guess: 'right', closed: 'left' });
    expect(brain.predict().confidence).toBeCloseTo(0.544, 3);
    expect(Math.round(brain.predict().confidence * 100)).toBeLessThan(line * 100); // the meter never shows 55% UNSURE
    expect(play(brain, 'right', 'up', 'left')).toMatchObject({ guess: 'right' });
    expect(brain.predict().confidence).toBeCloseTo(0.641, 3);
  });

  it('learns what comes next, not a favourite spot', () => {
    const brain = make();
    play(brain, ...SONG, ...SONG, ...SONG); // last: up
    for (const next of ['left', 'right', 'up', 'left', 'right', 'up']) {
      expect(brain.predict().guess).toBe(next);
      brain.learn(next);
    }
  });

  it('a lie changes only the row it was told from; landing in the song keeps it sure', () => {
    const inside = play(make(), ...SONG, ...SONG, 'left', 'up'); // skipped RIGHT
    expect(inside).toMatchObject({ guess: 'left', closed: 'up' });
    expect(inside.confidence).toBeCloseTo(0.641, 3);
    const outside = play(make(), ...SONG, ...SONG, 'left', 'down'); // a spot it never heard
    expect(outside.confidence).toBeCloseTo(1 / 3, 10);
  });

  it('its tallies are what it expects after your last move; the closed row is empty', () => {
    const brain = make();
    expect(brain.memory()).toEqual({ left: 0, right: 0, up: 0, down: 0 });
    play(brain, ...SONG, 'left');
    expect(brain.memory()).toEqual({ left: 0, right: 1, up: 0, down: 0 });
    brain.learn('right');
    expect(brain.memory()).toEqual({ left: 0, right: 0, up: 1, down: 0 });
  });

  it('reset forgets the song and opens every spot', () => {
    const brain = make();
    play(brain, ...SONG, ...SONG);
    brain.reset();
    expect(brain.predict()).toMatchObject({ confidence: 0.25, closed: null });
  });

  it('rejects unknown moves and the closed spot', () => {
    const brain = make();
    expect(() => brain.learn('sideways')).toThrow();
    brain.learn('left');
    expect(() => brain.learn('left')).toThrow();
  });
});

// Longer sequences: `depth` 3 hears your last three moves, not only the last one.
const [L, R, U, D] = ['left', 'right', 'up', 'down'];
const makeDeep = ({ rng = first, ...params } = {}) => createConductorBrain({ ...level6.brainParams, depth: 3, ...params }, rng);
const times = (n, song) => Array.from({ length: n }, () => song).flat();
// Plays on and counts how often it guessed right.
const guessed = (brain, moves) =>
  moves.filter((m) => {
    const right = brain.predict().guess === m;
    brain.learn(m);
    return right;
  }).length;
// A player with no plan: any open spot.
const wander = (seed, n) => {
  const rng = createRng(seed);
  const moves = [];
  while (moves.length < n) moves.push(rng.pick(DIRECTIONS.filter((d) => d !== moves.at(-1))));
  return moves;
};

describe('The Conductor hears longer sequences (depth 3)', () => {
  it('first order: LEFT, then RIGHT', () => {
    expect(play(makeDeep(), L, R, L)).toMatchObject({ guess: R, order: 1 });
  });

  it('second order: after LEFT it depends on the move before. One step alone can not hear that', () => {
    const song = [L, R, L, U]; // right>left -> up, but up>left -> right
    const [deep, plain] = [makeDeep({ depth: 2 }), make()];
    const next = play(deep, ...times(3, song), L);
    expect(next).toMatchObject({ guess: R, order: 2 });
    expect(play(deep, R, L)).toMatchObject({ guess: U, order: 2 });
    play(plain, ...times(3, song), L, R, L);
    const more = times(5, [U, L, R, L]);
    expect(guessed(deep, more)).toBe(20);
    expect(guessed(plain, more)).toBeLessThan(15);
  });

  it('third order: LEFT, RIGHT, UP, then DOWN, though DOWN, RIGHT, UP goes to LEFT', () => {
    const song = [L, R, U, D, R, U];
    const deep = play(makeDeep(), ...times(3, song), L, R, U);
    expect(deep).toMatchObject({ guess: D, order: 3 });
    expect(play(makeDeep(), ...times(3, song))).toMatchObject({ guess: L, order: 3 });
    // Two moves are not enough here: the same two lead to two different spots.
    const [three, two] = [makeDeep(), makeDeep({ depth: 2 })].map((b) => (play(b, ...times(3, song)), guessed(b, times(5, song))));
    expect(three).toBe(30);
    expect(two).toBeLessThan(25);
  });

  it('falls back to a shorter sequence until it has heard the longer one twice', () => {
    const once = play(makeDeep(), L, R, U, L, R); // left>right heard once: only the last move counts
    expect(once).toMatchObject({ guess: U, order: 1 });
    expect(once.confidence).toBeCloseTo(0.544, 3);
    // UP came after RIGHT most of the time, but after DOWN, RIGHT it was always LEFT.
    const moves = [D, R, L, R, U, L, R, U];
    expect(play(makeDeep(), ...moves, D, R)).toMatchObject({ guess: U, order: 1 });
    expect(play(makeDeep(), ...moves, D, R, L, R, U, D, R)).toMatchObject({ guess: L, order: 2 });
    // `need` sets how often
    expect(play(makeDeep({ need: 3 }), ...moves, D, R, L, R, U, D, R).order).toBe(1);
  });

  it('knows nothing about a move it never heard: 33% each, picked by the dice', () => {
    const p = play(makeDeep(), L, R, U);
    expect(p).toMatchObject({ order: 0, closed: U });
    for (const d of [L, R, D]) expect(p.probs[d]).toBeCloseTo(1 / 3, 10);
    expect(makeDeep().predict()).toMatchObject({ order: 0, confidence: 0.25, closed: null });
  });

  it.each([
    [[L, R]],
    [[L, R, U]],
    [[L, R, U, D]],
    [[L, R, L, U]],
    [[D, U, D, R]],
    [[L, R, U, D, R, U]],
    [[U, L, R, D, L, R]],
  ])('a song played over and over, %j: after three rounds it is always right, and sure', (song) => {
    const brain = makeDeep();
    play(brain, ...times(4, song));
    for (const m of times(5, song)) {
      expect(brain.predict().guess).toBe(m);
      expect(brain.predict().confidence).toBeGreaterThanOrEqual(level6.rules.betrayalThreshold);
      brain.learn(m);
    }
  });

  it('a new song replaces the old one', () => {
    const [before, after] = [[L, R, L, U], [L, U, L, D]]; // the same LEFT, but it leads elsewhere
    const brain = makeDeep();
    play(brain, ...times(6, before));
    expect(guessed(brain, times(1, after))).toBeLessThan(4); // it still expects the old one
    play(brain, ...times(5, after));
    expect(guessed(brain, times(4, after))).toBe(16);
  });

  it('confidence: the same steps as before, 54, 64, 70%, and never all the way up', () => {
    const brain = makeDeep();
    const sure = [];
    play(brain, ...SONG, L);
    for (let i = 0; i < 40; i++) {
      sure.push(brain.predict().confidence);
      play(brain, R, U, L);
    }
    expect(sure.slice(0, 3).map((c) => Math.round(c * 100))).toEqual([54, 64, 70]);
    for (let i = 1; i < sure.length; i++) expect(sure[i]).toBeGreaterThanOrEqual(sure[i - 1]); // a longer sequence taking over never drops it
    expect(sure.at(-1)).toBeLessThan(0.84);
    // A longer sequence it heard twice: the same 64%, from its own row and nothing else.
    const next = play(makeDeep(), L, R, L, U, L, R, L, U, L, R, L);
    expect(next).toMatchObject({ guess: U, order: 3 });
    expect(next.confidence).toBeCloseTo((1.85 + 0.72) / (1.85 + 3 * 0.72), 10);
  });

  it.each([1, 2, 3, 4])('depth %i: chances add up to 1, and the closed spot has none and is never guessed', (depth) => {
    for (let seed = 1; seed <= 20; seed++) {
      const brain = makeDeep({ depth, rng: createRng(seed) });
      let last = null;
      for (const m of wander(seed + 100, 80)) {
        const p = brain.predict();
        expect(DIRECTIONS.reduce((s, d) => s + p.probs[d], 0)).toBeCloseTo(1, 10);
        expect(p.confidence).toBe(Math.max(...Object.values(p.probs)));
        expect(p.probs[p.guess]).toBeCloseTo(p.confidence, 10);
        expect(p.order).toBeLessThanOrEqual(depth);
        expect(p.closed).toBe(last);
        if (last) {
          expect(p.guess).not.toBe(last);
          expect(p.probs[last]).toBe(0);
          expect(brain.memory()[last]).toBe(0);
        }
        brain.learn(m);
        last = m;
      }
    }
  });

  it('its tallies belong to the sequence it guesses from', () => {
    const brain = makeDeep({ depth: 2 });
    play(brain, ...times(3, [L, R, L, U]), L);
    expect(brain.predict()).toMatchObject({ guess: R, order: 2 });
    const { [R]: right, ...rest } = brain.memory();
    expect(right).toBeGreaterThan(1.8);
    expect(rest).toEqual({ left: 0, up: 0, down: 0 }); // the last move alone would show UP as well
    brain.memory().right = 99; // a copy: drawing it can't change what it knows
    expect(brain.memory().right).toBe(right);
  });

  it('reset forgets every sequence, short and long', () => {
    const [used, fresh] = [makeDeep(), makeDeep()];
    play(used, ...times(5, [L, R, U, D, R, U]));
    used.reset();
    expect(used.memory()).toEqual({ left: 0, right: 0, up: 0, down: 0 });
    for (const m of wander(7, 40)) {
      expect(used.predict()).toEqual(fresh.predict());
      used.learn(m);
      fresh.learn(m);
    }
  });

  it('refuses unknown moves and the closed spot, and remembers nothing of them', () => {
    const [tried, clean] = [makeDeep(), makeDeep()];
    for (const m of times(4, [L, R, L, U])) {
      for (const bad of ['sideways', '', null, undefined]) expect(() => tried.learn(bad)).toThrow('Unknown move');
      tried.learn(m);
      clean.learn(m);
      expect(() => tried.learn(m)).toThrow('closed');
      expect(tried.predict()).toEqual(clean.predict());
    }
    for (const depth of [0, -1, 1.5, NaN, '3']) expect(() => makeDeep({ depth })).toThrow('depth');
  });

  it('two Conductors do not share a memory', () => {
    const [one, two] = [makeDeep(), makeDeep()];
    play(one, ...times(4, [L, R, L, U]));
    expect(two.predict()).toMatchObject({ order: 0, confidence: 0.25, closed: null });
    play(two, ...times(4, [L, D]), L);
    expect(play(one, L).guess).toBe(R);
    expect(two.predict().guess).toBe(D);
  });

  it('the same seed gives the same guesses; another seed breaks ties another way', () => {
    const guesses = (seed) => {
      const brain = makeDeep({ rng: createRng(seed) });
      return wander(5, 60).map((m) => {
        const { guess } = brain.predict();
        brain.learn(m);
        return guess;
      });
    };
    expect(guesses(11)).toEqual(guesses(11));
    expect(new Set([1, 2, 3, 4, 5].map((s) => guesses(s).join())).size).toBeGreaterThan(1);
  });

  it('hears one step only unless a level asks for more: Act VI is unchanged', () => {
    const brain = make();
    for (const m of times(6, [L, R, U, D, R, U])) {
      expect(brain.predict().order).toBeLessThanOrEqual(1);
      brain.learn(m);
    }
  });

  it('fits the fight as it is: a whole fight at depth 3 runs to the end', () => {
    const deep = { ...level6, brainParams: { ...level6.brainParams, depth: 3 } };
    for (let seed = 1; seed <= 30; seed++) {
      const s = playFight(deep, bots.randomOpen, seed);
      expect(s.over).toBe(true);
      expect(playFight(deep, bots.randomOpen, seed).history).toEqual(s.history);
    }
  });
});

describe('the rules of Act VI', () => {
  it("uses Act I's damage and clock, with 110 boss HP", () => {
    expect(level6.rules).toEqual(level1.rules);
    expect(level6.timing).toEqual(level1.timing);
    expect(createFight(level6, { seed: 1 }).state).toMatchObject({ bossHp: 110, playerHp: 100 });
  });

  it('the fight refuses the closed spot and the turn goes on', () => {
    const fight = createFight(level6, { seed: 1 });
    fight.startTurn();
    fight.resolve('left');
    const turn = fight.startTurn();
    expect(turn.closed).toBe('left');
    expect(() => fight.resolve('left')).toThrow();
    expect(fight.pending).toBe(turn);
    expect(fight.resolve('up').move).toBe('up');
  });

  it('too slow: it learns nothing and the same spot stays closed', () => {
    const fight = createFight(level6, { seed: 1 });
    fight.startTurn();
    fight.resolve('left');
    fight.startTurn();
    expect(fight.resolve(null).outcome).toBe('timeout');
    expect(fight.startTurn().closed).toBe('left');
  });

  it('no other act closes a spot', () => {
    for (const level of [level1, level2, level3, level4, level5]) {
      const fight = createFight(level, { seed: 2 });
      for (let i = 0; i < 6; i++) {
        expect(fight.startTurn().closed).toBeNull();
        fight.resolve('left');
      }
    }
  });
});

describe('2,000 fights per bot against The Conductor', () => {
  it('no careless plan wins, and never lying never wins', () => {
    expect(winRate(level6, bots.randomOpen)).toBeLessThan(0.01);
    for (const bot of ['twoSpots', 'songNoLies']) expect(winRate(level6, bots[bot]), bot).toBe(0);
  });
  it('waiting for a high meter, as in the acts before, wins under 1%', () => {
    for (const bot of ['songWaits70', 'songWaits80', 'twoSpotsWait80']) expect(winRate(level6, bots[bot]), bot).toBeLessThan(0.01);
  });
  it('following the claw without a song wins under 35%', () => {
    expect(winRate(level6, bots.obeysThenRuns)).toBeLessThan(0.35);
  });
  it('a song of three wins 80 to 97%, and beats a song of two', () => {
    const three = winRate(level6, bots.song3);
    expect(three).toBeGreaterThan(0.8);
    expect(three).toBeLessThan(0.97);
    expect(winRate(level6, bots.song2)).toBeLessThan(three - 0.1);
  });
  it('people with slips win some, and more care wins more', () => {
    const [careful, good, rough] = ['singsCarefully', 'singsWell', 'singsBadly'].map((b) => winRate(level6, bots[b]));
    expect(careful).toBeGreaterThan(good);
    expect(good).toBeGreaterThan(rough);
    expect(careful).toBeLessThan(0.3);
  });
  it('the best plan is forwards, then backwards: three lies in a row, more than once', () => {
    const s = playFight(level6, bots.song3, 2);
    const marks = s.history.map((h) => (h.outcome === 'betrayal' ? '*' : '.')).join('');
    expect(s.winner).toBe('player');
    expect(marks).toMatch(/\*{3}.*\*{3}/);
  });
});
