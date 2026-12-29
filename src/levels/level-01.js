// LEVEL 1 - THE COUNTER
// A level is just this object. The engine reads the numbers, the brain does the thinking,
// the renderer reads `look` and `theme`, the fight screen reads `intro` and `tutorial`.

import { createCounterBrain } from '../brains/counter.js';

export default {
  id: 1,
  name: 'The Counter',
  tagline: 'It only counts.',

  brain: createCounterBrain,
  brainParams: { decay: 0.8, prior: 0.25 },

  hp: { player: 100, boss: 100 },

  rules: {
    readBase: 1, // boss guessed right: you lose readBase + readScale * (1 - c)
    readScale: 10,
    betrayalThreshold: 0.55, // boss wrong and c >= this: BETRAYAL
    betrayalScale: 65, // boss loses betrayalScale * c ^ betrayalPower
    betrayalPower: 3,
    unfooled: 6, // boss wrong but unsure: you lose this
    timeout: 11, // too slow: you lose this, boss learns nothing
  },

  timing: {
    start: 2.0, // seconds to dodge on turn 1
    min: 1.2, // never less than this
    shrinkPerTurn: 0.05,
  },

  look: 'porcelain-mask',
  coach: 'counter', // which tips the result poster gives (src/ui/coach.js)
  // Colour overrides on top of src/theme.js. Level 1 uses the default oxblood palette.
  theme: {},

  intro: ['It counts every step you take.', 'Teach it a habit. Then break it.'],
  // How to play it, in simple words, on the card before the act (src/ui/actNote.js).
  note: [
    "{move} to dodge. It guesses where you'll go.",
    'Go the same way a few times. It hits you a little, but it gets sure.',
    'At READY TO BETRAY, go another way. That lie hurts the boss.',
  ],

  // One short hint per turn on the first fight. `untilSure` waits until the boss is confident.
  tutorial: [
    { text: 'Dodge left.' },
    { text: "Again. It's learning." },
    { text: "Now it's sure. Go another way.", untilSure: true, waitText: "Again. It's learning." },
  ],
};
