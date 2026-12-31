// ACT I, THE CLAW. Four spots around you. Its claw waits over the spot it thinks you'll choose.
//   Go there: it strikes at once. A small hit, but it learns you, and your next lie is stronger.
//   Go somewhere else when it's sure: it grabs nothing, and that hurts it.
// Nothing here waits: every press is answered in the same moment.

import { createRng, randomSeed } from '../engine/rng.js';
import { createCore, createReader, LINE, clamp01, mix } from './shared.js';

export const SPOTS = ['left', 'right', 'up', 'down'];

export const CLAW = {
  clock: [2.1, 1.5, 1.1], // seconds to choose, per stage of its temper
  beat: 0.25, // the pause after each turn: long enough that a double click can't choose for you
  grab: [3, 5], // you went where it waited: when it's unsure, when it's sure
  hit: 18, // the last blow missed
  unsure: 9, // you ran before it was sure
  slow: 14, // you didn't choose
  lie: 4.6, // x the pot, x how sure it was
  last: { clock: 2.6, swap: 0.42, back: 18 }, // the last blow: its claw jumps around
};

export function createClaw({ seed = randomSeed(), slow = 1 } = {}) {
  const rng = createRng(seed);
  const core = createCore();
  const reader = createReader(SPOTS, {}, rng);
  const s = core.state;
  Object.assign(s, { phase: 'choose', turn: 0, guess: null, sure: 0.25, clock: 1, t: 0, spot: null, moves: { left: 0, right: 0, up: 0, down: 0 }, result: null });

  function next() {
    s.turn += 1;
    s.spot = null;
    s.result = null;
    s.t = 0;
    if (s.last) {
      s.phase = 'last';
      s.clock = CLAW.last.clock * slow;
      s.sure = 0.99;
      s.guess = rng.pick(SPOTS);
      s.swapIn = CLAW.last.swap * slow;
    } else {
      s.phase = 'choose';
      Object.assign(s, reader.guess());
      s.clock = CLAW.clock[s.stage] * slow;
    }
    core.say('turn', { guess: s.guess, sure: s.sure, last: s.last });
  }

  function rest(result) {
    s.result = result;
    s.phase = 'rest';
    s.t = 0;
  }

  function press(dir) {
    if (s.over) return;
    if (!SPOTS.includes(dir)) return;
    if (s.phase === 'last') {
      s.spot = dir;
      if (dir !== s.guess) {
        core.say('final', { spot: dir });
        core.win();
        s.phase = 'done';
      } else {
        core.hurt(CLAW.hit, { spot: dir, why: 'last' });
        if (!s.over) core.recover(CLAW.last.back);
        rest('hurt');
      }
      return;
    }
    if (s.phase !== 'choose') return;
    s.spot = dir;
    s.moves[dir] += 1;
    reader.learn(dir);
    if (dir === s.guess) {
      core.grab(mix(CLAW.grab[0], CLAW.grab[1], (s.sure - 0.25) / 0.6), { spot: dir });
      rest('grab');
    } else if (s.sure >= LINE) {
      core.wound(CLAW.lie * s.pot * (0.75 + 0.5 * clamp01((s.sure - LINE) / 0.3)), { spot: dir, guess: s.guess, sure: s.sure });
      rest('lie');
    } else {
      core.hurt(CLAW.unsure, { spot: dir, why: 'unsure' });
      rest('hurt');
    }
  }

  function update(dt) {
    if (s.over) return;
    s.time += dt;
    s.t += dt;
    if (s.phase === 'choose' && s.t >= s.clock) {
      core.hurt(CLAW.slow, { spot: null, why: 'slow' });
      rest('hurt');
    } else if (s.phase === 'last') {
      s.swapIn -= dt;
      if (s.swapIn <= 0) {
        s.swapIn += CLAW.last.swap * slow;
        s.guess = rng.pick(SPOTS.filter((d) => d !== s.guess));
        core.say('swap', { guess: s.guess });
      }
      if (s.t >= s.clock) {
        core.hurt(CLAW.slow, { spot: null, why: 'slow' });
        if (!s.over) core.recover(CLAW.last.back);
        rest('hurt');
      }
    } else if (s.phase === 'rest' && s.t >= CLAW.beat) next();
  }

  next();
  return { state: s, press, update, events: core.events, memory: reader.weights };
}
