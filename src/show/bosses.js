// The other bosses of Act I: their faces, colours and words. How they think: minds.js. You can face them
// once you've won Act I. They aren't part of the story.
//
//   says(s)    the words under the meter
//   gold(s)    true while a lie works: the free spots get golden edges
//   learned(s) the live help has done its work
//   teach(s)   the live help in the first fight, like in acts.js
//   they       there are two of them

import { BOSSES } from './run.js';
import { LINE } from './shared.js';

const WAYS = { left: 'LEFT', right: 'RIGHT', up: 'UP', down: 'DOWN' };
const SONG = ['left', 'right', 'up']; // the pattern the Conductor's first fight teaches
const nextNote = (s) => SONG[(SONG.indexOf(s.closed) + 1) % SONG.length];

const conductor = {
  key: 'conductor',
  name: 'The Conductor',
  look: 'conductor',
  line: 'It hears your pattern',
  theme: { bg: '#3b2413', bgDeep: '#140b05', night: '#070302', velvet: '#3a2212', velvetLight: '#6a472a', velvetDark: '#170c05', floor: '#21140a', paint: '#a85f2b' },
  intro: ['It doesn’t watch you. It listens.'],
  note: [
    'You can’t go to the same spot twice in a row, and it hides its claw. Play it a pattern, like LEFT, RIGHT, UP, again and again.',
    'Every note it expected makes your lie stronger.',
    'When its claw comes out, it’s sure. Break the pattern!',
  ],
  lost: {
    grab: 'It knew your next note. When its claw comes out, go somewhere else.',
    unsure: 'It didn’t know that note. Repeat the same three spots, in the same order.',
  },
  says: (s) => (s.sure >= LINE ? 'IT KNOWS YOUR PATTERN · BREAK IT' : 'IT LISTENS · PLAY YOUR PATTERN'),
  gold: (s) => s.sure >= LINE,
  learned: (s) => s.lies >= 1,
  teach(s) {
    if (s.lies >= 1 || s.phase !== 'choose') return null;
    if (s.sure >= LINE) return { text: `It’s sure of ${WAYS[s.guess]}. Break the pattern: go somewhere else!`, hold: true };
    return { text: s.closed ? `Your last spot is closed. Go ${WAYS[nextNote(s)]}` : `Start a pattern: go ${WAYS.left}`, hold: true };
  },
};

const actor = {
  key: 'actor',
  name: 'The Actor',
  look: 'actor',
  line: 'It lies back',
  theme: { bg: '#0d3325', bgDeep: '#030f0a', night: '#010503', velvet: '#123a2b', velvetLight: '#24604a', velvetDark: '#04140d', floor: '#08201a', paint: '#2f7a5e' },
  intro: ['You lied to it once.', 'Now it lies to you.'],
  note: [
    'Go where the claw waits until it’s sure of you. Then lie, as before.',
    'After your first lie, it fakes: its claw may be empty. Look at its eyes.',
    'Eyes on the claw: it’s real, so go somewhere else. Eyes on YOU: it’s fake, so walk into it!',
  ],
  lost: { tricked: 'Its eyes were on you, so that claw was fake. Walk into a fake.' },
  says: (s) => (s.watch ? 'REAL OR FAKE? · WATCH ITS EYES' : s.sure >= LINE ? 'IT’S SURE · LIE NOW' : 'NOT SURE YET · GO THERE'),
  gold: (s) => s.sure >= LINE && !s.watch, // golden edges would give the fake away
  learned: (s) => s.caught >= 1,
  teach(s) {
    if (s.caught >= 1 || s.phase !== 'choose') return null;
    const where = WAYS[s.guess];
    if (s.fake) return { text: 'Its eyes are on YOU: the claw is fake. Walk into it!', hold: true };
    if (s.watch) return { text: 'Its eyes are on the claw: it’s real. Go somewhere else!', hold: true };
    if (s.sure >= LINE && s.pot >= 2) return { text: `It’s sure of ${where}. Lie: go somewhere else!`, hold: true };
    return { text: `Go where the claw waits: ${where}`, hold: true };
  },
};

const twins = {
  key: 'twins',
  name: 'The Twins',
  look: 'twins',
  line: 'Two claws',
  they: true,
  theme: { bg: '#4f2435', bgDeep: '#1f0c15', night: '#0f050a', velvet: '#502438', velvetLight: '#8a4a62', velvetDark: '#1f0b15', floor: '#3a1a28', paint: '#a4506c', metal: '#a08a58' },
  intro: ['One knows your habit. One saw your last move.'],
  note: [
    'While both claws wait at one spot, nothing hurts them. Go there until it says STEP AWAY.',
    'Step away once. Now the claws split.',
    'Go where neither claw is, and they crash into each other.',
  ],
  angry: ['THEY GET FASTER', 'THEY’RE FURIOUS'],
  last: ['ONE LAST BLOW', 'Go where the claw is not'],
  lost: {
    grab: 'They hit you too often. When it says STEP AWAY, go somewhere else, and then dodge both.',
    unsure: 'They weren’t sure of you. Go to a claw until they are.',
    split: 'You stepped away too often. First go to one spot until it says STEP AWAY.',
  },
  says: (s) => (s.agree ? (s.ready ? 'STEP AWAY ONCE' : 'THEY AGREE · GO THERE') : s.sure >= LINE ? 'THEY SPLIT · DODGE BOTH' : 'NOT SURE · GO TO A CLAW'),
  gold: (s) => (s.agree ? s.ready : s.sure >= LINE),
  learned: (s) => s.crashes >= 1,
  teach(s) {
    if (s.crashes >= 1 || s.phase !== 'choose') return null;
    const where = WAYS[s.guess];
    if (s.agree) return { text: s.ready ? 'Now step away once: go anywhere else' : `Both claws wait at one spot. Go there: ${where}`, hold: true };
    if (s.sure >= LINE) return { text: 'They split! Go where neither claw is', hold: true };
    return { text: `They aren’t sure any more. Go back to ${where}`, hold: true };
  },
};

const all = { conductor, actor, twins };
export const bosses = BOSSES.map((id) => ({ boss: id, ...all[id] }));
export const getBoss = (id) => bosses.find((b) => b.boss === id) ?? null;
