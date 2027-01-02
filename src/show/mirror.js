// ACT III, THE MIRROR. Now the claw is yours. It hides in three mirrors, and it wears your face.
//   Hold the claw over an empty mirror: it believes you, and the claw gets stronger.
//   Then slide to the mirror it hides in, and let go before it notices. That's your lie.
//   Hold too long, and the mirror breaks in your face.
// It never sits still: it leaps between the mirrors, the way YOU ran in Acts I and II.
// When it's angry it makes false reflections. Only the real one has the crack you made.
//
// Fights II and III (twists.js) take your eyes away:
//   dark   raise your claw and the glass goes dark. You see it when it leaps, and where you point
//   swap   after a leap the two mirrors you don't point at change places, once or twice.
//          (Always twice would put everything back, and you could look away.)

import { createRng, randomSeed } from '../engine/rng.js';
import { createCore, mix, POT_MAX } from './shared.js';
import { strainOf } from './twists.js';

export const MIRRORS = ['left', 'up', 'right'];

export const MIRROR = {
  grow: 0.42, // seconds of holding per step of strength
  least: 0.4, // a shorter hold is too weak to break glass
  notice: [0.62, 0.5, 0.4], // seconds before it sees where your claw is now
  leap: 0.16, // seconds between two mirrors
  hop: [1.5, 1.25, 1.0], // it leaps by itself about this often (0.75x to 1.35x)
  tell: 0.28, // it leans this long before it leaps
  burst: [1.9, 3.1], // the mirror breaks somewhere in here
  warn: 0.5, // it cracks this long before
  idle: [3.2, 2.7, 2.3], // seconds you may wait before it comes for you
  rest: 0.3, // the pause after each strike
  look: 0.25, // dark: you see where it landed this long (and then, with swap, the mirrors move)
  trade: 0.3, // swap: seconds for two mirrors to change places
  trades: [1, 2], // swap: how many times after a leap, one or the other
  missed: 15,
  fake: 13,
  bursts: 17,
  waits: 10,
  lie: 3.6,
  last: { clock: 3.4, back: 18 }, // the last blow: where would you run?
};

