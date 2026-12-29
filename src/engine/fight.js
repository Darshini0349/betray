// One fight: HP, turns, stats. Turn logic only, no drawing and no real-time clock.
//
//   const fight = createFight(level, { seed, helped }); // helped: the boss starts weaker (see help.js)
//   const turn = fight.startTurn();    // { guess, confidence, probs, timeLimit, turn, doubting, fake, seen, closed, when, second, part, role, ... }
//   const result = fight.resolve(move); // move = 'left' | 'right' | 'up' | 'down' | null (too slow)
//   fight.resolve(move, at);            // Act VII only: at = 'early' | 'late', when you moved
//   (Act X: when turn.role is 'claw', move is where YOU strike)

import { createRng, randomSeed } from './rng.js';
import { resolveTurn, strikeTurn, timeLimitFor } from './rules.js';
import { weakerHealth } from './help.js';

export function createFight(level, { seed = randomSeed(), helped = false } = {}) {
  const rng = createRng(seed);
  const brain = level.brain(level.brainParams, rng);

  let state;
  let pending = null;

  function reset() {
    brain.reset();
    pending = null;
    state = {
      turn: 0,
      playerHp: level.hp.player,
      bossHp: helped ? weakerHealth(level) : level.hp.boss,
      over: false,
      winner: null, // 'player' | 'boss'
      // One entry per turn, for the result poster: { turn, outcome, confidence, guess, move, doubting, fake, watch, when, at, second, by, part, role, goes, lying }
      history: [],
      stats: {
        lies: 0, // turns you went somewhere other than its guess (or, in Act VII, at another time)
        believed: 0, // lies it was sure about (betrayals, not counting caught fakes)
        bestLie: null, // { confidence, guess, move, turn, when, at } - the most confident guess you broke
        reads: 0,
        timeouts: 0,
        damageDealt: 0,
        damageTaken: 0,
        bluffs: 0, // betrayals on a turn it expected a lie (the Doubter)
        caught: 0, // fakes you walked into (Acts III, V): also betrayals, but not lies
        tricked: 0, // fakes you ran from
        seen: 0, // lies it had seen before (Acts IV, V)
        splits: 0, // times you stepped away and split the Twins (Act VIII); their crashes are `believed`
        strikes: 0, // your claw (Act X): small hits on its habit
        catches: 0, // ... lies of yours that it told, and you caught
        fooled: 0, // ... and the ones you missed
      },
    };
  }

  function startTurn() {
    if (state.over) throw new Error('Fight is over');
    if (pending) return pending;
    const turn = state.turn + 1;
    const { guess, confidence, probs, doubting = false, habit = guess, fake = false, pin = null, watch = false, seen = [], closed = null, when = null, second = null, part = null, next = null, ...scene } = brain.predict();
    // doubting: it expects a lie and aims at it, not at your habit (only some brains do this)
    // fake: the claw is empty. pin/watch: where on the meter it thinks you run (Acts III, V)
    // seen: the spots you already ran to from this claw (Acts IV, V)
    // closed: the one spot you can't go to this turn, your last one (Act VI)
    // when: the half of the clock it expects you to move in, 'early' or 'late' (Act VII)
    // second: the other Twin's { guess, confidence }; the plain guess is Tragedy's (Act VIII)
    // part, next: the mask it wears now, and the one after it (Act IX)
    // scene (Act X): role ('run', or 'claw' when you strike), round, of, told, mirrored, goes, lying, spots (see brains/you.js)
    pending = { turn, guess, confidence, probs, doubting, habit, fake, pin, watch, seen, closed, when, second, part, next, role: null, goes: null, lying: false, ...scene, timeLimit: timeLimitFor(level.timing, turn) };
    return pending;
  }

  function resolve(move, at = null) {
    if (!pending) throw new Error('Call startTurn() first');
    if (move && move === pending.closed) throw new Error(`${move} is closed this turn`); // the screen never sends it
    if (move && pending.when && at !== 'early' && at !== 'late') throw new Error('Say when you moved: early or late');
    const turn = pending;
    pending = null;
    const onTime = !turn.when || at === turn.when;
    if (!turn.when || !move) at = null; // when you moved: only Act VII cares

    const mine = turn.role === 'claw'; // Act X: the claw is yours
    const result = mine ? strikeTurn({ confidence: turn.confidence, move, goes: turn.goes, lying: turn.lying }, level.rules) : resolveTurn({ guess: turn.guess, confidence: turn.confidence, move, fake: turn.fake, seen: turn.seen, watch: turn.watch, onTime, second: turn.second }, level.rules);
    const s = state.stats;

    state.turn = turn.turn;
    state.playerHp = Math.max(0, state.playerHp - result.playerDamage);
    state.bossHp = Math.max(0, state.bossHp - result.bossDamage);
    s.damageTaken += result.playerDamage;
    s.damageDealt += result.bossDamage;
    state.history.push({
      turn: turn.turn,
      outcome: result.outcome,
      confidence: turn.confidence,
      guess: turn.guess,
      move,
      doubting: turn.doubting,
      fake: turn.fake,
      watch: turn.watch,
      when: turn.when,
      at,
      second: turn.second,
      by: result.by ?? null, // whose claw hit you (Act VIII)
      part: turn.part, // the mask it wore (Act IX)
      role: turn.role, // whose claw it was, and where it went (Act X)
      goes: turn.goes,
      lying: turn.lying,
      mirrored: Boolean(turn.mirrored),
    });

    if (result.outcome === 'timeout') {
      s.timeouts += 1; // and the boss learns nothing
    } else {
      if (result.outcome === 'read') s.reads += 1;
      // (Act VIII: walking into the other Twin's claw, or splitting them, isn't a lie)
      if (!mine && (move !== turn.guess || !onTime) && result.outcome !== 'read' && result.outcome !== 'split') {
        s.lies += 1;
        // (a lie that ran into a trick, or that it had seen before, isn't a guess you broke)
        if (!turn.fake && result.outcome !== 'seen' && (!s.bestLie || turn.confidence > s.bestLie.confidence)) {
          s.bestLie = { confidence: turn.confidence, guess: turn.guess, move, turn: turn.turn, when: turn.when, at, second: turn.second };
        }
      }
      if (result.outcome === 'tricked') s.tricked += 1;
      if (result.outcome === 'seen') s.seen += 1;
      if (result.outcome === 'split') s.splits += 1;
      if (result.outcome === 'strike') s.strikes += 1;
      if (result.outcome === 'caught') s.catches += 1;
      if (result.outcome === 'fooled') s.fooled += 1;
      if (result.outcome === 'betrayal' && turn.fake) s.caught += 1;
      if (result.outcome === 'betrayal' && !turn.fake) s.believed += 1;
      if (result.outcome === 'betrayal' && turn.doubting) s.bluffs += 1;
      brain.learn(move, at);
    }

    if (state.bossHp <= 0) {
      state.over = true;
      state.winner = 'player';
    } else if (state.playerHp <= 0) {
      state.over = true;
      state.winner = 'boss';
    }

    return { ...result, ...turn, move, at, playerHp: state.playerHp, bossHp: state.bossHp, over: state.over };
  }

  reset();

  return {
    level,
    seed,
    startTurn,
    resolve,
    reset,
    get state() {
      return state;
    },
    get pending() {
      return pending;
    },
    // What the boss remembers, for drawing (tally marks for the Counter).
    memory: () => brain.memory(),
    // Where you lied (X marks), or null if this brain doesn't keep track.
    lies: () => brain.lies?.() ?? null,
  };
}
