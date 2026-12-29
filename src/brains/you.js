// YOU: every lie you tell, it tells you back.
//
// The fight goes back and forth between two scenes, and both use ONE habit memory (the Counter's
// maths: decay, prior).
//
//   'run'   it guesses you, as in Act I. A lie lands when it's sure (>= `from`) and you go
//           somewhere new. A spot you already lied to this round doesn't count (`seen`).
//           After `rounds[n]` lies (1, then 2, then 3) the claw is yours.
//   'claw'  it runs, and you strike. It repeats the habit of your first lie until the meter is
//           where you told that lie (`pin`). From there it tells the lie with chance `chance`
//           each turn (`lying`: its face shows it). Then your next lie, in the order you told them.
//           After the last one it has the claw again, and all your lies are new again.
//
//   From round `mirrorFrom` on it's your reflection: when you get the claw, the habit memory and
//   your lies are flipped left <-> right, and flipped back afterwards.
//
// Same factory shape as every brain: (params, rng) -> { predict, learn, reset, memory }.
// predict() also returns: role ('run' | 'claw'), round (1, 2...), of (lies in this round), told (how
// many are done), mirrored. In 'claw': goes (where it will run: the engine's secret, never drawn),
// lying, pin, watch and spots (where you lied this round, in no order: which one is next is for you
// to remember).

import { DIRECTIONS, mirror } from '../engine/directions.js';

const TIE_EPSILON = 1e-12;

export function createYouBrain({ decay = 0.8, prior = 0.25, from = 0.55, margin = 0.01, chance = 0.5, rounds = [1, 2, 3], mirrorFrom = 3 } = {}, rng) {
  let weights;
  let role;
  let round;
  let lies; // this round's: [{ habit, spot, sure }], in the order you told them
  let told; // 'claw': how many it has told back
  let shown; // the last guess (cleared by learn)

  function reset() {
    weights = Object.fromEntries(DIRECTIONS.map((d) => [d, 0]));
    role = 'run';
    round = 1;
    lies = [];
    told = 0;
    shown = null;
  }

  const size = () => rounds[Math.min(round, rounds.length) - 1];
  const mirrored = () => role === 'claw' && round >= mirrorFrom;

  function flip() {
    weights = Object.fromEntries(DIRECTIONS.map((d) => [d, weights[mirror(d)]]));
    lies = lies.map((l) => ({ ...l, habit: mirror(l.habit), spot: mirror(l.spot) }));
  }

  function chances() {
    const total = DIRECTIONS.reduce((s, d) => s + weights[d], 0) + prior * DIRECTIONS.length;
    return Object.fromEntries(DIRECTIONS.map((d) => [d, (weights[d] + prior) / total]));
  }

  function predict() {
    const probs = chances();
    const scene = { probs, role, round, of: size(), mirrored: mirrored() };
    if (role === 'run') {
      const confidence = Math.max(...Object.values(probs));
      const tied = DIRECTIONS.filter((d) => confidence - probs[d] < TIE_EPSILON);
      const guess = tied.length === 1 ? tied[0] : rng.pick(tied);
      const seen = DIRECTIONS.filter((d) => d !== guess && lies.some((l) => l.spot === d));
      shown = { ...scene, guess, confidence, seen, told: lies.length };
    } else {
      const lie = lies[told];
      const confidence = probs[lie.habit];
      const watch = confidence >= Math.max(from, lie.sure - margin);
      const lying = watch && rng.next() < chance;
      shown = { ...scene, guess: lie.habit, confidence, goes: lying ? lie.spot : lie.habit, lying, pin: lie.sure, watch, spots: DIRECTIONS.filter((d) => lies.some((l) => l.spot === d)), told };
    }
    return { ...shown };
  }

  // move: where you went ('run') or struck ('claw'). It learns from whoever ran.
  function learn(move) {
    if (!DIRECTIONS.includes(move)) throw new Error(`Unknown move: ${move}`);
    if (!shown) predict();
    const s = shown;
    shown = null;
    const ran = s.role === 'claw' ? s.goes : move;
    for (const d of DIRECTIONS) weights[d] *= decay;
    weights[ran] += 1;

    if (s.role === 'run') {
      if (move === s.guess || s.confidence < from || s.seen.includes(move)) return;
      lies.push({ habit: s.guess, spot: move, sure: s.confidence });
      if (lies.length < size()) return;
      role = 'claw';
      told = 0;
      if (mirrored()) flip();
    } else if (s.lying) {
      told += 1;
      if (told < lies.length) return;
      if (mirrored()) flip();
      role = 'run';
      lies = [];
      told = 0;
      round += 1;
    }
  }

  reset();
  return { predict, learn, reset, memory: () => ({ ...weights }) };
}
