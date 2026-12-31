// YOUR POWERS. Each other boss of Act I gives you one when you beat it. You take one into a fight and use it
// once; beat the boss again in fight II, and you can use its power twice. They work in all three acts.
//
//   const game = withPower(createClaw(...), 'double', 1);
//   game.power.use()   // true if it worked. Everything else is the same game.
//
// What they do: `double` and `standin` in createCore (shared.js), `slow` here: the clock itself.

import { bossRun } from './run.js';

export const SLOW = { pace: 0.5, seconds: 8 }; // the boss at half speed, for this long
export const SAFE_MOVES = 3;

export const POWERS = [
  { id: 'slow', boss: 'conductor', name: 'SLOW TIME', line: `Time runs at half speed for ${SLOW.seconds} seconds.` },
  { id: 'standin', boss: 'actor', name: 'STAND-IN', line: `For ${SAFE_MOVES} moves, nothing can hurt you.` },
  { id: 'double', boss: 'twins', name: 'DOUBLE LIE', line: 'Your next lie hits twice as hard.' },
];
export const getPower = (id) => POWERS.find((p) => p.id === id) ?? null;
export const powerFrom = (boss) => POWERS.find((p) => p.boss === boss) ?? null;

const rank = (run, power) => bossRun(run, power.boss).rank;
export const isUnlocked = (run, id) => Boolean(getPower(id)) && rank(run, getPower(id)) >= 1;
export const usesOf = (run, id) => (!isUnlocked(run, id) ? 0 : rank(run, getPower(id)) >= 2 ? 2 : 1);

// The one you take with you. 'none': you put them all away. Nothing chosen yet: the first you have.
export function powerOf(run) {
  if (run.power === 'none') return null;
  if (isUnlocked(run, run.power)) return run.power;
  return POWERS.find((p) => isUnlocked(run, p.id))?.id ?? null;
}

// The power you just won, or null.
export const newPower = (before, after) => POWERS.find((p) => isUnlocked(after, p.id) && !isUnlocked(before, p.id))?.id ?? null;

export function withPower(game, id, uses = 1) {
  const s = game.state;
  if (!getPower(id) || uses < 1) return { ...game, power: null };
  const said = [];
  const power = {
    id,
    left: uses,
    // Working right now?
    on: () => (id === 'slow' ? s.slowed > 0 : id === 'standin' ? s.standin > 0 : s.double),
    can: () => power.left > 0 && !s.over && !power.on() && !(id === 'double' && s.last),
    use() {
      if (!power.can()) return false;
      power.left -= 1;
      if (id === 'slow') s.slowed = SLOW.seconds;
      else if (id === 'standin') s.standin = SAFE_MOVES;
      else s.double = true;
      said.push({ type: 'power', id });
      return true;
    },
  };
  return {
    ...game,
    power,
    update(dt) {
      if (s.slowed > 0) {
        s.slowed = Math.max(0, s.slowed - dt);
        game.update(dt * SLOW.pace);
      } else game.update(dt);
    },
    events: () => [...said.splice(0), ...game.events()],
  };
}
