// LEVEL 4 - THE CRITIC
// It counts like the Counter, but it remembers every lie you tell. Each one works once: after
// that an eye marks the spot on the floor. A habit only has 3 lies, and 3 are never enough to
// win, so you have to teach it a new habit mid-fight. Plan and numbers: docs/level-4-plan.md

import { createCriticBrain } from '../brains/critic.js';
import level1 from './level-01.js';

export default {
  id: 4,
  name: 'The Critic',
  tagline: 'It has seen that one.',

  brain: createCriticBrain,
  // decay 0.75 (Act I has 0.8): it lets go of an old habit a little faster, so changing yours is quicker.
  brainParams: { decay: 0.75, prior: 0.25, from: 0.55 },

  // 116 HP: the 3 lies of one habit can do 115.1 damage at the very most.
  hp: { ...level1.hp, boss: 116 },
  // The one new rule: a lie it has already seen costs this (the same as being too slow).
  rules: { ...level1.rules, seen: 11 },
  timing: { ...level1.timing },

  look: 'critic', // a monocle, a heavy lid, an unimpressed mouth (src/render/mask.js)
  // Plum velvet. Brass and bone stay. `paint`: its lids and lips. `metal`: the monocle, a dull old
  // gold (bright brass is only for things you must notice).
  theme: {
    bg: '#351542',
    bgDeep: '#0e0413',
    night: '#050108',
    velvet: '#3f1b4e',
    velvetLight: '#623677',
    velvetDark: '#15061b',
    floor: '#1d0a25',
    paint: '#6d3b86',
    metal: '#93743f',
  },

  intro: ['It remembers every lie.', "Don't repeat yourself."],
  note: [
    'It remembers your lies. An eye on the floor marks a used one.',
    "Go one way until it's sure. Then lie, to a spot with no eye.",
    'No good spot left? Make a new habit, and they all work again.',
  ],

  // The first eye stops the clock, and it can't be missed. With two eyes down, the last way out
  // is the best first step of a new habit: one more lie, and it starts to learn that side.
  tutorial: [
    { text: 'Teach it a habit, like before.' },
    { text: "It's sure. Go another way.", untilSure: true, waitText: "Again. It's learning.", patience: 6 },
    { text: 'See the eye? That lie is used up.', untilSeen: 1, hold: true, must: true },
    { text: 'Now make {free} your new habit.', untilSeen: 2, patience: 14 },
  ],

  coach: 'critic',
};
