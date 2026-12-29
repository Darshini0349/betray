import { describe, expect, it } from 'vitest';
import { createFight } from '../src/engine/fight.js';
import level1 from '../src/levels/level-01.js';
import { bots, playFight, winRate } from './bots.js';

describe('a fight', () => {
  it('starts both sides at 100 HP', () => {
    const f = createFight(level1, { seed: 1 });
    expect(f.state.playerHp).toBe(100);
    expect(f.state.bossHp).toBe(100);
  });

  it('too slow costs 11 and the boss learns nothing', () => {
    const f = createFight(level1, { seed: 1 });
    f.startTurn();
    const r = f.resolve(null);
    expect(r.outcome).toBe('timeout');
    expect(f.state.playerHp).toBe(89);
    expect(f.memory()).toEqual({ left: 0, right: 0, up: 0, down: 0 });
    expect(f.startTurn().confidence).toBeCloseTo(0.25, 10);
  });

  it('counts lies, betrayals and the best lie', () => {
    const f = createFight(level1, { seed: 3 });
    for (let i = 0; i < 4; i++) {
      f.startTurn();
      f.resolve('left');
    }
    const t = f.startTurn(); // LEFT 81%
    expect(t.guess).toBe('left');
    const r = f.resolve('up');
    expect(r.outcome).toBe('betrayal');
    const s = f.state.stats;
    expect(s.believed).toBe(1);
    expect(s.bestLie.confidence).toBeCloseTo(0.81, 3);
    expect(s.bestLie.guess).toBe('left');
    expect(s.lies).toBeGreaterThanOrEqual(1);
  });

  it('ends when someone hits 0 HP and never goes below 0', () => {
    const state = playFight(level1, bots.alwaysLeft, 5);
    expect(state.over).toBe(true);
    expect(state.winner).toBe('boss');
    expect(state.playerHp).toBe(0);
  });

  it('refuses to play after the fight is over', () => {
    const f = createFight(level1, { seed: 2 });
    while (!f.state.over) {
      f.startTurn();
      f.resolve('left');
    }
    expect(() => f.startTurn()).toThrow();
  });

  it('Level 1 turns never doubt (only the Doubter does)', () => {
    const f = createFight(level1, { seed: 9 });
    for (let i = 0; i < 12; i++) {
      expect(f.startTurn().doubting).toBe(false);
      f.resolve(i % 5 === 4 ? 'up' : 'left');
    }
    expect(f.lies()).toBeNull();
    expect(f.state.stats.bluffs).toBe(0);
  });

  it('is repeatable with the same seed', () => {
    const a = playFight(level1, bots.random, 42);
    const b = playFight(level1, bots.random, 42);
    expect(a).toEqual(b);
  });
});

describe('2,000 fights per bot against The Counter', () => {
  it('random dodging wins under 8%', () => {
    expect(winRate(level1, bots.random)).toBeLessThan(0.08);
  });

  it('always-left never wins', () => {
    expect(winRate(level1, bots.alwaysLeft)).toBe(0);
  });

  it('left-right alternating never wins', () => {
    expect(winRate(level1, bots.alternating)).toBe(0);
  });

  it('follow the guess until c > 0.8, then break it: wins over 90%', () => {
    expect(winRate(level1, bots.followThenBreak)).toBeGreaterThan(0.9);
  });
});
