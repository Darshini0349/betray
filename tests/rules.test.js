import { describe, expect, it } from 'vitest';
import { resolveTurn, timeLimitFor } from '../src/engine/rules.js';
import level1 from '../src/levels/level-01.js';

const rules = level1.rules;

describe('turn rules', () => {
  it('boss guessed right: I lose 1 + 10 * (1 - c)', () => {
    const r = resolveTurn({ guess: 'left', confidence: 0.81, move: 'left' }, rules);
    expect(r.outcome).toBe('read');
    expect(r.playerDamage).toBeCloseTo(1 + 10 * 0.19, 10);
    expect(r.bossDamage).toBe(0);
  });

  it('boss wrong and c >= 0.55: BETRAYAL for 65 * c^3', () => {
    const r = resolveTurn({ guess: 'left', confidence: 0.81, move: 'up' }, rules);
    expect(r.outcome).toBe('betrayal');
    expect(r.bossDamage).toBeCloseTo(65 * 0.81 ** 3, 10);
    expect(r.playerDamage).toBe(0);
  });

  it('exactly 0.55 still counts as a betrayal', () => {
    expect(resolveTurn({ guess: 'left', confidence: 0.55, move: 'up' }, rules).outcome).toBe('betrayal');
  });

  it('boss wrong and c < 0.55: I lose 6', () => {
    const r = resolveTurn({ guess: 'left', confidence: 0.54, move: 'right' }, rules);
    expect(r.outcome).toBe('unfooled');
    expect(r.playerDamage).toBe(6);
    expect(r.bossDamage).toBe(0);
  });

  it('too slow: I lose 11', () => {
    const r = resolveTurn({ guess: 'left', confidence: 0.9, move: null }, rules);
    expect(r.outcome).toBe('timeout');
    expect(r.playerDamage).toBe(11);
  });

  it('dodge time shrinks from 2.0s to 1.2s and stops there', () => {
    expect(timeLimitFor(level1.timing, 1)).toBeCloseTo(2.0, 10);
    expect(timeLimitFor(level1.timing, 2)).toBeCloseTo(1.95, 10);
    expect(timeLimitFor(level1.timing, 17)).toBeCloseTo(1.2, 10);
    expect(timeLimitFor(level1.timing, 60)).toBeCloseTo(1.2, 10);
  });
});
