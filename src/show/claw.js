// ACT I, THE CLAW. Four spots around you. Its claw waits over the spot it thinks you'll choose.
//   Go there, and jump out just before it shuts: a close call, and your next lie is stronger.
//   Go somewhere else when it's sure: it grabs nothing, and that hurts it.

import { createRng, randomSeed } from '../engine/rng.js';
import { createCore, createReader, LINE, clamp01, mix } from './shared.js';

export const SPOTS = ['left', 'right', 'up', 'down'];

export const CLAW = {
  clock: [2.1, 1.5, 1.1], // seconds to choose, per stage of its temper
  shut: [0.95, 0.6], // seconds until the claw shuts on you: when it's unsure, when it's sure
  pace: [1, 0.84, 0.7], // ... and faster when it's angry
  window: [0.34, 0.22], // the last moment: how long before the claw shuts a jump counts as close
  beat: 0.25, // the pause after each turn: long enough that a double click can't choose for you
  hit: 18,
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
  Object.assign(s, { phase: 'choose', turn: 0, guess: null, sure: 0.25, clock: 1, t: 0, shut: 1, window: 0.3, spot: null, moves: { left: 0, right: 0, up: 0, down: 0 }, result: null });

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
    if (s.phase === 'inside') {
      const left = s.shut - s.t;
      if (left <= s.window) core.close({ spot: s.spot, left });
      else core.say('early', { spot: s.spot }); // safe, but the pot doesn't grow
      rest(left <= s.window ? 'close' : 'early');
      return;
    }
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
      s.phase = 'inside';
      s.t = 0;
      s.shut = mix(CLAW.shut[0], CLAW.shut[1], (s.sure - 0.3) / 0.55) * CLAW.pace[s.stage] * slow;
      s.window = mix(CLAW.window[0], CLAW.window[1], (s.sure - 0.3) / 0.55) * slow;
      core.say('inside', { spot: dir });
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
    if (s.phase === 'inside' && s.t >= s.shut) {
      core.hurt(CLAW.hit, { spot: s.spot, why: 'late' });
      rest('hurt');
    } else if (s.phase === 'choose' && s.t >= s.clock) {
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
