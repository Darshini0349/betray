// THE DIRECTOR: it watched every act. The Critic's memory of your lies, plus the Actor's fakes.
//
//   habit: exactly the Counter's maths (decay, prior) -> habit h with confidence c
//   lie:   c was >= `from`, the claw was real, and you did NOT go where it was.
//          Every lie is remembered until the fight ends, like the Critic's (LEFT -> UP is one).
//   pin:   the point on the meter where you run, like the Actor's. First run: pin = c.
//          After that: pin += pull * (c - pin). Running from a fake moves it too.
//   watch: c has reached the pin. From here a claw may be a fake, and a real one hits harder
//          (rules.bite).
//   fake:  while watching, with chance `chance`, but only until you've caught `perSide` fakes on
//          that side (you caught one if you walked into the claw). Two, so that catching one
//          never tells you the next claw is real.
//
// Before your first lie it is the Counter, turn for turn.
// Same factory shape as every brain: (params, rng) -> { predict, learn, reset, memory }.
// predict() also returns seen (see critic.js) and fake, pin, watch (see actor.js).

import { createCounterBrain } from './counter.js';
import { DIRECTIONS } from '../engine/directions.js';

export function createDirectorBrain({ decay = 0.75, prior = 0.25, from = 0.55, pull = 0.5, margin = 0.01, chance = 0.5, perSide = 2 } = {}, rng) {
  const counter = createCounterBrain({ decay, prior }, rng);
  const told = new Set(); // 'left>up'
  let caught = {}; // fakes you walked into, per side: { left: 1 }
  let pin = null;
  let last = null; // what it showed this turn (cleared by learn)

  function reset() {
    counter.reset();
    told.clear();
    caught = {};
    pin = null;
    last = null;
  }

  function predict() {
    const h = counter.predict();
    const watch = pin !== null && h.confidence >= Math.max(from, pin - margin);
    const fake = watch && (caught[h.guess] ?? 0) < perSide && rng.next() < chance;
    last = { ...h, fake, pin, watch, seen: DIRECTIONS.filter((d) => told.has(`${h.guess}>${d}`)) };
    return last;
  }

  function learn(move) {
    const shown = last ?? { ...counter.predict(), fake: false };
    last = null;
    counter.learn(move); // (throws on an unknown move, before anything else changes)
    const { guess, confidence, fake } = shown;
    if (confidence >= from && move !== guess) {
      pin = pin === null ? confidence : pin + pull * (confidence - pin);
      if (!fake) told.add(`${guess}>${move}`);
    } else if (fake) {
      caught[guess] = (caught[guess] ?? 0) + 1;
    }
  }

  return { predict, learn, reset, memory: counter.memory };
}
