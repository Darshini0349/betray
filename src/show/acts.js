// The three acts: their names, colours, words, rules and stage. One boss through all of them.
//
// teach(state, touch) -> { text, hold } | null: the live help in your first try at an act.
//   hold: time stands still until you do it.

import { createClaw, SPOTS } from './claw.js';
import { createChase, WAYS } from './chase.js';
import { createMirror, MIRRORS } from './mirror.js';
import { createClawView } from './clawView.js';
import { createChaseView } from './chaseView.js';
import { createMirrorView } from './mirrorView.js';
import { LINE } from './shared.js';
import { getBoss } from './bosses.js';
import { HARDER } from './run.js';
import { TWISTS, twistNames, twistsOf } from './twists.js';

const CLAW_WAYS = { left: 'LEFT', right: 'RIGHT', up: 'UP', down: 'DOWN' };
const CHASE_WAYS = { left: 'LEFT', right: 'RIGHT', up: 'JUMP' };
const MIRROR_WAYS = { left: 'LEFT', up: 'MIDDLE', right: 'RIGHT' };

const claw = {
  id: 1,
  key: 'claw',
  name: 'The Claw',
  ways: CLAW_WAYS,
  options: SPOTS,
  theme: {},
  line: 'It learns what you always do',
  intro: ['It learns what you always do.', 'So lie to it.'],
  note: [
    '{move} to go where the claw waits. It hits you at once, but only a little, and your lie gets stronger.',
    'When it’s sure of you, go somewhere else. It grabs nothing, and that hurts it.',
    'Lie too soon, or wait too long, and it hurts a lot more.',
  ],
  start: ({ slow, harm }) => createClaw({ slow, harm }),
  view: createClawView,
  angry: ['IT GETS FASTER', 'IT’S FURIOUS'],
  last: ['ONE LAST BLOW', 'Go where the claw is not'],
  lost: {
    grab: 'It hit you too often. When it’s sure of you, go somewhere else.',
    unsure: 'You lied too soon. Wait until it’s sure of you.',
    slow: 'You waited too long. Any move is better than none.',
    last: 'So close! Look where the claw is, then go somewhere else.',
  },
  help: (touch) => (touch ? 'Tap or swipe to a spot.' : 'Arrow keys or WASD, or click a spot.'),
  teach(s) {
    if (s.lies >= 1) return null;
    const where = CLAW_WAYS[s.guess];
    if (s.phase === 'choose') {
      if (s.sure >= LINE && s.pot >= 2) return { text: `Now it’s sure of ${where}. Lie: go somewhere else!`, hold: true };
      return { text: s.pot > 1 ? `It learns you. Go there again: ${where}` : `Go where the claw waits: ${where}`, hold: true };
    }
    return null;
  },
};

