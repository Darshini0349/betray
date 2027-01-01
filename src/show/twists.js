// SPECIAL RULES that make a fight harder. Fights II and III have them, and the daily challenge.
// A twist changes what you have to do, not only how fast. You can always see it, and the boss still never
// knows your move before you make it. What a twist does in a fight: claw.js (the numbers are here),
// minds.js (the second claw), chase.js (Act II: pair and gap) and mirror.js (Act III: dark and swap).
//
//   name   on the cards     line   in one sentence     note   the first line of HOW TO PLAY

export const TWIST = {
  heal: [1, 8], // thirsty: health it gets back when it hits you, and when you make a real mistake
  // (3 for every hit made it impossible, even for a perfect player: dev/rankBots.mjs)
  swift: 0.8, // x the time to choose
  glass: 1.5, // x everything that hurts, on both sides
};

// GLASS and THIRSTY on the roofs and in the mirrors, for createCore (shared.js). There every hit is a real mistake.
// (In Act I a hit can be part of your plan: claw.js weighs them itself.)
export const strainOf = (twists) => ({ glass: twists.includes('glass') ? TWIST.glass : 1, thirst: twists.includes('thirsty') ? TWIST.heal[1] : 0 });

const it = (they) => (they ? 'they' : 'it');

export const TWISTS = {
  guard: {
    name: 'SECOND CLAW',
    line: () => 'When it’s sure, a second claw guards another spot.',
    note: () => 'When it’s sure, a second claw comes out. Lie where neither claw is.',
  },
  blind: {
    name: 'NO METER',
    line: () => 'It hides how sure it is. Watch its smile.',
    note: () => 'It hides how sure it is. Watch its face: when it smiles, it’s sure of you.',
  },
  thirsty: {
    name: 'THIRSTY',
    line: (they) => `Every time ${it(they)} hit${they ? '' : 's'} you, ${it(they)} heal${they ? '' : 's'} a little.`,
    note: (they) => `Every time ${it(they)} hit${they ? '' : 's'} you, ${it(they)} heal${they ? '' : 's'}. A mistake heals ${they ? 'them' : 'it'} a lot.`,
  },
  swift: {
    name: 'FAST HANDS',
    line: () => 'You have much less time to choose.',
    note: () => 'You have much less time to choose.',
  },
  glass: {
    name: 'GLASS',
    line: (they) => `Everything hurts more: you, and ${they ? 'them' : 'it'}.`,
    note: (they) => `Everything hurts more: you, and ${they ? 'them' : 'it'}.`,
  },
  // Act II
  pair: {
    name: 'TWO CLAWS',
    line: () => 'When it’s sure, only one way is free.',
    note: () => 'When it’s sure of you, it throws two claws. Only one way is free: take it.',
  },
  gap: {
    name: 'BROKEN ROOF',
    line: () => 'Way closed? Slip under a claw.',
    note: () => 'Is a way closed? Then don’t lie: go under a claw at the last moment.',
  },
  // Act III
  dark: {
    name: 'DARK GLASS',
    line: () => 'You only see it when it leaps.',
    note: () => 'Raise your claw and the glass goes dark. You only see it when it leaps, and where you point.',
  },
  swap: {
    name: 'MOVING MIRRORS',
    line: () => 'After a leap, mirrors change places.',
    note: () => 'After a leap, two mirrors change places, once or twice. Follow the right one with your eyes.',
  },
};

// Which ones make sense for whom. (The Conductor's claw already shows that it's sure, so hiding the
// meter would change nothing. The Twins have two claws, and the Actor's fake one must stay readable.)
export const FITS = {
  counter: ['guard', 'blind', 'thirsty', 'swift', 'glass'],
  conductor: ['guard', 'thirsty', 'swift', 'glass'],
  actor: ['blind', 'thirsty', 'swift', 'glass'],
  twins: ['thirsty', 'swift', 'glass'],
  // (FAST HANDS only adds speed, and in the Mirror even a good player then won just 69%.)
  chase: ['pair', 'gap', 'thirsty', 'glass'],
  mirror: ['dark', 'swap', 'thirsty', 'glass'],
};

// Fights I, II and III: against the other bosses of Act I, on the roofs of Act II, and in the mirrors of Act III.
export const LAST_RANK = 3;
const RANKS = {
  conductor: [[], ['guard'], ['guard', 'thirsty']],
  actor: [[], ['blind'], ['blind', 'thirsty']],
  twins: [[], ['thirsty'], ['thirsty', 'swift']],
  chase: [[], ['pair'], ['pair', 'gap']],
  mirror: [[], ['dark'], ['dark', 'swap']],
};
export const twistsOf = (boss, rank = 1) => RANKS[boss]?.[rank - 1] ?? [];
export const twistNames = (twists) => twists.map((t) => TWISTS[t].name).join(' + ');
