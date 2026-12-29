// LEVEL 5 - THE DIRECTOR
// It watched every act: it remembers your lies (the Critic) and fakes its claw (the Actor), so
// you read the floor and its eyes at the same time. From the pin on, waiting in a real claw
// hurts too. Made to be very hard. Plan and numbers: docs/level-5-plan.md

import { createDirectorBrain } from '../brains/director.js';
import level1 from './level-01.js';

export default {
  id: 5,
  name: 'The Director',
  tagline: 'It watched every act.',

  brain: createDirectorBrain,
  // The Critic's counting, the Actor's pin. From the pin on it fakes every second claw, until
  // you've caught two on that side.
  brainParams: { decay: 0.75, prior: 0.25, from: 0.55, pull: 0.5, margin: 0.01, chance: 0.5, perSide: 2 },

  // 180 HP: even perfect play loses about 3 fights in 10. (At 170 it's 2 in 10.)
  hp: { ...level1.hp, boss: 180 },
  // seen: a used-up lie, as in Act IV. tricked: running from a fake costs more than in Act III.
  // bite (new): from the pin on, a real claw costs this instead of its usual 3 or 4.
  rules: { ...level1.rules, seen: 11, tricked: 18, bite: 11 },
  timing: { ...level1.timing },

  look: 'director', // sewn together from the four masks before it, with eyes that tell (src/render/mask.js)
  clawShadow: true, // a real claw casts a shadow on its spot; a fake one doesn't
  // Charcoal velvet. Brass and bone stay. The patches are the colours of Acts II, IV and III.
  // `metal`: the monocle and the thread, a dull old gold (bright brass is only for things you must notice).
  theme: {
    bg: '#2b2b31',
    bgDeep: '#0b0b0e',
    night: '#040405',
    velvet: '#2a2a30',
    velvetLight: '#4b4b55',
    velvetDark: '#0d0d10',
    floor: '#17171b',
    metal: '#a3834a',
    patchBlue: '#34539f',
    patchPlum: '#6d3b86',
    patchGreen: '#2f7a5e',
  },

  intro: ['It watched every act.', 'It knows all of it.'],
  note: [
    'It remembers your lies, and it fakes too. Watch its eyes.',
    "Eyes on you? It's a fake. Go into the claw.",
    "Eyes not on you? It's real. Go to a spot with no eye on it.",
  ],

  // Fewer hints than before: you know the signs. The one new thing stops the clock.
  tutorial: [
    { text: 'Teach it a habit, like before.' },
    { text: "It's sure. Go another way.", untilSure: true, waitText: "Again. It's learning.", patience: 6 },
    { text: 'Red nails hit harder. Watch its eyes.', untilWatch: true, hold: true, must: true },
  ],

  coach: 'director',
};
