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

export const POT_MAX = 5;
export const LINE = 0.55; // it must be this sure before a lie can hurt it

export const clamp01 = (v) => Math.max(0, Math.min(1, v));
// Neighbouring numbers give very different cracks.
export const crackSeed = (n) => (Math.imul(n + 1, 2654435761) >>> 0) || 1;
export const mix = (a, b, t) => a + (b - a) * clamp01(t);

// Counts your recent choices: the newer, the heavier. guess() is what it expects next.
export function createReader(options, { decay = 0.8, prior = 0.25, start = {} } = {}, rng) {
  const w = Object.fromEntries(options.map((o) => [o, start[o] ?? 0]));
  return {
    guess(from = options) {
      const total = from.reduce((s, o) => s + w[o] + prior, 0);
      const best = Math.max(...from.map((o) => w[o]));
      const tied = from.filter((o) => best - w[o] < 1e-9);
      return { guess: rng.pick(tied), sure: (best + prior) / total };
    },
    learn(choice) {
      for (const o of options) w[o] *= decay;
      w[choice] += 1;
    },
    weights: () => ({ ...w }),
  };
}

// Health, the pot, the boss's temper and the event list: the same in every act.
export function createCore({ you = 100, boss = 100 } = {}) {
  let list = [];
  const state = { you, boss, pot: 1, stage: 0, last: false, over: false, won: false, time: 0, close: 0, lies: 0, best: 0, hits: 0 };
  const say = (type, data = {}) => list.push({ type, ...data });
  return {
    state,
    say,
    events() {
      const out = list;
      list = [];
      return out;
    },
    // You got away at the last moment: the pot grows.
    close(data) {
      state.close += 1;
      state.pot = Math.min(POT_MAX, state.pot + 1);
      say('close', { pot: state.pot, ...data });
    },
    // Act I: you let it hit you. It costs a little, but it trusts you more: the pot grows.
    grab(amount, data) {
      const hurt = Math.round(amount);
      state.pot = Math.min(POT_MAX, state.pot + 1);
      state.you = Math.max(0, state.you - hurt);
      say('grab', { amount: hurt, pot: state.pot, ...data });
      if (state.you <= 0) {
        state.over = true;
        say('lost');
      }
    },
    // It got you: health and the whole pot are gone.
    hurt(amount, data) {
      state.hits += 1;
      const lost = state.pot;
      state.pot = 1;
      state.you = Math.max(0, state.you - amount);
      say('hurt', { amount, lost, ...data });
      if (state.you <= 0) {
        state.over = true;
        say('lost');
      }
    },
    // A lie landed. The boss never dies from it: at the end it stands for one last blow.
    wound(amount, data) {
      const pot = state.pot;
      const hurt = Math.round(amount);
      state.pot = 1;
      state.lies += 1;
      state.best = Math.max(state.best, hurt);
      state.boss = Math.max(0, state.boss - hurt);
      say('wound', { amount: hurt, pot, ...data });
      const stage = state.boss <= 100 / 3 ? 2 : state.boss <= 200 / 3 ? 1 : 0;
      if (state.boss <= 0) {
        state.last = true;
        say('last');
      } else if (stage > state.stage) {
        state.stage = stage;
        say('angry', { stage });
      }
    },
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
