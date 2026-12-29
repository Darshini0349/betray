// THE CRITIC: the Counter, plus a memory of every lie you told. It never falls for one twice.
//
//   habit: exactly the Counter's maths (decay, prior) -> habit h with confidence c
//   lie:   c was >= `from` and you did NOT go where the claw was. A lie is a pair:
//          where the claw was -> where you went. LEFT -> UP is one lie, LEFT -> DOWN is another.
//   seen:  every lie you told, until the fight ends. Each habit has 3 lies, so there are 12.
//
// Before your first lie it is the Counter, turn for turn.
// Same factory shape as every brain: (params, rng) -> { predict, learn, reset, memory }.
// predict() also returns:
//   seen - the spots it has seen you run to from this claw, e.g. ['up'] (the floor shows an eye
//          there). Running to one when it's sure does nothing to it and costs you (rules.js)

import { createCounterBrain } from './counter.js';
import { DIRECTIONS } from '../engine/directions.js';

export function createCriticBrain({ decay = 0.75, prior = 0.25, from = 0.55 } = {}, rng) {
  const counter = createCounterBrain({ decay, prior }, rng);
  const told = new Set(); // 'left>up'
  let last = null; // what it showed this turn (cleared by learn)

  function reset() {
    counter.reset();
    told.clear();
    last = null;
  }

  function predict() {
    const h = counter.predict();
    last = { ...h, seen: DIRECTIONS.filter((d) => told.has(`${h.guess}>${d}`)) };
    return last;
  }

  function learn(move) {
    const shown = last ?? counter.predict();
    last = null;
    counter.learn(move); // (throws on an unknown move, before anything else changes)
    if (shown.confidence >= from && move !== shown.guess) told.add(`${shown.guess}>${move}`);
  }

  return { predict, learn, reset, memory: counter.memory };
}