const chase = {
  id: 2,
  key: 'chase',
  name: 'The Chase',
  line: 'One claw',
  ways: CHASE_WAYS,
  options: WAYS,
  theme: {
    bg: '#14254a',
    bgDeep: '#050a16',
    night: '#02050c',
    velvet: '#1a2b50',
    velvetLight: '#3a5688',
    velvetDark: '#081022',
    floor: '#101c36',
    light: '#cfe0ff',
    ink: '#070d1c',
    blood: '#e23a52',
    pulse: '#7a0f28',
  },
  intro: ['It broke, and it ran.', 'Don’t let it get away.'],
  note: [
    'Chimneys come at you. {move}: left, right, or up to jump.',
    'It throws its claw at the way it expects. Go there at the last moment and you slip under it: a close call.',
    'When it’s sure of you, go another way. Its claw gets stuck, and you catch up.',
  ],
  start: (how) => createChase(how),
  tense: (s) => s.phase === 'come' && !s.way && !s.closed && s.sure >= LINE, // the music: a lie works now (never with a closed way)
  view: createChaseView,
  angry: ['IT FLIES FASTER', 'THE STORM IS HERE'],
  last: ['YOU CAUGHT UP', 'Jump at it when the ring turns gold'],
  lost: {
    crash: 'You ran into a chimney. Always choose: left, right or jump.',
    early: 'You turned too early, into its claw. Wait for the gold ring.',
    closed: 'That way was closed. When you see the sign, slip under a claw.',
    late: 'So close! Jump when the ring turns gold.',
  },
  help: (touch) => (touch ? 'Swipe left, right, or up to jump.' : 'Left, right, or up to jump.'),
  teach(s) {
    if (s.lies >= 1 || s.phase !== 'come' || s.way) return null;
    const where = CHASE_WAYS[s.guess];
    const left = s.clock - s.t;
    const free = WAYS.filter((w) => !s.claws.includes(w) && w !== s.closed);
    if (s.sure >= LINE && s.pot >= 2 && free.length) return { text: free.length > 1 ? `It’s sure of ${where}. Go another way!` : `It’s sure of ${where}. Only ${CHASE_WAYS[free[0]]} is free!`, hold: left <= s.clock * 0.45 };
    if (left <= s.window * 0.75) return { text: `NOW! ${where}!`, hold: true };
    return { text: `It thinks ${where}. Wait…`, hold: false };
  },
};

const mirror = {
  id: 3,
  key: 'mirror',
  name: 'The Mirror',
  line: 'Clear glass',
  ways: MIRROR_WAYS,
  options: MIRRORS,
  theme: {
    bg: '#12312c',
    bgDeep: '#04100e',
    night: '#010605',
    velvet: '#163a34',
    velvetLight: '#3c7a6e',
    velvetDark: '#071a17',
    floor: '#0b2420',
    light: '#dcfff4',
    ink: '#06120f',
    blood: '#e23a52',
    pulse: '#6e1024',
  },
  intro: ['Its mask fell off. It has your face.', 'And now the claw is yours.'],
  note: [
    '{hold} an empty mirror. It believes you’ll strike there, and your claw gets stronger.',
    'Then {slide} to the mirror it hides in, and let go before it notices.',
    'Don’t hold too long: the glass breaks.',
  ],
  start: (how) => createMirror(how),
  tense: (s) => s.phase === 'hold' && Boolean(s.warned), // the music: THE GLASS IS BREAKING, strike now
  view: createMirrorView,
  holds: true,
  angry: ['IT MAKES A FALSE YOU', 'ONLY THE REAL ONE IS CRACKED'],
  last: ['WHERE WOULD YOU RUN?', 'It runs where you ran the most. Strike there'],
  lost: {
    missed: 'It wasn’t there. Strike only when it stands still.',
    dark: 'It wasn’t there. Your claw lights the glass: look, then strike.',
    fake: 'That was a false one. The real one has a crack in its face.',
    burst: 'You held too long. Let go when the glass starts to crack.',
    slow: 'You waited too long. Hold a mirror to start.',
    wrong: 'So close! It runs where you ran the most.',
  },
  help: (touch) => (touch ? 'Press a mirror, slide to another, let go to strike.' : 'Hold an arrow, press another to move, let go to strike.'),
  teach(s, touch) {
    if (s.lies >= 1) return null;
    const empty = MIRRORS.find((m) => m !== s.at);
    if (s.phase === 'wait') return { text: `${touch ? 'Press and hold' : 'Hold'} an empty mirror: ${MIRROR_WAYS[empty]}`, hold: true };
    if (s.phase !== 'hold') return null;
    if (s.aim === s.at && s.known !== s.aim) return { text: 'LET GO! Strike!', hold: s.held > 0.5 };
    if (s.pot < 3) return { text: 'Keep holding. It believes you…', hold: false };
    if (s.trading > 0 || s.trades > 0) return { text: 'Follow it. The mirrors change places…', hold: false };
    return { text: `${touch ? 'Slide to' : 'Now press'} ${MIRROR_WAYS[s.at]}, where it hides!`, hold: s.leaping <= 0 };
  },
};

