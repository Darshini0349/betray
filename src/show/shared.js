// What the three acts share. One boss, one story, one law:
//   it learns what you usually do. Go along with it and your next lie gets stronger: in Act I that
//   costs a small hit, later you must slip away at the last moment (a close call).
//   Then do something else, and it hits nothing. That's the lie.
//
// Every act is a small real-time game with no drawing in it, so it can be tested:
//   const game = createClaw({ seed, run });
//   game.press('left') / game.hold('left') / game.letGo()   // what the player does
//   game.update(dt);                                        // seconds
//   game.events()                                           // what happened since the last call, for sounds and effects
//   game.state                                              // { you, boss, pot, stage, over, won, ... }

import { letter } from './profile.js';

export const POT_MAX = 5;
export const SPARED = 'STAND-IN'; // what the stages say when your power took a hit (powers.js)
export const LINE = 0.55; // it must be this sure before a lie can hurt it

// Act I: does the game show you that a lie works now? The golden edges and the tense music both ask this,
// so you never hear what you can't see. Never with NO METER (twists.js): there only its face may tell you.
export const showsSure = (act, s) => !act.twists?.includes('blind') && (act.gold ? act.gold(s) : s.sure >= LINE);

export const clamp01 = (v) => Math.max(0, Math.min(1, v));
// Neighbouring numbers give very different cracks.
export const crackSeed = (n) => (Math.imul(n + 1, 2654435761) >>> 0) || 1;
export const mix = (a, b, t) => a + (b - a) * clamp01(t);

// What it believes about you. After every choice it updates how likely each way is (Bayes: what it
// believed before, plus what you just did; the newer, the heavier):
//   chance = (your moves that way + unseen + prior) / the same for all ways together
//
// `unseen` is its doubt. It starts as if it had already seen `doubt` moves, spread over every way,
// and they fade like your own old moves do. So one move never makes it sure, and once it knows
// you well it's as sure as ever. The same way again and again, of four: 25, 46, 58, 66, 71 ... 87%.
//
// `start` is what it knows from an earlier act. That is real, so it isn't doubt.
export function createReader(options, { decay = 0.8, prior = 0.25, start = {}, doubt = 2 } = {}, rng) {
  const w = Object.fromEntries(options.map((o) => [o, start[o] ?? 0]));
  let unseen = doubt / options.length;

  // How likely each way is, all together 1.
  function chances(from = options) {
    const total = from.reduce((sum, o) => sum + w[o] + unseen + prior, 0);
    return Object.fromEntries(from.map((o) => [o, (w[o] + unseen + prior) / total]));
  }

  return {
    chances,
    // What it expects next, and how sure it is.
    guess(from = options) {
      const chance = chances(from);
      const sure = Math.max(...from.map((o) => chance[o]));
      return { guess: rng.pick(from.filter((o) => sure - chance[o] < 1e-9)), sure };
    },
    // How sure it would still be of `choice` if you did something else once.
    sureAfterOneLie(choice) {
      const total = options.reduce((sum, o) => sum + w[o] + unseen, 0);
      return ((w[choice] + unseen) * decay + prior) / (total * decay + 1 + prior * options.length);
    },
    learn(choice) {
      if (!options.includes(choice)) throw new Error(`Unknown move: ${choice}`);
      for (const o of options) w[o] *= decay;
      unseen *= decay;
      w[choice] += 1;
    },
    weights: () => ({ ...w }),
  };
}

