// LEVEL 6 - THE CONDUCTOR
// It learns what you do after each move, so one habit isn't enough: teach it a whole song, then
// play it wrong. New rule: your last spot is closed. Plan and numbers: docs/level-6-plan.md

import { createConductorBrain } from '../brains/conductor.js';
import level1 from './level-01.js';

export default {
  id: 6,
  name: 'The Conductor',
  tagline: 'It hears your song.',

  brain: createConductorBrain,
  brainParams: { decay: 0.85, prior: 0.72 },

  // 110 HP: a song of three wins about 9 fights in 10, but with only a few HP left. (At 100, just
  // following the claw wins two in three, and you never need a song.)
  hp: { ...level1.hp, boss: 110 },
  rules: { ...level1.rules },
  timing: { ...level1.timing },

  // The meter says READY as soon as it's sure. Waiting for 80%, as in the other acts, loses here.
  readyLine: level1.rules.betrayalThreshold,

  look: 'conductor', // a violin with a face, eyes closed: it listens (src/render/mask.js)
  // Each spot has its own note (Hz), so you hear your song. Any order sounds fine: A minor.
  notes: { down: 220, left: 261.63, right: 329.63, up: 440 },
  // Walnut brown, like an orchestra pit. Brass and bone stay. `paint`: the varnish on its mask.
  theme: {
    bg: '#3b2413',
    bgDeep: '#140b05',
    night: '#070302',
    velvet: '#3a2212',
    velvetLight: '#6a472a',
    velvetDark: '#170c05',
    floor: '#21140a',
    paint: '#a85f2b',
  },

  intro: ["It doesn't watch you. It listens.", 'Play it a song. Then play it wrong.'],
  note: [
    "You can't go to the same spot twice in a row.",
    'Make a pattern of three, like LEFT, RIGHT, UP. Repeat it.',
    'At READY TO BETRAY, break the pattern.',
  ],

  // The first fight teaches this song. {next}: the note after your last one. {skip}: the one after that.
  song: ['left', 'right', 'up'],
  tutorial: [
    { text: 'Make a song. Start with LEFT.' },
    { text: 'Your last spot is closed. Go {next}.', untilClosed: true, hold: true, must: true },
    { text: 'Now go {next}.' },
    { text: 'It expects {guess} next. Go {skip}!', untilSure: true, hold: true, must: true, waitText: 'Same song again: {next}.', patience: 7 },
    { text: 'It still knows your song. Go {skip}!', untilSure: true, patience: 3 },
  ],

  coach: 'conductor',
};
