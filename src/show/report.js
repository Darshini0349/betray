// THE FIGHT REPORT. Pure: it reads the turns of one finished fight (state.log, written by shared.js) and
// counts. How often did it guess you, how many lies worked, where did it expect you, what cost you most?
//
// One turn: { way, claws, sure, fake, how, result, cost, hit, why, last }
//   way    where you went, null if you did nothing       claws  where it waited for you ([]: nowhere yet)
//   sure   0..1 (in Act III: how strong your claw was)   how    'along' | 'lie' | 'early' (profile.js)
//   cost   the health you lost, and why                  hit    what your lie took from it
//   last   the last blow: no guess, so only its cost counts
//
// In Act III the roles are swapped: you strike and it hides. There `claws` is where it hid.

import { LINE } from './shared.js';

export const PLACES = ['left', 'up', 'right', 'down'];

// Did it get what it expected? With a fake claw it wants you to run.
const guessed = (t) => t.claws.includes(t.way) !== Boolean(t.fake);

// 'lie' it worked · 'miss' a mistake · 'calm' everything else (going along, close calls, notes of a pattern)
export function kindOfTurn(t) {
  if (t.result === 'lie') return 'lie';
  const note = t.why === 'split' || (t.why === 'unsure' && !t.claws.length); // small prices you pay on purpose
  return t.result === 'hurt' && !note ? 'miss' : 'calm';
}

export function fightReport({ log = [], best = 0, close = 0 }, { act = 1 } = {}) {
  const hunt = act === 3;
  const turns = log.filter((t) => !t.last);
  const moved = turns.filter((t) => t.way);
  const judged = moved.filter((t) => t.claws.length);
  const worked = moved.filter((t) => t.result === 'lie').length;
  const places = { left: 0, up: 0, right: 0, down: 0 };
  for (const t of turns) if (!t.fake && (t.way || !hunt)) for (const c of t.claws) places[c] += 1;
  const most = Math.max(...Object.values(places));
  const costs = new Map();
  for (const t of log) {
    if (!t.cost) continue;
    const why = t.last ? 'last' : t.why === 'unsure' && !t.claws.length ? 'note' : t.why;
    costs.set(why, (costs.get(why) ?? 0) + t.cost);
  }
  return {
    hunt,
    turns,
    // Act III: right = your strikes that hit
    guesses: { right: hunt ? worked : judged.filter(guessed).length, of: hunt ? moved.length : judged.length },
    sure: turns.filter((t) => t.claws.length && t.sure >= LINE).length,
    lies: { worked, of: hunt ? moved.length : moved.filter((t) => t.how !== 'along').length },
    best,
    close,
    places,
    top: most ? PLACES.filter((p) => places[p] === most) : [],
    cost: [...costs].map(([why, amount]) => ({ why, amount })).sort((a, b) => b.amount - a.amount),
  };
}

const COST = {
  grab: 'going along',
  unsure: 'lying too soon',
  slow: 'waiting too long',
  tricked: 'running from a fake claw',
  split: 'splitting them',
  note: 'playing your pattern',
  crash: 'hitting a chimney',
  closed: 'taking a closed way',
  early: 'turning too early',
  missed: 'striking an empty mirror',
  dark: 'striking an empty mirror in the dark',
  fake: 'striking a false one',
  burst: 'holding too long',
  last: 'the last blow',
};
export const costWords = (why) => COST[why] ?? why;

const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);

// The fight in one line.
export function sumUp(r, { they = false } = {}) {
  const [It, was, it] = they ? ['They', 'were', 'them'] : ['It', 'was', 'it'];
  if (r.hunt) return r.guesses.of ? `You struck ${times(r.guesses.of)} and hit it ${r.guesses.right ? times(r.guesses.right) : 'never'}.` : 'You never struck.';
  if (!r.sure) return `${It} ${was} never sure of you, so no lie could work.`;
  return `${It} ${was} sure of you ${times(r.sure)}. You ${r.lies.worked ? `fooled ${it} ${times(r.lies.worked)}` : `never fooled ${it}`}.`;
}

// The line on the card after a fight.
export function shortLine(r, { they = false } = {}) {
  const { right, of } = r.guesses;
  if (!of) return 'Your fight, move by move';
  return r.hunt ? `You hit it ${right} of ${of} times` : `${they ? 'They' : 'It'} guessed you ${right} of ${of} times`;
}

// One turn in words. names: { left: 'LEFT', up: 'JUMP', ... } as in acts.js
export function tellTurn(t, n, names, { hunt = false, they = false } = {}) {
  const [It, was] = they ? ['They', 'were'] : ['It', 'was'];
  const cost = t.cost ? ` −${t.cost}` : '';
  const way = names[t.way];
  const went = way === 'JUMP' ? 'You jumped' : `You went ${way}`;
  if (hunt) {
    if (t.result === 'lie') return `${n}. You struck ${way} and hit it: ${t.hit}.`;
    if (t.why === 'burst') return `${n}. You held too long.${cost}`;
    if (!t.way) return `${n}. You waited too long.${cost}`;
    return `${n}. You struck ${way}: ${t.why === 'fake' ? 'a false one' : 'it wasn’t there'}.${cost}`;
  }
  const at = t.claws.map((c) => names[c]).join(' and ');
  const saw = !t.claws.length ? `${It} ${was}n’t sure yet.` : t.fake ? `${It} faked at ${at}.` : t.claws.length > 1 ? `${It} waited at ${at}.` : `${It} ${was} ${Math.round(t.sure * 100)}% sure of ${at}.`;
  let you;
  if (!t.way) you = `You waited too long.${cost}`;
  else if (t.result === 'lie') you = `${t.fake ? 'You went there' : went}: your lie hit for ${t.hit}.`;
  else if (t.why === 'tricked') you = `You ran.${cost}`;
  else if (t.why === 'split') you = `${went} and split them.${cost}`;
  else if (t.why === 'closed') you = `${went}, but that way was closed.${cost}`;
  else if (t.why === 'early') you = `You went there too early.${cost}`;
  else if (t.why === 'unsure' && t.claws.length) you = `${went}: too soon.${cost}`;
  else if (t.result === 'close') you = 'You went there at the last moment.';
  else you = `${t.claws.includes(t.way) ? 'You went there' : went}.${cost}`;
  return `${n}. ${saw} ${you}`;
}

// The turn worth looking at first: your hardest lie, or else your most expensive mistake.
export function highlight(turns) {
  const by = (key) => turns.reduce((a, t, i) => (t[key] > (turns[a]?.[key] ?? 0) ? i : a), -1);
  return Math.max(0, by('hit') >= 0 ? by('hit') : by('cost'));
}
