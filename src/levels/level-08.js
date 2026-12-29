// LEVEL 8 - THE TWINS
// Two masks, two claws. Tragedy guesses your habit, Comedy your last move. Hold a habit until both
// are on it, step away to split them, then go where neither claw is: they crash into each other.
// Plan and numbers: docs/level-8-plan.md

import { createTwinsBrain } from '../brains/twins.js';
import level1 from './level-01.js';

export default {
  id: 8,
  name: 'The Twins',
  tagline: 'They disagree about you.',

  brain: createTwinsBrain,
  brainParams: { decay: 0.88, prior: 0.4, lastDecay: 0.2, lastPrior: 0.2 },

  twins: true, // two masks on stage, and words like THEY and CRASH

  // 145 HP, one bar for both. At 140, two fixed rhythms (played without looking) could win too.
  hp: { ...level1.hp, boss: 145 },
  rules: { ...level1.rules },
  timing: { ...level1.timing },

  // When to split them: about 5 repeats (it shows 77% or more). Once they disagree, any turn over
  // the BETRAYAL line is READY. A split before 75% can't win: the dance is too short.
  readyLine: 0.765,

  look: 'twins', // a sad mask and a happy one (src/render/mask.js)
  // Dusky rose velvet. Brass and bone stay. `paint`: Tragedy's tears, Comedy's curls and the ribbon
  // that ties them together. `metal`: the eyelets it goes through.
  theme: {
    bg: '#4f2435',
    bgDeep: '#1f0c15',
    night: '#0f050a',
    velvet: '#502438',
    velvetLight: '#8a4a62',
    velvetDark: '#1f0b15',
    floor: '#3a1a28',
    paint: '#a4506c',
    metal: '#a08a58',
  },

  intro: ['One knows your habit.', 'One saw your last move.', 'Make them argue.'],
  note: [
    'One mask guesses your habit. One guesses your last move.',
    'Go one way until you see STEP AWAY. Then go another way.',
    'Now the claws split. Go where neither claw is, and they crash.',
  ],

  // untilSplit: both claws are on one spot, and it's time to step away. untilCrash: they disagree and
  // both are sure (see src/ui/tutorial.js).
  tutorial: [
    { text: 'Go LEFT, again and again.' },
    { text: 'Both are sure. Step away!', untilSplit: true, hold: true, must: true, waitText: 'Again: {guess}.', patience: 8 },
    { text: 'They disagree. Go {free}!', untilCrash: true, hold: true, must: true, waitText: 'Step away from {guess}.', patience: 8 },
    { text: 'Again: hold 5 times, split, crash!' },
  ],

  coach: 'twins',
};
