// LEVEL 9 - THE UNDERSTUDY
// It wears the masks you already broke, one at a time, and thinks like each of them. A lie that
// lands makes the mask fall, and the next one goes on. They all share one memory, so the skill is
// planning for the next mask. Plan and numbers: docs/level-9-plan.md

import { createUnderstudyBrain } from '../brains/understudy.js';
import level1 from './level-01.js';
import level2 from './level-02.js';
import level3 from './level-03.js';
import level4 from './level-04.js';
import level6 from './level-06.js';
import level7 from './level-07.js';

const sure = level1.rules.betrayalThreshold;

export default {
  id: 9,
  name: 'The Understudy',
  tagline: "It knows everyone's part.",

  brain: createUnderstudyBrain,
  brainParams: {},

  // Each mask takes its name, face, paint and notes from its own act.
  //   remind: the line under its name, in a few words.  readyLine: as below, for this mask only.
  masks: {
    counter: { from: level1, remind: 'Repeat, then lie.' },
    doubter: { from: level2, remind: "Expects a lie? Don't." },
    actor: { from: level3, remind: 'Watch its eyes.' },
    prompter: { from: level7, remind: 'Lie early or late.', readyLine: sure },
    conductor: { from: level6, remind: 'Your last spot is closed.', readyLine: sure },
    critic: { from: level4, remind: 'No old lies.' },
  },

  // 220 HP: someone who plans for the next mask wins with a few HP left. Someone who knows every
  // mask but doesn't plan wins about 1 in 3.
  hp: { ...level1.hp, boss: 220 },
  rules: { ...level1.rules, tricked: 11, seen: 11 },
  timing: { ...level1.timing },

  // READY after 3 repeats or so (78%). Waiting for 80%, as in Act I, costs too much here.
  readyLine: 0.74,

  look: 'understudy', // its own face: plain paper, pencil marks (src/render/mask.js)
  // Moss green velvet. Brass and bone stay.
  theme: {
    bg: '#2f3619',
    bgDeep: '#12150a',
    night: '#070903',
    velvet: '#303818',
    velvetLight: '#6b7738',
    velvetDark: '#141809',
    floor: '#252b13',
  },

  intro: ["It knows everyone's part.", 'It has been watching you', 'from the wings.'],
  note: [
    'It wears the old masks, one at a time, with their old rules.',
    'One good lie, and the mask falls. NEXT shows who comes after.',
    'It remembers every lie. Save a new one for the Critic.',
  ],
  winLine: 'IT HAS YOUR FACE', // when the last mask falls (src/render/fightView.js)

  // untilSwap: the first turn of its second mask. untilSeen: the Critic knows one of your lies
  // (see src/ui/tutorial.js).
  tutorial: [
    { text: 'Repeat one way. Go LEFT.' },
    { text: "It's sure. Lie, and the mask falls!", untilSure: true, hold: true, must: true, waitText: 'Again: {guess}.' },
    { text: 'New rule: {remind}', untilSwap: true, hold: true, must: true },
    { text: 'It saw your old lies. Go {free}!', untilSeen: 1, hold: true, must: true },
  ],

  coach: 'understudy',
};
