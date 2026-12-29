// THE COUNTER: it only counts your recent moves.
//
//   p[i] = (w[i] + prior) / (sum of w + prior * 4)      (prior 0.25 -> "+ 1")
//   guess = direction with the highest p (random if tied), confidence = that p
//   after each move: every weight *= decay, then your move's weight += 1
//
// Every brain file exports a factory: (params, rng) -> { predict, learn, reset, memory }.

import { DIRECTIONS } from '../engine/directions.js';

const TIE_EPSILON = 1e-12;

export function createCounterBrain({ decay = 0.8, prior = 0.25 } = {}, rng) {
  const weights = new Map();

  function reset() {
    for (const dir of DIRECTIONS) weights.set(dir, 0);
  }

  function predict() {
    let sum = 0;
    for (const w of weights.values()) sum += w;
    const denom = sum + prior * DIRECTIONS.length;

    const probs = {};
    let best = -Infinity;
    for (const dir of DIRECTIONS) {
      probs[dir] = (weights.get(dir) + prior) / denom;
      if (probs[dir] > best) best = probs[dir];
    }
    const tied = DIRECTIONS.filter((dir) => best - probs[dir] < TIE_EPSILON);
    const guess = tied.length === 1 ? tied[0] : rng.pick(tied);

    return { guess, confidence: best, probs };
  }

  function learn(move) {
    if (!weights.has(move)) throw new Error(`Unknown move: ${move}`);
    for (const dir of DIRECTIONS) weights.set(dir, weights.get(dir) * decay);
    weights.set(move, weights.get(move) + 1);
  }

  // Raw weights, e.g. { left: 2.44, right: 0, ... }. Steady max is 1 / (1 - decay) = 5.
  function memory() {
    return Object.fromEntries(weights);
  }

  reset();
  return { predict, learn, reset, memory };
}
