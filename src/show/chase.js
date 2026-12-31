// ACT II, THE CHASE. You run over the roofs after it. Chimneys come at you: go LEFT, RIGHT or JUMP.
// It throws its claw at the way it thinks you'll go.
//   Go that way, but at the last moment: you slip under the claw. A close call.
//   Go that way too early: it catches you.
//   Go another way when it's sure: the claw smashes the chimney, and you gain on it.
// `boss` is how far ahead it is: at 0 you leap at it.

import { createRng, randomSeed } from '../engine/rng.js';
import { createCore, createReader, LINE, clamp01, mix } from './shared.js';

export const WAYS = ['left', 'right', 'up'];

export const CHASE = {
  lead: [1.75, 1.4, 1.12], // seconds from seeing a chimney to reaching it, per stage
  gap: [0.3, 0.26, 0.22], // seconds of free running between two
  window: [0.38, 0.27], // the last moment (unsure, sure)
  crash: 20, // you ran into the chimney
  caught: 17, // you turned too early, into the claw
  unsure: 0, // it guessed wrong but wasn't sure: nobody wins anything
  lie: 4.6,
  shard: 3, // a piece of its mask on the way: a small gain
  shardChance: 0.55,
  last: { lead: 1.5, window: 0.3, back: 16 }, // the leap: one jump, at the right moment
};

export function createChase({ seed = randomSeed(), slow = 1, harm = 1, habits = {} } = {}) {
  const rng = createRng(seed);
  const core = createCore({ harm });
  // It remembers Act I: it already has a small idea of which way you like.
  const total = Math.max(1, WAYS.reduce((n, w) => n + (habits[w] ?? 0), 0));
  const start = Object.fromEntries(WAYS.map((w) => [w, (0.8 * (habits[w] ?? 0)) / total]));
  const reader = createReader(WAYS, { prior: 0.3, start }, rng);
  const s = core.state;
  Object.assign(s, { phase: 'run', t: 0, clock: 1, guess: null, sure: 0.33, way: null, shard: null, window: 0.3, distance: 0, count: 0, moves: { left: 0, right: 0, up: 0 }, result: null });

  function next() {
    s.t = 0;
    s.way = null;
    s.result = null;
    s.count += 1;
    if (s.last) {
      s.phase = 'leap';
      s.clock = CHASE.last.lead * slow;
      s.window = CHASE.last.window * slow;
      s.shard = null;
      s.guess = null;
      core.say('leap');
      return;
    }
    s.phase = 'come';
    Object.assign(s, reader.guess());
    s.clock = CHASE.lead[s.stage] * slow;
    s.window = mix(CHASE.window[0], CHASE.window[1], (s.sure - 0.35) / 0.5) * slow;
    s.shard = rng.next() < CHASE.shardChance ? rng.pick(WAYS) : null;
    core.say('chimney', { guess: s.guess, sure: s.sure });
  }

  function rest(result) {
    s.result = result;
    s.phase = 'run';
    s.t = 0;
    s.clock = CHASE.gap[s.stage] * slow;
  }

  function press(way) {
    if (s.over) return;
    if (s.phase === 'leap') {
      if (way && way !== 'up') return;
      const left = s.clock - s.t;
      if (left <= s.window) {
        core.say('final');
        core.win();
        s.phase = 'done';
      } else miss('early');
      return;
    }
    if (s.phase !== 'come' || s.way || !WAYS.includes(way)) return;
    s.way = way;
    s.left = s.clock - s.t;
    s.moves[way] += 1;
    if (way !== s.guess) {
      core.acted(s.t); // (going along with it means waiting: that says nothing about how fast you are)
      core.trick();
    }
    core.went(way, way !== s.guess && s.sure >= LINE ? 'lie' : 'along'); // (while it isn't sure, any way is free)
    core.say('turn', { way });
  }

  function miss(why) {
    core.hurt(CHASE.crash, { why });
    core.note({ last: true });
    if (!s.over) core.recover(CHASE.last.back);
    rest('hurt');
  }

  // The chimney is here: what did you do?
  function arrive() {
    const { way, guess, sure } = s;
    if (!way) {
      core.hurt(CHASE.crash, { why: 'crash' });
      core.note({ claws: [guess], sure, result: 'hurt' });
      rest('hurt');
      return;
    }
    reader.learn(way);
    if (way === guess) {
      if (s.left <= s.window) {
        core.close({ spot: way });
        rest('close');
      } else {
        core.hurt(CHASE.caught, { why: 'early', spot: way });
        rest('hurt');
      }
    } else if (sure >= LINE) {
      core.wound(CHASE.lie * s.pot * (0.75 + 0.5 * clamp01((sure - LINE) / 0.3)), { spot: way, guess, sure });
      rest('lie');
    } else {
      core.say('safe', { spot: way });
      rest('safe');
    }
    core.note({ way, claws: [guess], sure, result: s.result });
    if (!s.over && s.shard === way && s.result !== 'hurt' && !s.last) {
      s.boss = Math.max(1, s.boss - CHASE.shard);
      core.say('shard', { spot: way });
    }
  }

  function update(dt) {
    if (s.over) return;
    s.time += dt;
    s.t += dt;
    s.distance += dt * (1 + 0.28 * s.stage) / slow;
    if (s.phase === 'come' && s.t >= s.clock) arrive();
    else if (s.phase === 'leap' && s.t >= s.clock) miss('late');
    else if (s.phase === 'run' && s.t >= s.clock) next();
  }

  s.clock = 1.1 * slow;
  return { state: s, press, update, events: core.events, memory: reader.weights };
}
