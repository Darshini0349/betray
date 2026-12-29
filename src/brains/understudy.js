// THE UNDERSTUDY: it knows everyone's part. It wears one old mask at a time and guesses by that
// mask's rule. When a lie lands, the mask falls and it puts on the next one.
//
//   rounds:  the Counter, then the Doubter, the Actor and the Prompter in a new order every round,
//            then the Conductor and the Critic. Then the Counter again. (Shuffled, so a fight can't
//            be learnt by heart. The last two never move: with the Critic early, some orders
//            can't be won.)
//   memory:  ONE, for all of them. It learns from every move, whichever mask is on:
//     habit  the Counter's maths (decay, prior)                    all masks but the Conductor
//     lies   where you lied, one number per direction              the Doubter
//     pin    how sure it usually is when you run; armed or not     the Actor
//     told   every lie, as habit -> where you went                 the Critic
//     song   what you do after each move (songDecay, songPrior)    the Conductor
//     time   early or late (timeDecay, timePrior)                  the Prompter
//   A lie here: the habit was sure (>= `from`) and you did something else, wherever the claw was.
//   Only the Prompter's clock has two halves, so on every other mask a move counts as early.
//
// The masks use the numbers of their own acts (see their files). Only the Critic's habit fades a
// little slower than in Act IV (0.8, not 0.75), because there's one habit for all of them.
//
// Same factory shape as every brain: (params, rng) -> { predict, learn, reset, memory }, plus lies().
// predict() also returns `part` (the mask it wears) and `next` (the one after it), and what that
// mask shows: doubting + habit, fake + pin + watch, seen, closed, or when.

import { DIRECTIONS } from '../engine/directions.js';

const TIMES = ['early', 'late'];
const SHUFFLED = ['doubter', 'actor', 'prompter'];
export const PARTS = Object.freeze(['counter', ...SHUFFLED, 'conductor', 'critic']);
const TIE_EPSILON = 1e-12;
const zeros = (keys = DIRECTIONS) => Object.fromEntries(keys.map((k) => [k, 0]));

export function createUnderstudyBrain(
  {
    decay = 0.8,
    prior = 0.25,
    from = 0.55,
    to = 0.85, // the Doubter: from here on it always expects a lie
    lieDecay = 0.9,
    bluffCut = 0.5,
    pull = 0.5,
    margin = 0.01,
    chance = 0.75, // the Actor: how often it fakes past the pin
    songDecay = 0.85,
    songPrior = 0.72,
    timeDecay = 0.9,
    timePrior = 0.75,
  } = {},
  rng,
) {
  let m; // the one memory
  let order; // the masks, as far as they've been shuffled
  let k; // how many have fallen
  let last; // your last move
  let worn; // the mask of the last guess (it stays on until the next guess)
  let shown; // that guess (cleared by learn)

  function reset() {
    m = { habit: zeros(), lies: zeros(), told: new Set(), pin: null, armed: false, song: Object.fromEntries(DIRECTIONS.map((d) => [d, zeros()])), time: zeros(TIMES) };
    order = [];
    k = 0;
    last = null;
    worn = PARTS[0];
    shown = null;
  }

  function partAt(i) {
    while (order.length <= i) {
      const mixed = SHUFFLED.map((p) => [rng.next(), p]).sort((a, b) => a[0] - b[0]);
      order.push('counter', ...mixed.map((x) => x[1]), 'conductor', 'critic');
    }
    return order[i];
  }

  // The likeliest of `keys` (random if tied), and every key's chance.
  function likeliest(weights, keys, pr) {
    const total = keys.reduce((s, key) => s + weights[key], 0) + pr * keys.length;
    const probs = Object.fromEntries(keys.map((key) => [key, (weights[key] + pr) / total]));
    const confidence = Math.max(...Object.values(probs));
    const tied = keys.filter((key) => confidence - probs[key] < TIE_EPSILON);
    return { guess: tied.length === 1 ? tied[0] : rng.pick(tied), confidence, probs };
  }

  // What each mask makes of the same memory. h: your habit, as the Counter sees it.
  const masks = {
    counter: (h) => h,
    doubter(h) {
      const rest = DIRECTIONS.filter((d) => d !== h.guess);
      const q = Math.max(0, Math.min(1, (h.confidence - from) / (to - from)));
      if (rest.every((d) => m.lies[d] === 0) || q === 0 || rng.next() >= q) return h;
      return { ...likeliest(m.lies, rest, prior), doubting: true };
    },
    actor(h) {
      const watch = m.pin !== null && h.confidence >= Math.max(from, m.pin - margin);
      return { ...h, pin: m.pin, watch, fake: watch && m.armed && rng.next() < chance };
    },
    prompter(h) {
      const t = likeliest(m.time, TIMES, timePrior);
      return { ...h, when: t.guess, confidence: h.confidence * t.confidence };
    },
    conductor() {
      const open = DIRECTIONS.filter((d) => d !== last);
      return { ...likeliest(last ? m.song[last] : zeros(), open, songPrior), closed: last };
    },
    critic: (h) => ({ ...h, seen: DIRECTIONS.filter((d) => m.told.has(`${h.guess}>${d}`)) }),
  };

  function predict() {
    worn = partAt(k);
    const habit = likeliest(m.habit, DIRECTIONS, prior);
    shown = { habit: habit.guess, ...masks[worn](habit), part: worn, next: partAt(k + 1), sure: habit.confidence };
    const { sure: _, ...turn } = shown;
    return turn;
  }

  // at: 'early' or 'late' on the Prompter's turns, otherwise null
  function learn(move, at) {
    if (!DIRECTIONS.includes(move)) throw new Error(`Unknown move: ${move}`);
    if (!shown) predict();
    const s = shown;
    if (move === s.closed) throw new Error(`${move} is closed`);
    shown = null;

    if (s.sure >= from) {
      if (move !== s.habit) {
        for (const d of DIRECTIONS) m.lies[d] *= lieDecay;
        m.lies[move] += 1;
        m.told.add(`${s.habit}>${move}`);
        m.pin = m.pin === null ? s.sure : m.pin + pull * (s.sure - m.pin);
        m.armed = true;
      } else {
        if (s.doubting) for (const d of DIRECTIONS) m.lies[d] *= bluffCut;
        if (s.fake) m.armed = false;
      }
    }
    if (last && move !== last) {
      for (const d of DIRECTIONS) m.song[last][d] *= songDecay;
      m.song[last][move] += 1;
    }
    for (const d of DIRECTIONS) m.habit[d] *= decay;
    m.habit[move] += 1;
    for (const t of TIMES) m.time[t] *= timeDecay;
    m.time[at ?? 'early'] += 1;
    last = move;

    // Did it fall for it? (The same test as BETRAYED in rules.js.) Then its mask falls.
    const hit = move === s.guess && (!s.when || at === s.when);
    if (s.fake ? hit : s.confidence >= from && !hit && !s.seen?.includes(move)) k += 1;
  }

  // The tallies on the mask it wears: your habit, plus early and late on the Prompter. On the
  // Conductor, what it expects after your last move.
  function memory() {
    if (worn === 'conductor') return { ...(last ? m.song[last] : zeros()) };
    return worn === 'prompter' ? { ...m.habit, ...m.time } : { ...m.habit };
  }

  reset();
  return { predict, learn, reset, memory, lies: () => ({ ...m.lies }) };
}
