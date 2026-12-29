// LEVEL 2 - THE DOUBTER
// It counts like the Counter, but it also remembers where you went when you lied.
// Once it's very sure of your habit it may expect the lie instead: then the lie is to stay.
// Plan and numbers: docs/level-2-plan.md

import { createDoubterBrain } from '../brains/doubter.js';
import level1 from './level-01.js';

export default {
  id: 2,
  name: 'The Doubter',
  tagline: 'It knows you lie.',

  brain: createDoubterBrain,
  // from/to: it starts doubting at 55% sure (the same line as BETRAYAL) and always doubts at 85%.
  brainParams: { decay: 0.8, prior: 0.25, from: 0.55, to: 0.85, lieDecay: 0.9, bluffCut: 0.5 },

  // Same damage, HP and clock as Act I: the brain is the only new thing.
  hp: { ...level1.hp },
  rules: { ...level1.rules },
  timing: { ...level1.timing },

  look: 'doubter', // raised brow, a painted diamond, X marks for your lies (src/render/mask.js)
  // Midnight-blue velvet instead of oxblood. Brass and bone stay.
  theme: {
    bg: '#101a3c',
    bgDeep: '#050916',
    night: '#020409',
    velvet: '#18264f',
    velvetLight: '#2c4079',
    velvetDark: '#060b1e',
    floor: '#0a1029',
  },

  intro: ['It has seen your tricks.', 'Now it expects the lie.'],
  note: [
    "Go one way until it's sure. Then lie: go another way.",
    'After a few lies, it starts to expect them.',
    "When you see EXPECTS A LIE, don't lie. Go your usual way.",
  ],

  // `untilDoubt` waits for the first turn it expects a lie (and is sure). Without a waitText the
  // hint stays quiet while it waits. "{habit}" becomes your habit's direction: "Go LEFT again."
  // (Not "stay": you're back in the middle every turn, so staying still would be too slow.)
  tutorial: [
    { text: 'Teach it a habit, like before.' },
    { text: "It's sure. Lie to it.", untilSure: true, waitText: "Again. It's learning.", patience: 6 },
    { text: 'It expects a lie. Go {habit} again.', untilDoubt: true, patience: 14 },
  ],

  // Which tips the result poster gives (src/ui/coach.js): here, waiting for 80% is the trap.
  coach: 'doubter',
};
