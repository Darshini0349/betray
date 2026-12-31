// Two duels, one on each phone, kept the same by a few tiny messages:
//   host  -> guest  sync  { v, seed, first, host: [...], guest: [...], again }   the whole game so far
//   guest -> host   hello { v, seed, picks: [...], again }                       my picks so far
//   both            pick  { seed, n, d }      again { seed }      bye {}
// Both sides send the first one each time the connection opens. So nothing is lost if it breaks:
// the picks are sent again, and a pick that was already there changes nothing.
// What arrives comes from another computer: everything is checked, anything odd is dropped.

import { createDuel, DUEL, isSpot, otherSide } from './rules.js';

export const VERSION = 1;

const isSeed = (v) => Number.isInteger(v) && v > 0 && v <= 0xffffffff;
const pickList = (v) => (Array.isArray(v) ? v.slice(0, DUEL.most).map((d) => (isSpot(d) ? d : null)) : []);

export function createMatch({ side, send, random = Math.random }) {
  const state = { duel: null, again: false, friendAgain: false, left: false, old: false, wins: { me: 0, friend: 0 } };
  let seed = 0;
  let first = 'host';
  let counted = false;

  const newSeed = () => 1 + Math.floor(random() * 0xfffffffe);

  function start(nextSeed, nextFirst, picks) {
    seed = nextSeed;
    first = nextFirst;
    state.duel = createDuel({ seed, side, first, picks, random });
    state.again = state.friendAgain = false;
    counted = false;
  }

  const sync = () => send({ t: 'sync', v: VERSION, seed, first, host: state.duel.book.host, guest: state.duel.book.guest, again: state.again });
  const hello = () => send({ t: 'hello', v: VERSION, seed, picks: state.duel?.book[side] ?? [], again: state.again });

  // Both want another one: the host starts it, and the other player is the Hand first.
  function rematch() {
    if (side !== 'host' || !state.again || !state.friendAgain) return;
    start(newSeed(), otherSide(first));
    sync();
  }

  // Send what your own duel did (your picks), and hand the rest to the screen.
  function events() {
    const out = state.duel?.events() ?? [];
    for (const e of out) {
      if (e.type === 'pick') send({ t: 'pick', seed, n: e.n, d: e.dir });
      if (e.type === 'over' && !counted) {
        counted = true;
        if (e.won !== null) state.wins[e.won ? 'me' : 'friend'] += 1;
      }
    }
    return out;
  }

  if (side === 'host') start(newSeed(), 'guest'); // your friend is the Hand first: it's the easier job

  return {
    state,
    // The connection is there (again).
    opened: () => (side === 'host' ? sync() : hello()),
    press(dir) {
      state.duel?.press(dir);
    },
    update(dt) {
      state.duel?.update(dt);
    },
    events,
    again() {
      if (state.again || !state.duel?.state.over) return;
      state.again = true;
      send({ t: 'again', seed });
      rematch();
    },
    bye: () => send({ t: 'bye' }),
    receive(m) {
      if (!m || typeof m !== 'object' || state.old) return;
      if ((m.t === 'sync' || m.t === 'hello') && m.v !== VERSION) {
        state.old = true;
        return;
      }
      if (m.t === 'bye') state.left = true;
      else if (m.t === 'sync' && side === 'guest' && isSeed(m.seed)) {
        state.left = false;
        const theirs = pickList(m.host);
        if (m.seed !== seed || !state.duel) start(m.seed, m.first === 'host' ? 'host' : 'guest', { host: theirs, guest: pickList(m.guest) });
        else theirs.forEach((d, n) => state.duel.receive(n, d));
        if (m.again === true) state.friendAgain = true;
      } else if (m.t === 'hello' && side === 'host') {
        state.left = false;
        if (m.seed === seed) {
          pickList(m.picks).forEach((d, n) => state.duel.receive(n, d));
          if (m.again === true) state.friendAgain = true;
          rematch();
        }
      } else if (m.t === 'pick' && m.seed === seed) state.duel?.receive(m.n, m.d);
      else if (m.t === 'again' && m.seed === seed) {
        state.friendAgain = true;
        rematch();
      }
    },
  };
}
