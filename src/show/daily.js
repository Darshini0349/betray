// THE DAILY CHALLENGE. The date decides everything: which fight of the three acts, which special rule, which power you may
// borrow, and the boss's luck. So it's the same fight for everyone, all day, and nothing has to be sent
// or asked anywhere. A new one starts at midnight, on your own clock.
//
//   const day = dayOf();                 // days since 1970, by your calendar
//   challengeOf(day)                     // { day, act, boss, twists, power, seed }. boss: a name from run.js, FOES, or 'counter'
//   afterDaily(run, day, state)          // the run with today's result
//
// Your result is the health you have left. In the save: run.daily = { day, tries, best, wonDay, streak }.

import { createRng } from '../engine/rng.js';
import { FITS, TWISTS } from './twists.js';
import { POWERS } from './powers.js';
import { HARDER } from './run.js';

// Until 1 January 2027 there were only the four of Act I. From SINCE on also the Chase and the Mirror. The days
// before it stay as they were, so a fight never changes in the middle of its day.
const FOUR = ['counter', 'conductor', 'actor', 'twins'];
export const DAILY_BOSSES = [...FOUR, ...Object.keys(HARDER)];
export const SINCE = 20820; // 2 January 2027

export const dayOf = (date = new Date()) => Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 864e5);
export const dateOf = (day) => new Date(day * 864e5); // midnight UTC: show it with timeZone 'UTC'
export const dayWords = (day) => dateOf(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });

// "5 hours", "20 minutes": until your next midnight.
export function untilNext(date = new Date()) {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
  const minutes = Math.max(1, Math.ceil((next - date) / 6e4));
  const say = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  return minutes >= 60 ? say(Math.round(minutes / 60), 'hour') : say(minutes, 'minute');
}

const mixed = (n) => createRng(Math.imul(n + 1, 2654435761) >>> 0); // neighbouring days, very different luck

// Every six days each fight once, in a new order, and never the same one two days in a row.
function orderOf(all, block) {
  const rng = mixed(block);
  const list = [...all];
  for (let i = list.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
function bossOn(day) {
  const [all, from] = day < SINCE ? [FOUR, 0] : [DAILY_BOSSES, SINCE];
  const n = all.length;
  const [block, at] = [Math.floor((day - from) / n), (day - from) % n];
  const list = orderOf(all, block);
  // The last two can swap: then the first of the next round is never the last of this one.
  if (list[n - 1] === orderOf(all, block + 1)[0]) [list[n - 2], list[n - 1]] = [list[n - 1], list[n - 2]];
  return list[at];
}

export function challengeOf(day) {
  const boss = bossOn(day);
  const rng = mixed(day + 1e6);
  return { day, act: HARDER[boss] ?? 1, boss, twists: [rng.pick(FITS[boss].filter((t) => TWISTS[t]))], power: rng.pick(POWERS).id, seed: Math.floor(rng.next() * 2 ** 32) >>> 0 };
}

const NONE = { day: 0, tries: 0, best: 0, wonDay: 0, streak: 0 };

// What you did on that day. streak: days in a row that you beat it, up to now.
export function dailyRun(run, day) {
  const d = { ...NONE, ...run.daily };
  const streak = d.wonDay === day || d.wonDay === day - 1 ? d.streak : 0;
  return d.day === day ? { ...d, streak } : { ...NONE, day, wonDay: d.wonDay, streak };
}

export function afterDaily(run, day, s) {
  const d = dailyRun(run, day);
  const next = { ...d, tries: d.tries + 1 };
  if (s.won) {
    next.best = Math.max(d.best, Math.max(1, Math.round(s.you)));
    if (d.wonDay !== day) Object.assign(next, { wonDay: day, streak: d.streak + 1 });
  }
  return { ...run, daily: next };
}

// "BETRAY, 31 December: I beat The Twins (GLASS) with 64 health left. Can you?"
export const dailyText = (day, name, rule, health) => `BETRAY, ${dayWords(day)}: I beat ${name} (${rule}) with ${health} health left. Can you?`;
