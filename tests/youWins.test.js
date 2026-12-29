// Act X: who wins, and who doesn't. Whole fights, so it's in its own file: the test files run side by side.
import { describe, expect, it } from 'vitest';
import level from '../src/levels/level-10.js';
import { bots, playFight, winRate } from './bots.js';

describe('You: who wins', () => {
  it('someone who knows their own lies wins, with the claw in their hand', () => {
    let claw = 0;
    let turns = 0;
    for (let s = 1; s <= 400; s++) {
      const f = playFight(level, bots.knowsItself, s);
      expect(f.winner).toBe('player');
      claw += f.history.at(-1).role === 'claw';
      turns += f.turn;
    }
    expect(claw / 400).toBeGreaterThan(0.9);
    expect(turns / 400).toBeLessThan(45);
  });

  it.each(['random', 'alwaysLeft', 'alternating', 'strikesHabit', 'sameLie'])('%s never wins', (name) => {
    expect(winRate(level, bots[name], 600)).toBe(0);
  });

  it.each([
    ['followThenBreak', 0, 0.03],
    ['metersOnly', 0, 0.35],
    ['anyOrder', 0, 0.25],
    ['noGlass', 0.4, 0.8],
    ['knowsCarefully', 0.45, 0.7],
    ['knowsWell', 0.05, 0.22],
    ['knowsBadly', 0, 0.04],
  ])('%s wins between %f and %f', (name, lo, hi) => {
    const w = winRate(level, bots[name], 1200);
    expect(w).toBeGreaterThanOrEqual(lo);
    expect(w).toBeLessThanOrEqual(hi);
  });
});
