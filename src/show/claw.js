// ACT I, THE CLAW. Four spots around you. Its claw waits over the spot it thinks you'll choose.
//   Go there: it strikes at once. A small hit, but it learns you, and your next lie is stronger.
//   Go somewhere else when it's sure: it grabs nothing, and that hurts it.
// Nothing here waits: every press is answered in the same moment.
//
// Four bosses can stand here (`boss`). minds.js decides where the claws go. This file works out what
// that does to you and to it:
//   a fake claw (the Actor): walk INTO it, that's the lie. Run from it, and it tricked you.
//   two claws (the Twins): while they agree, nothing hurts them. Step away and they split. Then either one
//   can grab you, but if both miss you while they're sure, they crash.
//   a second claw that guards another spot, a healing boss ... (`twists`, for the harder fights: twists.js)
//   (carry: what you bring along from the fight before, for ONE LIFE: oneLife.js)
//   no claw yet, and a closed spot (the Conductor): it listens. Notes it expected make your lie stronger.

import { createRng, randomSeed } from '../engine/rng.js';
import { createCore, LINE, clamp01, mix } from './shared.js';
import { MINDS, SPOTS } from './minds.js';
import { TWIST } from './twists.js';

export { SPOTS };

export const CLAW = {
  clock: [2.1, 1.5, 1.1], // seconds to choose, per stage of its temper
  beat: 0.25, // the pause after each turn: long enough that a double click can't choose for you
  grab: [3, 5], // you went where it waited: when it's unsure, when it's sure
  hit: 18, // the last blow missed
  unsure: 9, // you ran before it was sure
  keep: false, // ... and you keep the pot
  tricked: 12, // you ran from a fake claw
  split: 3, // you stepped away from the Twins: they don't agree any more
  slow: 14, // you didn't choose
  lie: 4.6, // x the pot, x how sure it was
  crash: 1.8, // x that, when two claws hit each other
  swing: 1, // how much `harm` (fair.js) changes: less for the Conductor, its many small prices add up
  last: { clock: 2.6, swap: 0.42, back: 18 }, // the last blow: its claw jumps around
};

export function createClaw({ seed = randomSeed(), slow = 1, harm = 1, boss = 'counter', twists = [], carry = {} } = {}) {
  const rng = createRng(seed);
  const has = (twist) => twists.includes(twist);
  const mind = MINDS[boss].make(rng, { guard: has('guard') });
  const R = { ...CLAW, ...MINDS[boss].rules };
  const core = createCore({ harm: (1 + (harm - 1) * R.swing) * (has('glass') ? TWIST.glass : 1), ...carry });
  const s = core.state;
  Object.assign(s, { phase: 'choose', turn: 0, guess: null, sure: 0.25, claws: [], fake: false, watch: false, closed: null, agree: false, ready: false, clock: 1, t: 0, spot: null, moves: { left: 0, right: 0, up: 0, down: 0 }, result: null, caught: 0, crashes: 0 });

  function next() {
    s.turn += 1;
    s.spot = null;
    s.result = null;
    s.t = 0;
    if (s.last) {
      s.phase = 'last';
      s.clock = R.last.clock * slow;
      s.guess = rng.pick(SPOTS);
      Object.assign(s, { sure: 0.99, claws: [s.guess], fake: false, watch: false, closed: null, agree: false, ready: false });
      s.swapIn = R.last.swap * slow;
    } else {
      s.phase = 'choose';
      Object.assign(s, mind.attack());
      s.clock = R.clock[s.stage] * slow * (has('swift') ? TWIST.swift : 1);
    }
    core.say('turn', { guess: s.guess, sure: s.sure, last: s.last, fake: s.fake });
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
        core.hurt(R.hit, { spot: dir, why: 'last' });
        core.note({ way: dir, last: true });
        if (!s.over) core.recover(R.last.back);
        rest('hurt');
      }
      return;
    }
    if (s.phase !== 'choose') return;
    if (dir === s.closed) {
      core.say('blocked', { spot: dir }); // it costs nothing, and the clock keeps running
      return;
    }
    core.acted(s.t);
    // (stepping away from the Twins while they agree, or a note for the Conductor, isn't a try to fool them)
    const tried = s.claws.length > 0 && !s.agree && (s.fake || !s.claws.includes(dir));
    if (tried) core.trick();
    core.went(dir, !tried ? 'along' : s.sure >= LINE ? 'lie' : 'early');
    s.spot = dir;
    s.moves[dir] += 1;
    const bad = s.bad;
    const safe = s.standin > 0;
    rest(strike(dir));
    if (has('thirsty') && !safe && s.result !== 'lie') core.heal(s.bad > bad ? TWIST.heal[1] : TWIST.heal[0]);
    core.note({ way: dir, claws: s.claws, sure: s.sure, fake: s.fake, result: s.result });
    mind.learn(dir, s.result);
  }

  // You moved: who did it hurt?
  function strike(spot) {
    const { guess, sure, claws, fake } = s;
    const there = claws.length ? claws.includes(spot) : spot === guess;
    const crash = boss === 'twins' && claws.length > 1 && !there;
    if (fake && !there) {
      core.hurt(R.tricked, { spot, why: 'tricked' });
      return 'hurt';
    }
    if (there && !fake) {
      core.grab(mix(R.grab[0], R.grab[1], (sure - 0.25) / 0.6), { spot });
      return 'grab';
    }
    if (s.agree && sure >= LINE) {
      core.hurt(R.split, { spot, why: 'split', keep: true });
      return 'hurt';
    }
    if (sure >= LINE) {
      if (fake) s.caught += 1;
      if (crash) s.crashes += 1;
      core.wound(R.lie * s.pot * (0.75 + 0.5 * clamp01((sure - LINE) / 0.3)) * (crash ? R.crash : 1) * (has('glass') ? TWIST.glass : 1), { spot, guess, sure, fake, crash });
      return 'lie';
    }
    core.hurt(R.unsure, { spot, why: 'unsure', keep: R.keep });
    return 'hurt';
  }

  function update(dt) {
    if (s.over) return;
    s.time += dt;
    s.t += dt;
    if (s.phase === 'choose' && s.t >= s.clock) {
      const safe = s.standin > 0;
      core.hurt(R.slow, { spot: null, why: 'slow' });
      if (has('thirsty') && !safe) core.heal(TWIST.heal[1]);
      core.note({ claws: s.claws, sure: s.sure, fake: s.fake, result: 'hurt' });
      rest('hurt');
    } else if (s.phase === 'last') {
      s.swapIn -= dt;
      if (s.swapIn <= 0) {
        s.swapIn += R.last.swap * slow;
        s.guess = rng.pick(SPOTS.filter((d) => d !== s.guess));
        s.claws = [s.guess];
        core.say('swap', { guess: s.guess });
      }
      if (s.t >= s.clock) {
        core.hurt(R.slow, { spot: null, why: 'slow' });
        core.note({ last: true });
        if (!s.over) core.recover(R.last.back);
        rest('hurt');
      }
    } else if (s.phase === 'rest' && s.t >= CLAW.beat) next();
  }

  next();
  return { state: s, press, update, events: core.events, memory: mind.memory };
}
