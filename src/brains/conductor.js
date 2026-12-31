// THE CONDUCTOR: it doesn't count your steps, it hears your song. It learns what you do AFTER
// each move, and with `depth` above 1 also after your last two, three... moves.
// (A variable-order Markov Chain: the longest sequence it knows well enough decides.)
//
//   One row of weights per sequence you just played: 'left', 'right>left', 'up>right>left'...
//   Your last spot is closed, so three are open:
//   p[i] = (row[i] + prior) / (sum of row + prior * open spots)
//   guess = the open spot with the highest p (random if tied), confidence = that p
//   after each move: only the rows of what you had JUST played fade (*= decay), then your move's
//   weight += 1
//
//   Which row: the longest one it has heard at least `need` times. If there is none, a shorter one;
//   the row of your last move alone counts from the first time, and an unknown move means no idea.
//
// With prior 0.72, hearing a step once makes it 54% sure (just under the 55% line), twice 64%.
// Your first move has no "after": all four spots are open and it learns nothing from it.
//
// depth is 1 unless a level asks for more, because a boss that knows more is sure more often, and
// a sure boss is easier to betray: at depth 3 a song of three always beats Act VI as it is now.
//
// Same factory shape as every brain: (params, rng) -> { predict, learn, reset, memory }.
// predict() also returns `closed`: the spot you can't go to this turn (null on the first), and
// `order`: how many of your last moves its guess comes from (0 = it has no idea).

import { DIRECTIONS } from '../engine/directions.js';

const TIE_EPSILON = 1e-12;

export function createConductorBrain({ decay = 0.85, prior = 0.72, depth = 1, need = 2 } = {}, rng) {
  if (!Number.isInteger(depth) || depth < 1) throw new Error(`depth must be 1 or more, not ${depth}`);

  let rows; // rows.get('left>right'): { heard, weights }, what came after LEFT, RIGHT
  let past; // your last moves, oldest first: never more than `depth`

  const blank = () => Object.fromEntries(DIRECTIONS.map((d) => [d, 0]));
  const lastMove = () => past.at(-1) ?? null;
  const lastMoves = (n) => past.slice(-n).join('>');

  function reset() {
    rows = new Map();
    past = [];
  }

  // What it makes of one row (the formula at the top).
  function read(weights, order) {
    const open = DIRECTIONS.filter((d) => d !== lastMove());
    const sum = open.reduce((s, d) => s + weights[d], 0);
    const probs = blank();
    for (const d of open) probs[d] = (weights[d] + prior) / (sum + prior * open.length);
    const best = Math.max(...open.map((d) => probs[d]));
    return { order, weights, probs, best, tied: open.filter((d) => best - probs[d] < TIE_EPSILON) };
  }

  // From the longest sequence down: the first one it knows well enough decides. A shorter one may
  // only speak for it if it says the same and is surer. (It has heard that step more often, so
  // the meter doesn't drop just because a longer sequence took over.)
  function listen() {
    let chosen = null;
    for (let n = past.length; n >= 1; n--) {
      const row = rows.get(lastMoves(n));
      if (!row || (n > 1 && row.heard < need)) continue;
      const view = read(row.weights, n);
      const agrees = chosen && view.tied.length === 1 && view.tied[0] === chosen.tied[0];
      if (!chosen || (agrees && view.best > chosen.best)) chosen = view;
    }
    return chosen ?? read(blank(), 0);
  }

  function predict() {
    const { probs, best, tied, order } = listen();
    const guess = tied.length === 1 ? tied[0] : rng.pick(tied);
    return { guess, confidence: best, probs, closed: lastMove(), order };
  }

  function learn(move) {
    if (!DIRECTIONS.includes(move)) throw new Error(`Unknown move: ${move}`);
    if (move === lastMove()) throw new Error(`${move} is closed`);
    for (let n = 1; n <= past.length; n++) {
      const key = lastMoves(n);
      if (!rows.has(key)) rows.set(key, { heard: 0, weights: blank() });
      const row = rows.get(key);
      for (const d of DIRECTIONS) row.weights[d] *= decay;
      row.weights[move] += 1;
      row.heard += 1;
    }
    past.push(move);
    if (past.length > depth) past.shift();
  }

  // The weights behind its guess (the tallies on its forehead): what it expects after what you just
  // played. So they change every turn. Steady max is 1 / (1 - decay) = 6.7, drawn as a full five.
  const memory = () => ({ ...listen().weights });

  reset();
  return { predict, learn, reset, memory };
}
