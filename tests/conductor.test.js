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
