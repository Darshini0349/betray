// PLAY A FRIEND: one of you is the Hand, the other one runs. No boss, no computer player.
//   Both pick one of four spots in secret. When both have picked, both picks show at the same moment.
//   Same spot: the Hand hits. Another spot: the Runner gets away.
//   One spot is gold: getting away from there is worth more. You both know that, and that's the game.
//   After six turns you swap sides. If it's level at the end, you go on, one turn each.
//
// Both phones run this file. They share a seed (so the gold spots are the same) and send each other
// only their picks, each with the number of its turn. So it doesn't matter when a pick arrives, and
// after a lost connection the picks can simply be sent again.
// No drawing and no internet in here, so it can be tested.

import { createRng } from '../engine/rng.js';

export const SPOTS = ['up', 'left', 'right', 'down'];

export const DUEL = {
  half: 6, // turns before you swap sides
  most: 24, // still level after this many: a draw
  think: 6, // seconds to pick
  rest: 1.05, // seconds to look at what happened
  roles: 2.4, // "you are the Hand" (a press skips it)
  hit: 3,
  away: 1,
  gold: 3, // got away from the gold spot
};

const FULL = DUEL.half * 2;
export const otherSide = (side) => (side === 'host' ? 'guest' : 'host');
export const isSpot = (d) => SPOTS.includes(d);

// Who is the Hand in turn n (counted from 0)? Halves first, then one turn each.
export function handOf(n, first) {
  const part = n < FULL ? Math.floor(n / DUEL.half) : n - FULL;
  return part % 2 === 0 ? first : otherSide(first);
}

export function judge(hand, runner, gold) {
  if (hand === runner) return { hit: true, points: DUEL.hit };
  return { hit: false, points: runner === gold ? DUEL.gold : DUEL.away };
}

// side: which of the two you are. first: who starts as the Hand. picks: turns already played.
export function createDuel({ seed = 1, side = 'host', first = 'host', picks = {}, random = Math.random } = {}) {
  const rng = createRng(seed);
  const golds = Array.from({ length: DUEL.most }, () => rng.pick(SPOTS)); // the same list on both phones
  const them = otherSide(side);
  const book = { host: [], guest: [] };
  let list = [];
  const say = (type, data = {}) => list.push({ type, ...data });

  const state = {
    n: 0,
    phase: 'roles', // roles -> choose -> rest -> choose ... -> over
    t: 0,
    clock: DUEL.think,
    role: null, // 'hand' or 'runner': yours
    gold: null,
    mine: null, // your pick this turn
    ready: false, // your friend has picked
    me: 0,
    friend: 0,
    last: null, // what just happened: { hand, runner, hit, points, yours }
    extra: false, // it was level: one turn each
    over: false,
    won: null, // true, false, or null for a draw
  };

  function open(n) {
    const role = handOf(n, first) === side ? 'hand' : 'runner';
    const news = role !== state.role;
    Object.assign(state, { n, role, gold: golds[n], mine: book[side][n] ?? null, ready: Boolean(book[them][n]), t: 0, extra: n >= FULL });
    state.phase = news ? 'roles' : 'choose';
    say(news ? 'roles' : 'turn', { role, extra: state.extra });
  }

  // Both picks are in: count the points.
  function count() {
    const n = state.n;
    const hands = handOf(n, first);
    const hand = book[hands][n];
    const runner = book[otherSide(hands)][n];
    const { hit, points } = judge(hand, runner, state.gold);
    const yours = hit === (hands === side); // did you get the points?
    if (yours) state.me += points;
    else state.friend += points;
    state.last = { hand, runner, hit, points, yours, gold: !hit && runner === state.gold };
    const done = n + 1;
    if (done >= FULL && done % 2 === 0 && (state.me !== state.friend || done >= DUEL.most)) {
      state.over = true;
      state.won = state.me === state.friend ? null : state.me > state.friend;
    }
  }

  function reveal() {
    if (state.phase !== 'choose' || !state.mine || !book[them][state.n]) return;
    count();
    state.phase = 'rest';
    state.t = 0;
    say('show', { ...state.last, role: state.role });
  }

  function pick(dir, slow = false) {
    state.mine = dir;
    book[side][state.n] = dir;
    say('pick', { n: state.n, dir, slow });
    reveal();
  }

  // Turns that were already played (you reloaded the page): count them without showing them again.
  for (const who of ['host', 'guest']) (picks[who] ?? []).slice(0, DUEL.most).forEach((d, n) => isSpot(d) && (book[who][n] = d));
  let from = 0;
  while (!state.over && book.host[from] && book.guest[from]) {
    Object.assign(state, { n: from, gold: golds[from] });
    count();
    from += 1;
  }
  if (state.over) state.phase = 'over';
  else open(from);

  return {
    state,
    book,
    handIsYours: (n) => handOf(n, first) === side,
    events() {
      const out = list;
      list = [];
      return out;
    },
    press(dir) {
      if (state.phase === 'roles') {
        if (state.t >= 0.25) begin(); // a press you made for the last turn must not close it
      } else if (state.phase === 'choose' && !state.mine && isSpot(dir)) pick(dir);
    },
    // Your friend's pick. It may come early (your screen still shows the last turn) or twice.
    receive(n, dir) {
      if (!isSpot(dir) || !Number.isInteger(n) || n < 0 || n >= DUEL.most || book[them][n]) return;
      book[them][n] = dir;
      if (n !== state.n || state.phase === 'rest' || state.phase === 'over') return;
      state.ready = true;
      say('ready');
      reveal();
    },
    update(dt) {
      if (state.phase === 'over') return;
      state.t += dt;
      if (state.phase === 'roles' && state.t >= DUEL.roles) begin();
      else if (state.phase === 'choose' && !state.mine && state.t >= state.clock) {
        pick(SPOTS[Math.floor(random() * SPOTS.length)], true); // too slow: it picks for you
      } else if (state.phase === 'rest' && state.t >= DUEL.rest) {
        if (state.over) {
          state.phase = 'over';
          say('over', { won: state.won });
        } else open(state.n + 1);
      }
    },
  };

  function begin() {
    state.phase = 'choose';
    state.t = 0;
    say('turn', { role: state.role, extra: state.extra });
    reveal();
  }
}