export function createMirror({ seed = randomSeed(), slow = 1, harm = 1, habits = {}, twists = [], same = false, carry = {} } = {}) {
  const rng = createRng(seed);
  const has = (twist) => twists.includes(twist);
  const core = createCore({ harm, ...strainOf(twists), ...carry });
  const s = core.state;
  const weight = Object.fromEntries(MIRRORS.map((m) => [m, 1 + (habits[m] ?? 0)]));
  // Your favourite way out, from Acts I and II: the answer to its last question.
  const favourite = MIRRORS.reduce((a, b) => (weight[b] > weight[a] ? b : a));
  const pull = (m) => (same ? 1 : weight[m]); // same: for the daily it leaps alike for everyone. Only the last question is about you
  Object.assign(s, { phase: 'wait', t: 0, at: 'up', leaping: 0, from: null, aim: null, held: 0, burst: 2.4, known: null, notice: 0, fakes: [], hop: 1.4, lean: false, dark: false, glimpse: 0, trades: 0, trading: 0, habits: { ...weight }, favourite, result: null, struck: null });

  // Like you: it prefers the ways you preferred. Never the mirror it's in, or the one you point at.
  function run(avoid) {
    const free = MIRRORS.filter((m) => m !== s.at && m !== avoid);
    let r = rng.next() * free.reduce((n, m) => n + pull(m), 0);
    const to = free.find((m) => (r -= pull(m)) <= 0) ?? free.at(-1);
    s.from = s.at;
    s.at = to;
    s.leaping = MIRROR.leap * slow;
    s.hop = nextHop();
    s.lean = false;
    core.say('leap', { from: s.from, to });
    dressUp();
    s.glimpse = s.leaping + MIRROR.look * slow;
    if (has('swap') && s.phase === 'hold') {
      s.trades = rng.pick(MIRROR.trades);
      s.trading = s.glimpse;
    }
  }

  // The two mirrors you don't point at change places, with everything in them. It is at once where it will be:
  // whoever sees where it goes can strike there while the mirrors still move.
  function trade() {
    const [a, b] = MIRRORS.filter((m) => m !== s.aim);
    const other = (m) => (m === a ? b : m === b ? a : m);
    s.trades -= 1;
    s.trading = MIRROR.trade * slow;
    s.at = other(s.at);
    s.fakes = s.fakes.map(other);
    core.say('trade', { pair: [a, b] });
  }

  function calm() {
    s.dark = false;
    s.trades = 0;
    s.trading = 0;
  }

  const nextHop = () => MIRROR.hop[s.stage] * (0.75 + 0.6 * rng.next()) * slow;

  // Angry: false reflections in the other mirrors.
  function dressUp() {
    const others = MIRRORS.filter((m) => m !== s.at);
    s.fakes = s.stage === 0 ? [] : s.stage === 1 ? [rng.pick(others)] : others;
  }

  function begin() {
    s.t = 0;
    s.aim = null;
    s.held = 0;
    s.pot = 1;
    s.known = null;
    s.result = null;
    s.struck = null;
    if (s.last) {
      s.phase = 'last';
      s.fakes = [];
      core.say('ask');
      return;
    }
    s.phase = 'wait';
    s.burst = mix(...MIRROR.burst, rng.next()) * slow;
    dressUp();
  }

  function rest(result) {
    calm();
    s.result = result;
    s.phase = 'rest';
    s.t = 0;
    s.aim = null;
  }

  // Point the claw at a mirror (or move it to another one: its strength stays).
  function hold(m) {
    if (s.over || !MIRRORS.includes(m)) return;
    if (s.phase === 'last') {
      s.struck = m;
      if (m === s.favourite) {
        core.say('final', { spot: m });
        core.win();
        s.phase = 'done';
      } else {
        core.hurt(MIRROR.missed, { why: 'wrong', spot: m });
        core.note({ way: m, last: true });
        if (!s.over) core.recover(MIRROR.last.back);
        rest('hurt');
      }
      return;
    }
    if (s.phase !== 'wait' && s.phase !== 'hold') return;
    if (s.phase === 'wait') {
      core.acted(s.t);
      s.phase = 'hold';
      s.held = 0;
      s.dark = has('dark');
      core.say('hold', { spot: m });
    } else if (m !== s.aim) core.say('aim', { spot: m });
    if (m !== s.aim) s.notice = MIRROR.notice[s.stage] * slow;
    s.aim = m;
  }

  // Let go: strike where you point.
  function letGo() {
    if (s.over || s.phase !== 'hold') return;
    const m = s.aim;
    s.struck = m;
    if (s.held < MIRROR.least * slow) {
      s.phase = 'wait';
      s.aim = null;
      s.pot = 1;
      calm();
      core.say('weak', { spot: m });
      return;
    }
    core.trick();
    const turn = { way: m, claws: [s.at], sure: s.pot / POT_MAX };
    const brave = s.burst - s.held <= MIRROR.warn * slow; // the mirror was already cracking
    if (m === s.at && s.leaping <= 0) {
      if (brave) core.close({ spot: m });
      core.wound(MIRROR.lie * s.pot, { spot: m, brave });
      rest('lie');
    } else if (s.fakes.includes(m)) {
      core.hurt(MIRROR.fake, { why: 'fake', spot: m });
      rest('hurt');
    } else {
      core.hurt(MIRROR.missed, { why: s.dark ? 'dark' : 'missed', spot: m });
      rest('hurt');
    }
    core.note({ ...turn, result: s.result });
  }

  function restless(dt) {
    if (s.leaping > 0 || s.trading > 0) return;
    if (s.trades > 0) {
      trade();
      return;
    }
    s.hop -= dt;
    const lean = s.hop <= MIRROR.tell * slow;
    if (lean && !s.lean) core.say('lean', { spot: s.at });
    s.lean = lean;
    if (s.hop <= 0) run(s.known);
  }

  function update(dt) {
    if (s.over) return;
    s.time += dt;
    s.t += dt;
    s.leaping = Math.max(0, s.leaping - dt);
    s.glimpse = Math.max(0, s.glimpse - dt);
    s.trading = Math.max(0, s.trading - dt);
    if (s.phase === 'hold') {
      s.held += dt;
      const pot = Math.min(5, 1 + Math.floor(s.held / (MIRROR.grow * slow)));
      if (pot > s.pot) {
        s.pot = pot;
        core.say('grow', { pot });
      }
      s.notice -= dt;
      if (s.notice <= 0 && s.known !== s.aim) s.known = s.aim;
      if (s.known === s.aim && s.at === s.aim && s.leaping <= 0 && s.trading <= 0) run(s.aim);
      restless(dt);
      if (!s.warned && s.burst - s.held <= MIRROR.warn * slow) {
        s.warned = true;
        core.say('warn', { spot: s.aim });
      }
      if (s.held >= s.burst) {
        const sure = s.pot / POT_MAX;
        core.hurt(MIRROR.bursts, { why: 'burst', spot: s.aim });
        core.note({ claws: [s.at], sure, result: 'hurt' });
        rest('hurt');
      }
    } else if (s.phase === 'wait') {
      restless(dt);
      if (s.t >= MIRROR.idle[s.stage] * slow) {
        core.hurt(MIRROR.waits, { why: 'slow' });
        core.note({ claws: [s.at], sure: s.pot / POT_MAX, result: 'hurt' });
        rest('hurt');
      }
    } else if (s.phase === 'last' && s.t >= MIRROR.last.clock * slow) {
      core.hurt(MIRROR.missed, { why: 'slow' });
      core.note({ last: true });
      if (!s.over) core.recover(MIRROR.last.back);
      rest('hurt');
    } else if (s.phase === 'rest' && s.t >= MIRROR.rest) {
      s.warned = false;
      begin();
    }
  }

  begin();
  return { state: s, hold, letGo, update, events: core.events };
}