export const acts = [claw, chase, mirror];
export const getAct = (id) => acts.find((a) => a.id === id) ?? null;

const FIGHT = ['', 'I', 'II', 'III'];

// Act I against another boss: the same stage and rules, with its own mind, face and words.
// rank 2 and 3: the same boss with special rules (twists.js), and they come first in the note.
export function actAgainst(id, { rank = 1 } = {}) {
  const boss = getBoss(id);
  if (!boss) return null;
  const twists = twistsOf(id, rank);
  const act = { ...claw, ...boss, lost: { ...claw.lost, ...boss.lost } };
  if (!twists.length) return { ...act, start: ({ slow, harm }) => createClaw({ slow, harm, boss: id }) };
  return { ...harder(act, rank, twists), start: ({ slow, harm }) => createClaw({ slow, harm, boss: id, twists }) };
}

function harder(act, rank, twists) {
  const rules = twists.map((t) => TWISTS[t].note(act.they));
  return {
    ...act,
    kicker: `FIGHT ${FIGHT[rank]}`,
    full: `${act.name}, fight ${FIGHT[rank]}`,
    twists,
    intro: [`${twistNames(twists)}.`],
    note: [...rules, ...act.note.slice(rules.length)],
  };
}

// Fights II and III of an act of the story (run.js, HARDER).
export function actAgain(id, { rank = 1 } = {}) {
  const act = getAct(id);
  const twists = twistsOf(act.key, rank);
  return twists.length ? { ...harder(act, rank, twists), start: (how) => act.start({ ...how, twists }) } : act;
}

// Who a fight in run.bosses is against: a boss of Act I, or an act of the story.
export const foeOf = (id) => getBoss(id) ?? getAct(HARDER[id]);

// The daily challenge (daily.js): any fight of the three acts, with one special rule. It's the same for everyone:
// no help, no extra weight, and it doesn't know you yet. Only the Mirror's last question is about your ways.
export function actOfDay({ act: id = 1, boss, twists, seed }) {
  const act = getBoss(boss) ? actAgainst(boss) : getAct(id);
  const start = {
    1: ({ slow }) => createClaw({ slow, seed, boss, twists }),
    2: ({ slow }) => createChase({ slow, seed, twists }),
    3: ({ slow, habits }) => createMirror({ slow, seed, twists, habits, same: true }),
  }[id];
  return {
    ...act,
    kicker: 'DAILY CHALLENGE',
    twists,
    intro: [`${twistNames(twists)}.`],
    note: [...twists.map((t) => TWISTS[t].note(act.they)), ...act.note],
    start,
  };
}

// A fight of ONE LIFE (oneLife.js): any fight, with the health you have left and the special rules it came with.
// There is no note before it, only big words: who it is, and the new rule.
export function actOfLife({ n, act: id, boss, twists, seed, carry }) {
  const act = getBoss(boss) ? actAgainst(boss) : getAct(id);
  const start = {
    1: ({ slow, harm }) => createClaw({ slow, harm, seed, boss, twists, carry }),
    2: (how) => createChase({ ...how, seed, twists, carry }),
    3: (how) => createMirror({ ...how, seed, twists, carry }),
  }[id];
  const [rule] = twists;
  return {
    ...act,
    kicker: `ONE LIFE · FIGHT ${n}`,
    full: `${act.name}, fight ${n} of One Life`,
    twists,
    start,
    words: twists.length === 1 ? `${TWISTS[rule].name}. ${TWISTS[rule].line(act.they)}` : twists.length ? twistNames(twists) : `${act.line}.`,
  };
}

// The note's words for this device.
export function noteFor(act, touch) {
  const words = { move: touch ? 'Swipe' : 'Press an arrow key', hold: touch ? 'Press and hold' : 'Hold an arrow key to point at', slide: touch ? 'slide' : 'press the arrow' };
  return act.note.map((line) => line.replace(/\{(\w+)\}/g, (_, k) => words[k]));
}
