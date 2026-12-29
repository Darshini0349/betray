// LEVEL 10 - YOU
// The last act. Under the Understudy's last mask was your own face, so now you fight yourself: first
// it guesses you, then you get the claw and it tells your own lies back to you, in the same order.
// The skill is knowing your own lies. Plan and numbers: docs/level-10-plan.md

import { createYouBrain } from '../brains/you.js';
import level1 from './level-01.js';

export default {
  id: 10,
  name: 'You',
  tagline: 'It lies like you do.',

  brain: createYouBrain,
  // rounds: how many lies you tell, and get back, in each round (the last number goes on)
  // chance: how often it lies once the meter is where you lied
  brainParams: { decay: 0.8, prior: 0.25, chance: 0.5, rounds: [1, 2, 3], mirrorFrom: 3 },

  // Two scenes: `role` 'run' (it has the claw) and 'claw' (you do). `title` and `card` show while the
  // clock waits for the change; `name` and `line` stay in the hint's place (src/render/scenes.js).
  scenes: {
    run: { title: 'IT HAS THE CLAW', card: 'TELL IT {lies}', name: 'ITS CLAW', line: 'Tell it lie {k} of {n}.' },
    claw: { title: 'THE CLAW IS YOURS', card: 'STRIKE WHERE IT GOES', name: 'YOUR CLAW', line: 'It will tell your lie {k} of {n}.' },
    mirrored: { title: "IT'S YOUR REFLECTION", card: 'LEFT IS RIGHT', name: 'LEFT IS RIGHT', line: 'It will tell your lie {k} of {n}.' },
  },

  // 320 HP: someone who remembers their lies wins in round 3, with the claw in their hand.
  hp: { ...level1.hp, boss: 320 },
  rules: {
    ...level1.rules,
    seen: 11, // a lie you already told this round
    early: 11, // your claw: you struck its lie before it told it
    // (your claw, and it fools you: you lose what a betrayal costs it, betrayalScale * c ^ betrayalPower)
  },
  timing: { ...level1.timing },
  presentation: { swap: 1.4 }, // seconds the clock waits when the claw changes hands

  // Lying a little early leaves you more health for the scene with the claw.
  readyLine: 0.65,

  look: 'you', // your own round head (src/render/mask.js)
  // The only act without a colour: black cloth, a cold light. Bone, brass and red stay.
  theme: {
    bg: '#191919',
    bgDeep: '#0a0a0a',
    night: '#000000',
    velvet: '#1c1c1c',
    velvetLight: '#4a4a4a',
    velvetDark: '#070707',
    floor: '#121212',
    light: '#f4f1ea',
  },

  intro: ['It has your face.', 'Every lie you tell,', 'it tells you back.'],
  note: [
    'First it has the claw. Go one way, then lie. Remember your lies!',
    'Then the claw is yours. Strike where it keeps going.',
    'If it smiles, it tells your lies back, in order. Strike there.',
  ],
  winLine: 'YOU KNEW YOU',
  loseLine: 'YOU FOOLED YOU',
  ending: true, // a short last scene after the first bow (src/ui/endingScreen.js)

  // Each new idea stops the clock the first time: the claw, its lie, the eye, the mirror.
  tutorial: [
    { text: 'Teach it a habit, like before.' },
    { text: "It's sure. Lie, and remember it!", untilSure: true, waitText: 'Again: {guess}.', patience: 8 },
    { text: 'Now strike. It repeats you: {guess}.', untilClaw: true, hold: true, must: true },
    { text: "It smiles: it's lying! Strike {lie}.", untilLying: true, hold: true, must: true },
    { text: 'That lie is used up. Go {free}!', untilSeen: 1, hold: true, must: true },
    { text: 'Left is right now. In its lies too.', untilMirror: true, hold: true, must: true },
  ],

  coach: 'you',
};
