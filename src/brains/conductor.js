// THE CONDUCTOR: it doesn't count your steps, it hears your song. It learns what you do AFTER
// each move.
//
//   One row of weights per spot you can come from. Your last spot is closed, so three are open:
//   p[i] = (row[i] + prior) / (sum of row + prior * open spots)
//   guess = the open spot with the highest p (random if tied), confidence = that p
//   after each move: only the row of your LAST spot fades (*= decay), then your move's weight += 1
//
// With prior 0.72, hearing a step once makes it 54% sure (just under the 55% line), twice 64%.
// Your first move has no "after": all four spots are open and it learns nothing from it.
//
// Same factory shape as every brain: (params, rng) -> { predict, learn, reset, memory }.
// predict() also returns `closed`: the spot you can't go to this turn (null on the first).

import { DIRECTIONS } from '../engine/directions.js';

const TIE_EPSILON = 1e-12;

export function createConductorBrain({ decay = 0.85, prior = 0.72 } = {}, rng) {
  let rows; // rows.left.up: how strongly it expects UP after LEFT
  let last;

  const blank = () => Object.fromEntries(DIRECTIONS.map((d) => [d, 0]));

  function reset() {
    rows = Object.fromEntries(DIRECTIONS.map((d) => [d, blank()]));
    last = null;
  }

  function predict() {
    const open = DIRECTIONS.filter((d) => d !== last);
    const row = last ? rows[last] : blank();
    const sum = open.reduce((s, d) => s + row[d], 0);
    const probs = blank();
    for (const d of open) probs[d] = (row[d] + prior) / (sum + prior * open.length);
    const best = Math.max(...open.map((d) => probs[d]));
    const tied = open.filter((d) => best - probs[d] < TIE_EPSILON);
    const guess = tied.length === 1 ? tied[0] : rng.pick(tied);
    return { guess, confidence: best, probs, closed: last };
  }

  function learn(move) {
    if (!DIRECTIONS.includes(move)) throw new Error(`Unknown move: ${move}`);
    if (move === last) throw new Error(`${move} is closed`);
    if (last) {
      const row = rows[last];
      for (const d of DIRECTIONS) row[d] *= decay;
      row[move] += 1;
    }
    last = move;
  }

  // What it expects after your last move, as weights (the tallies on its forehead). So it changes
  // every turn. Steady max is 1 / (1 - decay) = 6.7, drawn as a full five.
  const memory = () => (last ? { ...rows[last] } : blank());

  reset();
  return { predict, learn, reset, memory };
}
