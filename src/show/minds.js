// HOW EACH BOSS OF ACT I THINKS. A mind does two things:
//   1. it predicts: what will you do next, and how sure is it?
//   2. it decides its attack: which spots do the claws cover, and is it telling the truth?
// No health, no clock and no drawing here: claw.js works out what an attack does to you.
//
//   const mind = MINDS.actor.make(rng);   // make(rng, { guard: true }): with the second claw of twists.js
//   mind.attack()      -> { guess, sure, claws: ['left'], fake, watch, closed, agree, ready }
//   mind.learn(move, result) // what you did, and how it ended: 'grab' | 'lie' | 'hurt'
//
//   claws   every spot with a claw over it (the Twins have two; the Conductor none until it's sure)
//   fake    that claw is empty: its eyes are on you, not on the claw
//   watch   from here on it may be faking: look at its eyes
//   closed  the spot you can't go to this turn
//   agree   both Twins wait at the same spot: nothing can hurt them now
//   ready   ... and if you step away now, they split and are still sure
//
// It never knows your move before you make it, and everything it decides can be seen on the stage.
// `rules` are the numbers of claw.js (CLAW) that are different for this boss.

import { createConductorBrain } from '../brains/conductor.js';
import { createReader, LINE } from './shared.js';

export const SPOTS = ['left', 'right', 'up', 'down'];
const plain = { fake: false, watch: false, closed: null, agree: false, ready: false };

// The second claw (twists.js) waits over the next best spot, so lying to the same place again and again
// stops working. chances: how likely every spot is.
function secondBest(chances, guess, closed, rng) {
  const rest = SPOTS.filter((d) => d !== guess && d !== closed);
  const best = Math.max(...rest.map((d) => chances[d]));
  return rng.pick(rest.filter((d) => best - chances[d] < 1e-9));
}

// THE COUNTER: which way do you go most? One honest claw.
function counter(rng, { guard = false } = {}) {
  const reader = createReader(SPOTS, {}, rng);
  return {
    attack() {
      const { guess, sure } = reader.guess();
      return { ...plain, guess, sure, claws: guard && sure >= LINE ? [guess, secondBest(reader.chances(), guess, null, rng)] : [guess] };
    },
    learn: (move) => reader.learn(move),
    memory: reader.weights,
  };
}

// THE CONDUCTOR: in which order do you go? It hears up to three moves back (src/brains/conductor.js).
// It listens: no claw to follow until it's sure. And your last spot is closed, so one habit isn't enough.
// You have to play it a pattern of your own.
function conductor(rng, { guard = false } = {}) {
  const brain = createConductorBrain({ depth: 3 }, rng);
  return {
    attack() {
      const { guess, confidence, closed, probs } = brain.predict();
      const claws = confidence < LINE ? [] : guard ? [guess, secondBest(probs, guess, closed, rng)] : [guess];
      return { ...plain, guess, sure: confidence, claws, closed };
    },
    learn: (move) => brain.learn(move),
    memory: brain.memory,
  };
}

// THE ACTOR: counts like the Counter, but once you've lied to it, it lies back. When it's sure, its claw
// is empty about half the time. Its eyes always tell you which.
const FAKES = 0.5;
function actor(rng) {
  const reader = createReader(SPOTS, {}, rng);
  let liedTo = false;
  return {
    attack() {
      const { guess, sure } = reader.guess();
      const watch = liedTo && sure >= LINE;
      return { ...plain, guess, sure, claws: [guess], watch, fake: watch && rng.next() < FAKES };
    },
    learn(move, result) {
      reader.learn(move);
      if (result === 'lie') liedTo = true;
    },
    memory: reader.weights,
  };
}

// THE TWINS: one counts your habit, the other remembers only your last move. Two claws. While you keep
// one habit they agree, and nothing hurts them. Step away once: now they wait at two spots. Dodge both
// while they're still sure of your habit, and they crash into each other.
function twins(rng) {
  const reader = createReader(SPOTS, { decay: 0.88 }, rng);
  let last = null;
  return {
    attack() {
      const { guess, sure } = reader.guess();
      const agree = !last || last === guess;
      return { ...plain, guess, sure, claws: agree ? [guess] : [guess, last], agree, ready: agree && reader.sureAfterOneLie(guess) >= LINE };
    },
    learn(move) {
      reader.learn(move);
      last = move;
    },
    memory: reader.weights,
  };
}

export const MINDS = {
  counter: { make: counter, rules: {} },
  conductor: { make: conductor, rules: { grab: [2, 4], unsure: 4, keep: true, swing: 0.25 } }, // every note that surprises it costs you a little
  actor: { make: actor, rules: {} },
  twins: { make: twins, rules: {} },
};
