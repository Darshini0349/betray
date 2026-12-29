// LEVEL 3 - THE ACTOR
// It counts like the Counter, but it also learns WHEN you run (the pin on the meter).
// From the pin on, the claw may be a fake: then the only safe place is into the claw.
// Its eyes give it away. Plan and numbers: docs/level-3-plan.md

import { createActorBrain } from '../brains/actor.js';
import level1 from './level-01.js';

export default {
  id: 3,
  name: 'The Actor',
  tagline: 'It lies back.',

  brain: createActorBrain,
  // from: a "run" only counts once it's sure (the BETRAYAL line). It fakes 3 times in 4 at the pin.
  brainParams: { decay: 0.8, prior: 0.25, from: 0.55, pull: 0.5, margin: 0.01, chance: 0.75 },

  // 130 HP, so a good fight sees about two fakes instead of one. Your HP and the clock are Act I's.
  hp: { ...level1.hp, boss: 130 },
  // The one new rule: running from a fake costs this (the same as being too slow).
  rules: { ...level1.rules, tricked: 11 },
  timing: { ...level1.timing },

  look: 'actor', // eyes that show a fake: they look at the claw, or straight at you (src/render/mask.js)
  clawShadow: true, // a real claw casts a shadow on its spot; a fake one doesn't
  // Bottle-green velvet. Brass and bone stay. `paint` is the greasepaint on its mask.
  theme: {
    bg: '#0d3325',
    bgDeep: '#030f0a',
    night: '#010503',
    velvet: '#123a2b',
    velvetLight: '#24604a',
    velvetDark: '#04140d',
    floor: '#08201a',
    paint: '#2f7a5e',
  },

  intro: ['It knows when you run.', "Now it's acting."],
  note: [
    "Go one way until it's sure. Then lie: go another way.",
    'It learns when you lie. Then it fakes: its claw is empty.',
    "If its eyes look at you, it's a fake. Go into the claw!",
  ],

  // The last step stops the clock on the first fake, and it can't be missed (see src/ui/tutorial.js).
  tutorial: [
    { text: 'Teach it a habit, like before.' },
    { text: "It's sure. Go another way.", untilSure: true, waitText: "Again. It's learning.", patience: 6 },
    { text: 'See the pin? It knows when you run.', untilPin: true },
    { text: 'Its eyes are on you. Go {habit}!', untilFake: true, hold: true, must: true },
  ],

  coach: 'actor',
};
