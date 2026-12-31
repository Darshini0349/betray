// FAIR DIFFICULTY. After every fight the game looks at how you did and moves one number, your level,
// by a small step: -1 (the most help) ... 0 (the normal game) ... +1 (the hardest).
//
// The level changes only two things: how much time you have, and how much a mistake costs.
// It never touches the boss's mind. It guesses, fakes and doubts exactly the same at every level, it never
// looks at your move, and your lies hurt it just as much (tests/fair.test.js). And it can't change
// during a fight.
//
//   levelFor(run, where)     the level of the next fight
//   easeFor(level)           { time, harm }: what that means in the fight
//   measure(state)           how you did, from 0 to 1
//   afterFight(run, ...)     the run with its new level

import { bossRun } from './run.js';
import { clamp01, mix } from './shared.js';

export const FAIR = {
  time: { help: 1.35, hard: 0.82 }, // x the time to choose, at -1 and at +1
  harm: { help: 0.65, hard: 1.25 }, // x what a mistake costs
  down: [0.15, 0.3], // a lost fight: a close one, a hopeless one
  up: [0, 0.15], // a won one: just made it, an easy one. Harder comes slower than help.
  quick: 0.5, // seconds to act: as fast as it needs to be
  slow: 1.6, // and this is slow
  most: 2, // however much help adds up, never more than this much time
};

// Players from before this existed: their losses in a row say where to start.
const PER_LOSS = 0.25;
const startLevel = (run) => 0 - Math.min(1, PER_LOSS * Math.max(0, ...Object.values(run.lost ?? {})));
export const levelOf = (run) => (Number.isFinite(run.level) ? Math.max(-1, Math.min(1, run.level)) : startLevel(run));

// The first time somewhere is never harder than normal. Nor is fight II or III, until you win it.
export function levelFor(run, { act = 1, boss = null, rank = 1 } = {}) {
  const known = !boss ? run.tries[act] : rank > 1 ? bossRun(run, boss).rank >= rank : bossRun(run, boss).tries;
  return known ? levelOf(run) : Math.min(0, levelOf(run));
}

const between = ({ help, hard }, level) => (level < 0 ? mix(1, help, -level) : mix(1, hard, level));
export const easeFor = (level) => ({ time: between(FAIR.time, level), harm: between(FAIR.harm, level) });

// chosen: how much slower the player set the game (Settings, or SLOWER on the card). That is theirs:
// the level may add time to it, but never takes any of it away.
export const timeFor = (chosen, time) => (chosen > 1 ? Math.max(chosen, Math.min(FAIR.most, chosen * time)) : time);

// How a fight went, every part from 0 to 1. s: the state of the finished game (shared.js counts).
export function measure(s) {
  const success = s.turns ? 1 - s.bad / s.turns : 0; // turns without a real mistake
  const deception = s.tricks ? clamp01(s.lies / s.tricks) : 0; // tries to fool it that worked
  const react = s.acts ? s.actTime / s.acts : null; // seconds until you act
  const speed = react === null ? 0.5 : 1 - clamp01((react - FAIR.quick) / (FAIR.slow - FAIR.quick));
  const result = s.won ? s.you / 100 : 1 - s.boss / 100; // won: health left. Lost: how far you got.
  return { success, deception, react, speed, result, form: 0.4 * result + 0.25 * success + 0.2 * deception + 0.15 * speed };
}

// used: the level this fight was played at. slower: the player had pressed SLOWER.
export function afterFight(run, s, { used, slower = false }) {
  const { form } = measure(s);
  // Not measured yet: the level it was played at. (A win has just set the losses in a row back to 0.)
  const before = Number.isFinite(run.level) ? levelOf(run) : used;
  let level;
  if (!s.won) level = used - mix(FAIR.down[1], FAIR.down[0], form); // never harder after a loss
  else if (slower) level = before; // won with extra help: stay here first
  else level = Math.max(before, used + mix(FAIR.up[0], FAIR.up[1], (form - 0.45) / 0.35)); // never easier after a win
  return { ...run, level: Math.round(Math.max(-1, Math.min(1, level)) * 100) / 100 };
}

// One line for the card after a fight, so the player knows. '' when nothing changes.
export function fairWords(before, after) {
  if (after < before) return 'Next try: a little more time, and mistakes cost less.';
  if (after > before && after > 0) return 'You’re good. A rematch will be a little faster.';
  return '';
}
