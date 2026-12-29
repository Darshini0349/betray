// THE PROMPTER: it knows your cue. It guesses where you'll go AND when: early or late.
//
//   place: the Counter's maths over the four spots       (decay 0.8, prior 0.25)
//   time:  the same maths over 'early' and 'late'         (timeDecay 0.9, timePrior 0.75)
//   confidence = place * time: how sure it is about both together
//
// The same move over and over gives 13, 44, 57, 64, 69, 72%. A lie about one half only shakes that
// half, so taking turns (place, then time) keeps it sure enough to be fooled again.
//
// Same factory shape as every brain: (params, rng) -> { predict, learn, reset, memory }.
// predict() also returns `when`: the half of the clock it expects ('early' | 'late').

import { DIRECTIONS } from '../engine/directions.js';

export const TIMES = Object.freeze(['early', 'late']);
const TIE_EPSILON = 1e-12;

export function createPrompterBrain({ decay = 0.8, prior = 0.25, timeDecay = 0.9, timePrior = 0.75 } = {}, rng) {
  let place;
  let time;

  const blank = (keys) => Object.fromEntries(keys.map((k) => [k, 0]));

  function reset() {
    place = blank(DIRECTIONS);
    time = blank(TIMES);
  }

  // The likeliest key (random if tied) and every key's chance.
  function guessFrom(weights, keys, pr) {
    const total = keys.reduce((s, k) => s + weights[k], 0) + pr * keys.length;
    const probs = Object.fromEntries(keys.map((k) => [k, (weights[k] + pr) / total]));
    const best = Math.max(...keys.map((k) => probs[k]));
    const tied = keys.filter((k) => best - probs[k] < TIE_EPSILON);
    return { pick: tied.length === 1 ? tied[0] : rng.pick(tied), best, probs };
  }

  function predict() {
    const p = guessFrom(place, DIRECTIONS, prior);
    const t = guessFrom(time, TIMES, timePrior);
    return { guess: p.pick, when: t.pick, confidence: p.best * t.best, probs: p.probs };
  }

  function learn(move, at) {
    if (!DIRECTIONS.includes(move)) throw new Error(`Unknown move: ${move}`);
    if (!TIMES.includes(at)) throw new Error(`Unknown time: ${at}`);
    for (const d of DIRECTIONS) place[d] *= decay;
    place[move] += 1;
    for (const t of TIMES) time[t] *= timeDecay;
    time[at] += 1;
  }

  // Raw weights for the tallies: six rows, the four spots and then early and late.
  const memory = () => ({ ...place, ...time });

  reset();
  return { predict, learn, reset, memory };
}
