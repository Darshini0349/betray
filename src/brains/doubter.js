// THE DOUBTER: the Counter, plus a memory of your lies.
//
//   habit: exactly the Counter's maths (decay, prior) -> habit h with confidence c
//   lies:  l[d], one number per direction. After a move, if c was >= `from` and you did NOT
//          play h (a lie): every l *= lieDecay, then l[your move] += 1
//   doubt: once it has seen a lie, it doubts with chance q = (c - from) / (to - from), kept 0..1.
//          Doubting, it guesses your most likely lie g among the other 3 directions:
//          confidence = (l[g] + prior) / (sum of l over those 3 + 3 * prior)
//   bluff: if it doubted and you played h after all, every l *= bluffCut (it trusts them less)
//
// Before your first lie it is the Counter, turn for turn.
// Same factory shape as every brain: (params, rng) -> { predict, learn, reset, memory }, plus lies().

import { DIRECTIONS } from '../engine/directions.js';

const TIE_EPSILON = 1e-12;
const zeros = () => Object.fromEntries(DIRECTIONS.map((d) => [d, 0]));

export function createDoubterBrain({ decay = 0.8, prior = 0.25, from = 0.55, to = 0.85, lieDecay = 0.9, bluffCut = 0.5 } = {}, rng) {
  let weights;
  let lies;
  let doubted = false; // did the last predict() doubt? (cleared by learn)

  function reset() {
    weights = zeros();
    lies = zeros();
    doubted = false;
  }

  function best(probs) {
    let top = -Infinity;
    for (const d in probs) if (probs[d] > top) top = probs[d];
    const tied = Object.keys(probs).filter((d) => top - probs[d] < TIE_EPSILON);
    return { guess: tied.length === 1 ? tied[0] : rng.pick(tied), confidence: top };
  }

  // The Counter's view. Ties only happen below 50%, so above `from` the habit is never random.
  function habit() {
    let sum = 0;
    for (const d of DIRECTIONS) sum += weights[d];
    const probs = {};
    for (const d of DIRECTIONS) probs[d] = (weights[d] + prior) / (sum + prior * DIRECTIONS.length);
    return { ...best(probs), probs };
  }

  function strongest(probs) {
    return DIRECTIONS.reduce((a, b) => (probs[b] > probs[a] ? b : a));
  }

  function predict() {
    const h = habit();
    const rest = DIRECTIONS.filter((d) => d !== h.guess);
    let lieSum = 0;
    for (const d of rest) lieSum += lies[d];
    const q = Math.max(0, Math.min(1, (h.confidence - from) / (to - from)));
    doubted = lieSum > 0 && q > 0 && rng.next() < q;
    if (!doubted) return { guess: h.guess, confidence: h.confidence, probs: h.probs, doubting: false, habit: h.guess };

    const probs = {};
    for (const d of rest) probs[d] = (lies[d] + prior) / (lieSum + prior * rest.length);
    return { ...best(probs), probs, doubting: true, habit: h.guess };
  }

  function learn(move) {
    if (!(move in weights)) throw new Error(`Unknown move: ${move}`);
    // What did it believe before this move? (The weights haven't changed since predict.)
    let sum = 0;
    for (const d of DIRECTIONS) sum += weights[d];
    const probs = {};
    for (const d of DIRECTIONS) probs[d] = (weights[d] + prior) / (sum + prior * DIRECTIONS.length);
    const h = strongest(probs);
    if (probs[h] >= from) {
      if (move !== h) {
        for (const d of DIRECTIONS) lies[d] *= lieDecay;
        lies[move] += 1;
      } else if (doubted) {
        for (const d of DIRECTIONS) lies[d] *= bluffCut;
      }
    }
    doubted = false;
    for (const d of DIRECTIONS) weights[d] *= decay;
    weights[move] += 1;
  }

  reset();
  return {
    predict,
    learn,
    reset,
    // The habit weights (the tally marks), like the Counter's memory().
    memory: () => ({ ...weights }),
    // Where you lied (the X marks).
    lies: () => ({ ...lies }),
  };
}
