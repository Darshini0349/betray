import { describe, expect, it } from 'vitest';
import { createCounterBrain } from '../src/brains/counter.js';
import { createRng } from '../src/engine/rng.js';
import { DIRECTIONS } from '../src/engine/directions.js';

const make = (seed = 1) => createCounterBrain({ decay: 0.8, prior: 0.25 }, createRng(seed));

describe('The Counter brain', () => {
  it('starts with no idea: 25% everywhere', () => {
    const { confidence, probs } = make().predict();
    expect(confidence).toBeCloseTo(0.25, 10);
    for (const d of DIRECTIONS) expect(probs[d]).toBeCloseTo(0.25, 10);
  });

  it('four lefts from the start give 0.625, 0.732, 0.782, 0.810', () => {
    const brain = make();
    const seen = [];
    for (let i = 0; i < 4; i++) {
      brain.learn('left');
      const p = brain.predict();
      expect(p.guess).toBe('left');
      seen.push(p.confidence);
    }
    expect(seen[0]).toBeCloseTo(0.625, 3);
    expect(seen[1]).toBeCloseTo(0.732, 3);
    expect(seen[2]).toBeCloseTo(0.782, 3);
    expect(seen[3]).toBeCloseTo(0.81, 3);
  });

  it('probabilities always add up to 1', () => {
    const brain = make();
    for (const m of ['up', 'up', 'left', 'down', 'right', 'up']) {
      brain.learn(m);
      const sum = Object.values(brain.predict().probs).reduce((a, b) => a + b, 0);
      expect(sum).toBeCloseTo(1, 10);
    }
  });

  it('breaks ties randomly but repeatably with the same seed', () => {
    const firstGuesses = (seedOffset) =>
      Array.from({ length: 40 }, (_, i) => make(i + seedOffset).predict().guess);
    expect(new Set(firstGuesses(0)).size).toBe(4); // all four directions get picked
    expect(firstGuesses(100)).toEqual(firstGuesses(100)); // same seeds, same guesses
  });

  it('weights decay by 0.8 then add 1 for the move', () => {
    const brain = make();
    brain.learn('up');
    brain.learn('down');
    expect(brain.memory()).toEqual({ left: 0, right: 0, up: 0.8, down: 1 });
  });

  it('reset forgets everything', () => {
    const brain = make();
    brain.learn('left');
    brain.reset();
    expect(brain.predict().confidence).toBeCloseTo(0.25, 10);
  });

  it('rejects unknown moves', () => {
    expect(() => make().learn('sideways')).toThrow();
  });
});
