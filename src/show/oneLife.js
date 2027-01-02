// ONE LIFE. One health bar, one fight after another, until something gets you. How many can you fool?
// It opens when Act I is won, and only uses acts you have won. It changes nothing in the story.
//
//   let life = newLife(run);            // { seed, n, you, pool, record }. n: which fight this is
//   const bout = boutOf(life);          // { n, act, boss, twists, seed, time, harm, carry }. boss: as in daily.js
//   life = nextLife(life, state);       // after a won fight: on to the next one, with the health you have left
//   afterLife(run, fooledBy(life, state))   // the run (the save) with your record: run.life = { best }
//
// The minds of the bosses, and what a mistake costs, are the same as everywhere else. Different are only:
//   frail   your lies hurt them more, so a fight is short
//   graze   going along with the claw costs less: in Act I that is how you play, not a mistake
//   and with every fight a little less time, bigger mistakes, and after a while special rules (twists.js)

import { createRng, randomSeed } from '../engine/rng.js';
import { BOSSES, bossesOpen, HARDER } from './run.js';
import { FITS } from './twists.js';

export const LIFE = {
  frail: 2,
  graze: 0.25,
  rules: [3, 7], // from this fight on: one special rule, two
  time: [0.03, 0.62], // less time per fight, and never less than this
  harm: [0.05, 1.6], // mistakes cost more per fight, and never more than this
};

export const lifeOpen = bossesOpen;
export const lifeBest = (run) => run.life?.best ?? 0;

// Who can come: every boss of Act I, and the later acts once you've won them.
export const foesOf = (run) => ['counter', ...BOSSES, ...Object.keys(HARDER).filter((id) => run.act > HARDER[id])];

export const newLife = (run, seed = randomSeed()) => ({ seed, n: 1, you: 100, pool: foesOf(run), record: lifeBest(run) });

const luck = (seed, n) => createRng((seed ^ Math.imul(n + 1, 2654435761)) >>> 0);

function shuffle(list, rng) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// One round: everybody once. The roofs and the mirrors are spread out, so you never stay long on one stage.
function roundOf(pool, rng, last) {
  const claws = shuffle(pool.filter((id) => !HARDER[id]), rng);
  if (claws[0] === last) [claws[0], claws[1]] = [claws[1], claws[0]]; // never the same one twice in a row
  const others = shuffle(pool.filter((id) => HARDER[id]), rng);
  const every = pool.length / (others.length || 1);
  others.forEach((id, i) => claws.splice(Math.floor(i * every) + 1 + rng.int(2), 0, id));
  return claws;
}

// Who comes in fight n.
export function foeAt({ seed, pool }, n) {
  let last = null;
  for (let round = 0; ; round++) {
    const list = roundOf(pool, luck(seed, 1000 + round), last);
    const at = n - 1 - round * pool.length;
    if (at < pool.length) return list[at];
    last = list.at(-1);
  }
}

export function boutOf(life) {
  const { n, you, seed } = life;
  const boss = foeAt(life, n);
  const act = HARDER[boss] ?? 1;
  const rng = luck(seed, n);
  const rules = LIFE.rules.filter((from) => n >= from).length;
  return {
    n,
    act,
    boss,
    twists: shuffle(FITS[boss], rng).slice(0, rules),
    seed: Math.floor(rng.next() * 2 ** 32) >>> 0,
    time: Math.max(LIFE.time[1], 1 - LIFE.time[0] * (n - 1)),
    harm: Math.min(LIFE.harm[1], 1 + LIFE.harm[0] * (n - 1)),
    carry: { you, frail: LIFE.frail, graze: LIFE.graze },
  };
}

export const nextLife = (life, s) => ({ ...life, n: life.n + 1, you: Math.max(1, Math.round(s.you)) });
export const fooledBy = (life, s) => life.n - 1 + (s.won ? 1 : 0);

// Your record is saved after every fight, so it stays yours if you leave in the middle.
export const afterLife = (run, fooled) => ({ ...run, life: { best: Math.max(lifeBest(run), fooled) } });
