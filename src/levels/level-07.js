// LEVEL 7 - THE PROMPTER
// It guesses where you'll go and when: in the first half of the clock (early) or the second (late).
// Its claw only gets you if both are right, so there are two ways to lie. Plan and numbers:
// docs/level-7-plan.md

import { createPrompterBrain } from '../brains/prompter.js';
import level1 from './level-01.js';

export default {
  id: 7,
  name: 'The Prompter',
  tagline: 'It knows your cue.',

  brain: createPrompterBrain,
  brainParams: { decay: 0.8, prior: 0.25, timeDecay: 0.9, timePrior: 0.75 },

  // 125 HP: taking turns (place, then time) wins with a few HP left. At 120, lying only about the
  // place could win too.
  hp: { ...level1.hp, boss: 125 },
  rules: { ...level1.rules },
  timing: { ...level1.timing },

  // READY as soon as it's sure, as in Act VI: it never gets near 80%.
  readyLine: level1.rules.betrayalThreshold,

  look: 'prompter', // a clock for an eye, and a hand to whisper behind (src/render/mask.js)
  // Deep teal, like a stage lit by one small lamp. Brass and bone stay. `paint`: the hand on its
  // cheek. `metal`: the rim of its clock.
  theme: {
    bg: '#0f3a3f',
    bgDeep: '#041215',
    night: '#010709',
    velvet: '#10393e',
    velvetLight: '#2f6a6d',
    velvetDark: '#04161a',
    floor: '#0a2428',
    paint: '#3f8c8d',
    metal: '#a08a58',
  },

  intro: ['It knows where you go. And when.', 'Be early. Then be late.'],
  note: [
    'It guesses where you go, and when: before or after the tick.',
    "Do the same move at the same time until it's sure.",
    'Then change one thing: first the place, next time the time.',
  ],

  // `time`: 'same' = lie at the time it expects, 'other' = lie about the time. The clock stops in
  // that half (see src/ui/tutorial.js). `wait` shows until the tick if that half is the late one.
  tutorial: [
    { text: 'Go LEFT, straight away.' },
    { text: "It's sure. Go another way!", untilSure: true, time: 'same', must: true, waitText: 'Again: {guess}, {when}.', wait: "It's sure. Wait for the tick." },
    {
      text: 'Now go {guess}!',
      textEarly: 'It expects LATE. Go {guess} now!',
      wait: 'It expects EARLY. Wait for the tick.',
      untilSure: true,
      time: 'other',
      must: true,
      waitText: 'Win it back: {guess}, {when}.',
      patience: 7,
    },
    { text: 'Take turns: place, then time.' },
  ],

  coach: 'prompter',
};
