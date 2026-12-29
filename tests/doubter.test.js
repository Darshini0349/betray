import { describe, expect, it } from 'vitest';
import { createDoubterBrain } from '../src/brains/doubter.js';
import { createRng } from '../src/engine/rng.js';
import level2 from '../src/levels/level-02.js';
import { bots, winRate } from './bots.js';

const make = (seed = 1) => createDoubterBrain(level2.brainParams, createRng(seed));

// Teach it LEFT four times (81% sure), then lie UP.
function oneLie(seed) {
  const brain = make(seed);
  for (let i = 0; i < 4; i++) {
    brain.predict();
    brain.learn('left');
  }
  brain.predict();
  brain.learn('up');
  return brain;
}

describe('The Doubter brain', () => {
  it('before any lie it is the Counter: four lefts give 0.625, 0.732, 0.782, 0.810', () => {
    const brain = make();
    const seen = [];
    for (let i = 0; i < 4; i++) {
      brain.learn('left');
      const p = brain.predict();
      expect(p.guess).toBe('left');
      expect(p.doubting).toBe(false);
      seen.push(p.confidence);
    }
    expect(seen.map((c) => +c.toFixed(3))).toEqual([0.625, 0.732, 0.782, 0.81]);
  });

  it('writes down a lie told while it was sure', () => {
    expect(oneLie(1).lies()).toEqual({ left: 0, right: 0, up: 1, down: 0 });
  });

  it('does not count a lie told while it was unsure', () => {
    const brain = make();
    brain.learn('left');
    brain.learn('up'); // it was 62.5% sure of LEFT: a lie
    brain.learn('down'); // LEFT is now under 55%: not a lie, just a move
    expect(brain.lies()).toEqual({ left: 0, right: 0, up: 1, down: 0 });
  });

  it('never doubts below 55% sure, even after a lie', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const brain = oneLie(seed);
      brain.learn('down'); // LEFT falls to 46%
      const p = brain.predict();
      expect(p.confidence).toBeLessThan(0.55);
      expect(p.doubting).toBe(false);
    }
  });

  it('always doubts at 85% or more once it has seen a lie, and aims at the lie', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const brain = oneLie(seed);
      for (let i = 0; i < 14; i++) brain.learn('left'); // LEFT back up to ~87%, no predict, so no bluffs
      const p = brain.predict();
      expect(p.habit).toBe('left');
      expect(p.doubting).toBe(true);
      expect(p.guess).toBe('up');
      expect(p.confidence).toBeCloseTo(1.25 / 1.75, 10); // (1 + 0.25) / (1 + 0.75)
    }
  });

  it('a bluff (staying when it doubted) halves the lie memory', () => {
    const brain = oneLie(1);
    for (let i = 0; i < 14; i++) brain.learn('left');
    expect(brain.predict().doubting).toBe(true);
    brain.learn('left');
    expect(brain.lies().up).toBeCloseTo(0.5, 10);
  });

  it('doubts more the surer it is', () => {
    // From a fixed "sure of LEFT" state with one lie on record, count doubts over many seeds.
    const rate = (lefts) => {
      let doubts = 0;
      for (let seed = 1; seed <= 400; seed++) {
        const brain = oneLie(seed);
        for (let i = 0; i < lefts; i++) brain.learn('left');
        if (brain.predict().doubting) doubts++;
      }
      return doubts / 400;
    };
    const low = rate(1); // ~67% sure
    const high = rate(3); // ~76% sure
    expect(low).toBeGreaterThan(0.2);
    expect(high).toBeGreaterThan(low + 0.15);
  });

  it('reset forgets the habit and the lies', () => {
    const brain = oneLie(1);
    brain.reset();
    expect(brain.lies()).toEqual({ left: 0, right: 0, up: 0, down: 0 });
    expect(brain.predict().confidence).toBeCloseTo(0.25, 10);
  });

  it('rejects unknown moves', () => {
    expect(() => make().learn('sideways')).toThrow();
  });
});

describe('2,000 fights per bot against The Doubter', () => {
  it('random dodging wins under 8%', () => {
    expect(winRate(level2, bots.random)).toBeLessThan(0.08);
  });

  it('always-left and left-right alternating never win', () => {
    expect(winRate(level2, bots.alwaysLeft)).toBe(0);
    expect(winRate(level2, bots.alternating)).toBe(0);
  });

  it('the Level 1 trick (break once it is over 80% sure) wins under 60%', () => {
    expect(winRate(level2, bots.followThenBreak)).toBeLessThan(0.6);
  });

  it('the double bluff (stay when it expects a lie) wins over 90%', () => {
    expect(winRate(level2, bots.doubleBluff)).toBeGreaterThan(0.9);
  });
});
