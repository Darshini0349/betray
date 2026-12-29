// THE TWINS: two masks, two guesses. Tragedy never lets go of the past, so it guesses your habit.
// Comedy lives in the moment, so it guesses your last move.
//
//   Tragedy: the Counter with a longer memory        (decay 0.88, prior 0.4)
//   Comedy:  the Counter with almost no memory       (lastDecay 0.2, lastPrior 0.2)
//
// With so little memory Comedy's guess is always your last move, and it is always sure (59 to 71%)
// once you've moved. The same move over and over gives Tragedy 25, 54, 66, 72, 76, 78, 80%.
//
// Same factory shape as every brain: (params, rng) -> { predict, learn, reset, memory }.
// The usual guess and confidence are Tragedy's; predict() also returns `second`, Comedy's
// { guess, confidence }. memory() is Tragedy's: Comedy only knows your last move.

import { createCounterBrain } from './counter.js';

export function createTwinsBrain({ decay = 0.88, prior = 0.4, lastDecay = 0.2, lastPrior = 0.2 } = {}, rng) {
  const tragedy = createCounterBrain({ decay, prior }, rng);
  const comedy = createCounterBrain({ decay: lastDecay, prior: lastPrior }, rng);

  return {
    predict() {
      const first = tragedy.predict();
      const { guess, confidence } = comedy.predict();
      return { ...first, second: { guess, confidence } };
    },
    learn(move) {
      tragedy.learn(move);
      comedy.learn(move);
    },
    reset() {
      tragedy.reset();
      comedy.reset();
    },
    memory: () => tragedy.memory(),
  };
}