// Health, the pot, the boss's temper and the event list: the same in every act.
// harm: x everything that hurts you (fair.js). glass: x everything that hurts, on both sides, and thirst: what the
// boss gets back for every mistake you make (twists.js). frail: x what your lies do to the boss, and graze: x what it
// costs when you go along with the claw (both for ONE LIFE: oneLife.js). It also counts how you play, for fair.js:
//   turns, bad (real mistakes: the pot was gone), tricks (tries to fool it), acts and actTime (how fast you act)
// and writes down your moves in `path`, for profile.js, and every turn in `log`, for the fight report (report.js).
export function createCore({ you = 100, boss = 100, harm = 1, glass = 1, thirst = 0, frail = 1, graze = 1 } = {}) {
  let list = [];
  const state = { you, boss, pot: 1, stage: 0, last: false, over: false, won: false, time: 0, close: 0, lies: 0, best: 0, hits: 0, turns: 0, bad: 0, tricks: 0, acts: 0, actTime: 0, path: '', log: [], double: false, standin: 0, slowed: 0 };
  let turn = {}; // what this turn has done so far: { how, cost, why, hit }
  const say = (type, data = {}) => list.push({ type, ...data });
  // (standin: your power takes it for you, for this many moves: powers.js)
  const cost = (amount) => (state.standin > 0 ? 0 : Math.max(1, Math.round(amount * harm * glass)));
  function heal(amount) {
    if (state.over || state.last || state.boss >= 100) return;
    const more = Math.min(amount, 100 - state.boss);
    state.boss += more;
    say('heal', { amount: more });
  }
  return {
    state,
    say,
    // You did something, this many seconds after you could. (While the live help stops the clock it's 0: that says nothing.)
    acted(seconds) {
      if (seconds < 0.1) return;
      state.acts += 1;
      state.actTime += seconds;
    },
    // Where you went, and how: 'along', 'lie' or 'early' (profile.js).
    went(way, how) {
      state.path += letter(way, how);
      turn.how = how;
    },
    // The turn is over. what: { way, claws, sure, result ... } (report.js)
    note(what) {
      state.standin = Math.max(0, state.standin - 1);
      state.log.push({ way: null, claws: [], sure: 0, fake: false, how: 'along', cost: 0, hit: 0, why: null, last: false, ...turn, ...what });
      turn = {};
    },
    // You tried to fool it. If it worked, wound() counts the lie.
    trick() {
      state.tricks += 1;
    },
    events() {
      const out = list;
      list = [];
      return out;
    },
    // You got away at the last moment: the pot grows.
    close(data) {
      state.close += 1;
      state.turns += 1;
      state.pot = Math.min(POT_MAX, state.pot + 1);
      say('close', { pot: state.pot, ...data });
    },
    // Act I: you let it hit you. It costs a little, but it trusts you more: the pot grows.
    grab(amount, data) {
      const hurt = cost(amount * graze);
      state.turns += 1;
      state.pot = Math.min(POT_MAX, state.pot + 1);
      turn.cost = Math.min(state.you, hurt);
      turn.why = 'grab';
      state.you = Math.max(0, state.you - hurt);
      say('grab', { amount: hurt, pot: state.pot, spared: state.standin > 0, ...data });
      if (state.you <= 0) {
        state.over = true;
        say('lost');
      }
    },
    // It got you: health and the whole pot are gone. (keep: only health)
    hurt(amount, { keep: small = false, ...data } = {}) {
      const hurt = cost(amount);
      const spared = state.standin > 0;
      const keep = small || spared;
      state.hits += 1;
      state.turns += 1;
      const lost = keep ? 1 : state.pot;
      if (!keep) {
        state.pot = 1;
        state.bad += 1;
      }
      turn.cost = Math.min(state.you, hurt);
      turn.why = data.why;
      state.you = Math.max(0, state.you - hurt);
      say('hurt', { amount: hurt, lost, spared, ...data });
      if (state.you <= 0) {
        state.over = true;
        say('lost');
      }
      if (thirst && !spared) heal(thirst);
    },
    // A lie landed. The boss never dies from it: at the end it stands for one last blow.
    wound(amount, data) {
      const pot = state.pot;
      const twice = state.double; // your power (powers.js)
      const hurt = Math.round(amount * (twice ? 2 : 1) * glass * frail);
      state.double = false;
      state.pot = 1;
      state.turns += 1;
      state.lies += 1;
      state.best = Math.max(state.best, hurt);
      turn.hit = hurt;
      state.boss = Math.max(0, state.boss - hurt);
      say('wound', { amount: hurt, pot, twice, ...data });
      const stage = state.boss <= 100 / 3 ? 2 : state.boss <= 200 / 3 ? 1 : 0;
      if (state.boss <= 0) {
        state.last = true;
        say('last');
      } else if (stage > state.stage) {
        state.stage = stage;
        say('angry', { stage });
      }
    },
    // Thirsty (twists.js): what hurts you does it good.
    heal,
    // The last blow missed: it stands up again, a little.
    recover(amount) {
      state.last = false;
      state.boss = amount;
      say('recover');
    },
    win() {
      state.over = true;
      state.won = true;
      say('won');
    },
  };
}
