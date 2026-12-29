// THE ACTOR: the Counter, plus a memory of WHEN you run.
//
//   habit: exactly the Counter's maths (decay, prior) -> habit h with confidence c
//   run:   c was >= `from` and you did NOT go where the claw was
//   pin:   the point on the meter where you run. First run: pin = c.
//          After that: pin += pull * (c - pin)
//   fake:  when it's armed and c >= pin - margin, it fakes with chance `chance`. The claw is
//          empty: going INTO it is the betrayal, going anywhere else is a trick (rules.js)
//   armed: running arms it. Being caught faking (you walked into the claw) disarms it.
//
// Before your first run it is the Counter, turn for turn.
// Same factory shape as every brain: (params, rng) -> { predict, learn, reset, memory }.
// predict() also returns:
//   fake  - the claw is empty this turn (the mask shows it: eyes on you, smile, no shadow)
//   pin   - 0..1, or null before your first run
//   watch - the meter has reached the pin, so a fake is possible from here (it may still be real)

import { createCounterBrain } from './counter.js';

export function createActorBrain({ decay = 0.8, prior = 0.25, from = 0.55, pull = 0.5, margin = 0.01, chance = 0.75 } = {}, rng) {
  const counter = createCounterBrain({ decay, prior }, rng);
  let pin = null;
  let armed = false;
  let last = null; // what it showed this turn (cleared by learn)

  function reset() {
    counter.reset();
    pin = null;
    armed = false;
    last = null;
  }

  function predict() {
    const h = counter.predict();
    const watch = pin !== null && h.confidence >= Math.max(from, pin - margin);
    const fake = watch && armed && rng.next() < chance;
    last = { ...h, fake, pin, watch };
    return last;
  }

  function learn(move) {
    const shown = last ?? { ...counter.predict(), fake: false };
    last = null;
    counter.learn(move); // (throws on an unknown move, before anything else changes)
    if (shown.confidence >= from && move !== shown.guess) {
      pin = pin === null ? shown.confidence : pin + pull * (shown.confidence - pin);
      armed = true;
    } else if (shown.fake) {
      armed = false;
    }
  }

  return { predict, learn, reset, memory: counter.memory };
}
