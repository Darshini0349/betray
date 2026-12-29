// Test bots. Each gets what the player can see ({ guess, confidence, doubting, fake, seen, closed, when, second, part, turn }) and returns
// a move (Act VII: [move, 'early' | 'late']). A bot that needs to remember things is made fresh for every fight (see `stateful`).
import { DIRECTIONS } from '../src/engine/directions.js';
import { createFight } from '../src/engine/fight.js';
import { createRng } from '../src/engine/rng.js';

const others = (dir) => DIRECTIONS.filter((d) => d !== dir);
const stateful = (make) => ({ make });

// `per` new lies at `line` sure, then a new habit (Levels 4 and 5).
function planner({ line, per, looks = true }) {
  const told = new Set();
  const left = (h) => others(h).filter((d) => !told.has(h + d));
  let habit = null;
  let lies = 0;
  return ({ guess, confidence, seen, fake, watch }) => {
    const go = (move) => {
      if (!fake && confidence >= 0.55 && move !== guess) told.add(guess + move);
      return move;
    };
    if (looks && fake) return guess;
    habit = habit ?? guess;
    if (lies >= per || !left(habit).length) {
      const rank = (d) => left(d).length * 2 - (seen.includes(d) ? 1 : 0);
      habit = others(habit).sort((a, b) => rank(b) - rank(a))[0];
      lies = 0;
    }
    const now = watch && guess === habit && left(habit).length > 0; // waiting here costs too much
    if (guess !== habit || (confidence < line && !now)) return go(habit);
    lies += 1;
    return go(left(habit)[0] ?? habit);
  };
}

// Level 6: plays a song of `n` spots in a loop. When the claw is on its next note and the boss is
// at least `line` sure, it goes elsewhere: to a spot in its song ('skip') or to any ('any').
// The rest is for "people": wrong notes, being too slow, landing anywhere, an uneven line.
const singer = ({ n = 3, land = 'skip', line = 0.55, hi = line, slip = 0, slow = 0, forget = 0 }) => () => {
  let song = null;
  return ({ guess, confidence, closed, rng }) => {
    if (slow && rng.next() < slow) return null;
    song ??= DIRECTIONS.map((d) => [rng.next(), d]).sort((a, b) => a[0] - b[0]).slice(0, n).map((x) => x[1]);
    const open = others(closed);
    const next = song[(song.indexOf(closed) + 1) % n]; // (not in the song: back to its start)
    if (slip && rng.next() < slip) return rng.pick(open);
    if (guess !== next || confidence < line + (hi - line) * rng.next()) return next;
    const ways = open.filter((d) => d !== guess);
    const inside = ways.filter((d) => song.includes(d));
    const anywhere = land === 'any' || !inside.length || (forget && rng.next() < forget);
    return rng.pick(anywhere ? ways : inside);
  };
};
const person = (slip, slow, forget) => singer({ line: 0.56, hi: 0.72, slip, slow, forget });

// Level 7: keeps one habit (a spot, early) and lies when the claw is on it and it's sure enough.
// `how` is the order of its lies: 'place', 'time' or 'both'; 'random' picks place or time.
// The rest is for "people": a wrong spot, pressing in the wrong half, being too slow, an uneven line.
const flip = (at) => (at === 'early' ? 'late' : 'early');
const cue = ({ how = ['place', 'time'], line = 0.55, hi = line, slip = 0, mistime = 0, slow = 0 }) => () => {
  let habit = null;
  let k = 0;
  return ({ guess, when, confidence, rng }) => {
    if (slow && rng.next() < slow) return null;
    habit ??= rng.pick(DIRECTIONS);
    let move = habit;
    let at = 'early';
    if (guess === habit && when === 'early' && confidence >= line + (hi - line) * rng.next()) {
      const kind = how === 'random' ? rng.pick(['place', 'time']) : how[k++ % how.length];
      if (kind !== 'time') move = rng.pick(others(habit));
      if (kind !== 'place') at = 'late';
    }
    if (slip && rng.next() < slip) move = rng.pick(DIRECTIONS);
    if (mistime && rng.next() < mistime) at = flip(at);
    return [move, at];
  };
};
const actorOnCue = (slip, mistime, slow) => cue({ line: 0.57, hi: 0.72, slip, mistime, slow });

// Level 8: holds a habit until Tragedy is `line` sure, steps away to split the Twins, then goes where
// neither claw is for as long as Tragedy stays sure (at most `most` crashes), and goes back.
// blind: forgets about Comedy's claw. The rest is for "people".
const dancer = ({ line = 0.765, wobble = 0, most = 9, blind = false, slip = 0, slow = 0 }) => () => {
  let habit = null;
  let away = 0;
  let now = null;
  return ({ guess, confidence, second, rng }) => {
    const uneven = () => line + wobble * (2 * rng.next() - 1);
    if (slow && rng.next() < slow) return null;
    if (slip && rng.next() < slip) return rng.pick(DIRECTIONS);
    habit ??= rng.pick(DIRECTIONS);
    now ??= uneven();
    if (guess !== habit && confidence >= 0.55) habit = guess; // a few slips can start a new habit
    const free = () => rng.pick(others(guess).filter((d) => blind || d !== second.guess));
    if (away) {
      if (guess === habit && confidence >= 0.55 && away <= most) {
        away += 1;
        return free();
      }
      away = 0;
      now = uneven();
    }
    if (guess !== habit || second.guess !== habit || confidence < now) return habit;
    away = 1;
    return free();
  };
};

// Level 9: knows how to beat every mask. It repeats a habit until the claw is on it and it's `line`
// sure (`again` right after a lie, while it's often still sure), then lies.
//   lies: 'same' = the plan: one lie, again and again, and a new one for the Critic. 'any' = no plan.
//   blind: masks it plays like the plain Counter. The rest is for "people": also mixing masks up.
const trouper = ({ line = 0.74, again = 0.6, lies = 'same', blind = [], wobble = 0, slip = 0, slow = 0, mistime = 0, mixup = 0 }) => () => {
  let habit = null;
  let usual = null; // its one lie
  let lied = false;
  let off = null; // how uneven the line is this time
  const told = new Set();
  const unused = (h) => others(h).filter((d) => !told.has(h + d));
  return (t) => {
    const { guess, confidence: c, closed, rng } = t;
    if (slow && rng.next() < slow) return null;
    const uneven = () => wobble * (2 * rng.next() - 1);
    off ??= uneven();
    const open = others(closed);
    if (slip && rng.next() < slip) return [rng.pick(open), rng.next() < mistime ? 'late' : 'early'];
    const part = blind.includes(t.part) || (mixup && rng.next() < mixup) ? 'counter' : t.part;
    habit ??= rng.pick(DIRECTIONS);
    const keep = (move) => {
      lied = false;
      return move;
    };
    const lie = (move) => {
      told.add(guess + move);
      off = uneven();
      lied = true;
      return move;
    };
    const away = open.filter((d) => d !== guess);
    let at = 'early';
    let move;
    if (closed && part !== 'conductor') move = c >= line + off ? lie(rng.pick(away)) : keep(guess);
    else if (part === 'conductor') move = c >= 0.55 ? lie(rng.pick(away)) : keep(guess);
    else if (part === 'doubter' && t.doubting) {
      habit = t.habit;
      move = keep(c >= 0.55 ? habit : guess);
    } else if (part === 'actor' && t.fake) move = keep(guess);
    else {
      if (guess !== habit && c >= 0.55) habit = guess;
      const now = part === 'prompter' || (part === 'actor' && t.watch) ? 0.55 : lied ? again : line + off;
      if (guess !== habit || c < now) move = keep(habit);
      else if (part === 'prompter') {
        move = keep(habit);
        at = 'late';
        off = uneven();
      } else if (part === 'critic') {
        const ways = away.filter((d) => !t.seen.includes(d));
        if (!ways.length) habit = others(habit).sort((a, b) => unused(b).length - unused(a).length)[0];
        move = ways.length ? lie(rng.pick(ways)) : keep(habit);
      } else {
        if (lies === 'any' || !usual || !away.includes(usual)) usual = rng.pick(away);
        move = lie(usual);
      }
    }
    if (mistime && rng.next() < mistime) at = flip(at);
    return [move, at];
  };
};

// Level 10: lies like Acts I and IV, remembers its lies in order, and strikes them when its face
// says so (`lying`: what the face shows. It never looks at `goes`, that's the secret).
//   order: false = strikes any spot it may lie to.  look: 'face', 'meter' (strikes the lie from the
//   mark on) or 'never' (always strikes the habit).  glass: false = forgets the reflection.
//   lies: 'same' = always wants the same spot.  roam: a new habit after every lie.
//   The rest is for "people": missing its smile, forgetting the order, mixing up left and right.
const FLIPPED = { left: 'right', right: 'left' };
const flipSide = (d) => FLIPPED[d] ?? d;
const selfKnower = ({ line = 0.66, wobble = 0, order = true, look = 'face', glass = true, lies = 'new', roam = false, miss = 0, forget = 0, mixup = 0, slip = 0, slow = 0 }) => () => {
  let habit = null;
  let mine = [];
  let round = 0;
  let off = null;
  return (t) => {
    const { guess, confidence: c, rng, seen } = t;
    if (t.role === 'run' && t.round !== round) {
      round = t.round;
      mine = [];
    }
    const remember = (d) => {
      if (t.role === 'run' && c >= 0.55 && d !== guess && !seen.includes(d)) mine.push(d);
      return d;
    };
    if (slow && rng.next() < slow) return null;
    if (slip && rng.next() < slip) return remember(rng.pick(DIRECTIONS));
    if (t.role === 'run') {
      habit ??= guess;
      if (guess !== habit && c >= 0.55 && !roam) habit = guess;
      off ??= wobble * (2 * rng.next() - 1);
      if (guess !== habit || c < line + off) return remember(habit);
      off = null;
      const ways = others(guess).filter((d) => !seen.includes(d));
      const to = lies === 'same' ? others(guess)[0] : rng.pick(ways);
      if (roam) habit = rng.pick(others(guess));
      return remember(to);
    }
    const hand = (d) => (t.mirrored && mixup && rng.next() < mixup ? flipSide(d) : d);
    const strikesLie = look === 'meter' ? t.watch : look === 'face' && t.lying && !(miss && rng.next() < miss);
    if (!strikesLie) return hand(guess);
    if (!order || (forget && rng.next() < forget)) return hand(rng.pick(t.spots));
    const lie = mine[t.told] ?? rng.pick(t.spots);
    return hand(t.mirrored && glass ? flipSide(lie) : lie);
  };
};

export const bots = {
  random: ({ rng }) => rng.pick(DIRECTIONS),
  alwaysLeft: () => 'left',
  alternating: ({ turn }) => (turn % 2 === 1 ? 'left' : 'right'),
  // Play along until it's more than 80% sure, then go anywhere else.
  followThenBreak: ({ guess, confidence, rng }) =>
    confidence > 0.8 ? rng.pick(others(guess)) : guess,
  // The Level 2 idea. Remember the move you keep repeating (your habit). When it expects a lie
  // and is sure of it, stay on your habit. When its doubt is unsure, go where it aims (as in
  // Level 1, an unsure guess isn't worth breaking). Otherwise play the Level 1 trick.
  doubleBluff: stateful(() => {
    let habit = null;
    return ({ guess, confidence, doubting, rng }) => {
      if (doubting && habit) return confidence >= 0.55 ? habit : guess;
      if (confidence > 0.7 && habit) return rng.pick(others(guess));
      habit = guess;
      return guess;
    };
  }),
  // The Level 3 idea: into the claw when its eyes say it's a fake, otherwise run at 70%.
  // (`fake` is what the mask shows. The second one misses 1 fake in 5.)
  readsEyes: ({ guess, confidence, fake, rng }) => (fake || confidence < 0.7 ? guess : rng.pick(others(guess))),
  missesSome: ({ guess, confidence, fake, rng }) => {
    if (fake) return rng.next() < 0.8 ? guess : rng.pick(others(guess));
    return confidence < 0.7 ? guess : rng.pick(others(guess));
  },
  // Tricks that must not beat Level 3.
  runAt70: ({ guess, confidence, rng }) => (confidence >= 0.7 ? rng.pick(others(guess)) : guess),
  runAtOnce: ({ guess, confidence, rng }) => (confidence >= 0.55 ? rng.pick(others(guess)) : guess),
  runOnceThenClaw: stateful(() => {
    let ran = false;
    return ({ guess, confidence, rng }) => {
      if (ran || confidence < 0.7) return guess;
      ran = true;
      return rng.pick(others(guess));
    };
  }),
  runClawRunClaw: stateful(() => {
    let k = 0;
    return ({ guess, confidence, rng }) => (confidence >= 0.55 && k++ % 2 === 0 ? rng.pick(others(guess)) : guess);
  }),
  // The Level 4 idea: two lies at 75%, never the same one twice, then teach it a new habit.
  // (It remembers its own lies, like a player who looks at the eyes on the floor.)
  newHabits: stateful(() => {
    const told = new Set();
    const left = (h) => others(h).filter((d) => !told.has(h + d));
    let habit = null;
    let lies = 0;
    return ({ guess, confidence, seen }) => {
      const go = (move) => {
        if (confidence >= 0.55 && move !== guess) told.add(guess + move);
        return move;
      };
      habit = habit ?? guess;
      if (lies >= 2) {
        // the side with the most unused lies, by a way out it hasn't seen
        const rank = (d) => left(d).length * 2 - (seen.includes(d) ? 1 : 0);
        habit = others(habit).sort((a, b) => rank(b) - rank(a))[0];
        lies = 0;
      }
      if (guess !== habit || confidence < 0.75) return go(habit);
      lies += 1;
      return go(left(habit)[0] ?? habit);
    };
  }),
  // The Level 5 idea, played perfectly: Level 4's plan, plus into the claw on every fake, and
  // never waiting in a real claw past the pin if there's still a new lie to tell.
  everything: stateful(() => planner({ line: 0.8, per: 2 })),
  everything3: stateful(() => planner({ line: 0.7, per: 3 })),
  // The same plan, but it never looks at its face.
  everythingButEyes: stateful(() => planner({ line: 0.8, per: 2, looks: false })),
  // The best trick found that never looks at its face: wait in the claw until two fakes are
  // caught on that side (so the rest must be real), then tell two lies.
  waitsForTwo: stateful(() => {
    const told = new Set();
    const caught = {};
    const left = (h) => others(h).filter((d) => !told.has(h + d));
    let habit = null;
    let lies = 0;
    let waited = 0;
    let shown = null; // last turn, and what it did
    return (turn) => {
      const { guess, confidence, watch, seen } = turn;
      if (shown?.fake && shown.move === shown.guess) caught[shown.guess] = (caught[shown.guess] ?? 0) + 1;
      const go = (move) => {
        if (confidence >= 0.55 && move !== guess) {
          told.add(guess + move);
          waited = 0;
        }
        shown = { fake: turn.fake, guess, move }; // (only used after the turn: BETRAYED tells you)
        return move;
      };
      habit = habit ?? guess;
      if (lies >= 2 || !left(habit).length) {
        habit = others(habit).sort((a, b) => left(b).length - left(a).length || seen.includes(a) - seen.includes(b))[0];
        lies = 0;
      }
      if (watch && (caught[guess] ?? 0) < 2 && waited < 8) {
        waited += 1;
        return go(guess);
      }
      if (guess !== habit || confidence < 0.6) return go(habit);
      lies += 1;
      return go(left(habit)[0] ?? habit);
    };
  }),
  // Looks at the eyes, but never changes its habit. It must not beat Level 4.
  oneHabit: ({ guess, confidence, seen, rng }) => {
    const ways = others(guess).filter((d) => !seen.includes(d));
    return confidence >= 0.75 && ways.length ? rng.pick(ways) : guess;
  },
  // Like a person who never looks at the floor: lies at a different point each time, and moves on
  // to another habit whenever it feels like it.
  ignoresTheEyes: stateful(() => {
    let habit = null;
    let lies = 0;
    let stay = 2;
    let line = 0.75;
    return ({ guess, confidence, rng }) => {
      habit = habit ?? guess;
      if (lies >= stay) {
        habit = rng.pick(others(habit));
        lies = 0;
        stay = 1 + rng.int(3);
      }
      if (guess !== habit || confidence < line) return habit;
      line = 0.66 + 0.16 * rng.next();
      lies += 1;
      return rng.pick(others(habit));
    };
  }),
  // The Level 6 idea: a song of three, broken the moment it's sure, landing inside the song.
  song3: stateful(singer({ n: 3 })),
  song2: stateful(singer({ n: 2, land: 'any' })),
  // Tricks and old plans that must not beat Level 6. (They never go to the closed spot.)
  randomOpen: ({ closed, rng }) => rng.pick(others(closed)),
  twoSpots: stateful(singer({ n: 2, line: 2 })), // back and forth, never lies
  songNoLies: stateful(singer({ n: 3, line: 2 })),
  songWaits70: stateful(singer({ n: 3, line: 0.7 })), // waits for a high meter, as in the acts before
  songWaits80: stateful(singer({ n: 3, line: 0.8 })),
  twoSpotsWait80: stateful(singer({ n: 2, land: 'any', line: 0.8 })),
  obeysThenRuns: ({ guess, confidence, closed, rng }) => (confidence >= 0.55 ? rng.pick(others(closed).filter((d) => d !== guess)) : guess),
  singsCarefully: stateful(person(0.03, 0.02, 0.15)),
  singsWell: stateful(person(0.08, 0.04, 0.3)),
  singsBadly: stateful(person(0.16, 0.06, 0.5)),
  // The Level 7 idea: lie about the place, build it up again, lie about the time.
  takesTurns: stateful(cue({})),
  // Tricks and old plans that must not beat Level 7.
  randomTimed: ({ rng }) => [rng.pick(DIRECTIONS), rng.pick(['early', 'late'])],
  sameCue: () => ['left', 'early'],
  placeOnly: stateful(cue({ how: ['place'] })),
  placeOnly65: stateful(cue({ how: ['place'], line: 0.65 })),
  timeOnly: stateful(cue({ how: ['time'] })),
  timeOnly65: stateful(cue({ how: ['time'], line: 0.65 })),
  bothAtOnce: stateful(cue({ how: ['both'] })),
  turnsWait70: stateful(cue({ line: 0.7 })),
  mixesAtRandom: stateful(cue({ how: 'random' })),
  cueCarefully: stateful(actorOnCue(0.03, 0.04, 0.02)),
  cueWell: stateful(actorOnCue(0.07, 0.09, 0.04)),
  cueBadly: stateful(actorOnCue(0.14, 0.16, 0.06)),
  // The Level 8 idea: hold, split them, dance while they crash.
  dances: stateful(dancer({})),
  // Tricks and old plans that must not beat Level 8.
  followThenBreak60: ({ guess, confidence, rng }) => (confidence >= 0.6 ? rng.pick(others(guess)) : guess), // watches only Tragedy
  neverRepeats: ({ second, rng }) => rng.pick(others(second.guess)), // watches only Comedy
  awayFromBoth: ({ guess, second, rng }) => rng.pick(others(guess).filter((d) => d !== second.guess)),
  oneCrash: stateful(dancer({ most: 1 })),
  splitsTooSoon: stateful(dancer({ line: 0.6 })),
  forgetsComedy: stateful(dancer({ blind: true })),
  dancesCarefully: stateful(dancer({ wobble: 0.02, slip: 0.04, slow: 0.02 })),
  dancesWell: stateful(dancer({ wobble: 0.04, slip: 0.09, slow: 0.04 })),
  dancesBadly: stateful(dancer({ wobble: 0.06, slip: 0.17, slow: 0.06 })),
  // The Level 9 idea: know every mask, and plan for the next one.
  plansAhead: stateful(trouper({})),
  noPlan: stateful(trouper({ lies: 'any' })),
  // Careless plans that must do much worse.
  allLikeAct1: stateful(trouper({ lies: 'any', again: 0.74, blind: ['doubter', 'actor', 'prompter', 'conductor', 'critic'] })),
  ...Object.fromEntries(['doubter', 'actor', 'prompter', 'conductor', 'critic'].map((p) => [`forgets_${p}`, stateful(trouper({ blind: [p] }))])),
  plansCarefully: stateful(trouper({ line: 0.72, wobble: 0.03, slip: 0.035, slow: 0.02, mistime: 0.04, mixup: 0.03 })),
  plansWell: stateful(trouper({ line: 0.72, wobble: 0.05, slip: 0.08, slow: 0.04, mistime: 0.09, mixup: 0.08 })),
  plansBadly: stateful(trouper({ line: 0.72, wobble: 0.08, slip: 0.15, slow: 0.06, mistime: 0.16, mixup: 0.2 })),
  // The Level 10 idea: remember your own lies, in order, and catch each one when its face shows it.
  knowsItself: stateful(selfKnower({})),
  knowsItself56: stateful(selfKnower({ line: 0.56 })),
  knowsItself74: stateful(selfKnower({ line: 0.74 })),
  roams: stateful(selfKnower({ roam: true })),
  // Tricks and old plans that must do much worse.
  strikesHabit: stateful(selfKnower({ look: 'never' })),
  metersOnly: stateful(selfKnower({ look: 'meter' })),
  anyOrder: stateful(selfKnower({ order: false })),
  sameLie: stateful(selfKnower({ lies: 'same' })),
  noGlass: stateful(selfKnower({ glass: false })),
  knowsCarefully: stateful(selfKnower({ wobble: 0.03, slip: 0.035, slow: 0.02, miss: 0.05, forget: 0.05, mixup: 0.05 })),
  knowsWell: stateful(selfKnower({ wobble: 0.05, slip: 0.08, slow: 0.04, miss: 0.12, forget: 0.12, mixup: 0.12 })),
  knowsBadly: stateful(selfKnower({ wobble: 0.08, slip: 0.15, slow: 0.06, miss: 0.25, forget: 0.25, mixup: 0.25 })),
};

export function playFight(level, bot, seed) {
  const fight = createFight(level, { seed });
  const rng = createRng(seed ^ 0x9e3779b9);
  const move = bot.make ? bot.make() : bot;
  while (!fight.state.over) {
    const turn = fight.startTurn();
    fight.resolve(...[move({ ...turn, rng })].flat()); // (a move, or a move and when)
  }
  return fight.state;
}

export function winRate(level, bot, fights = 2000) {
  let wins = 0;
  for (let i = 1; i <= fights; i++) {
    if (playFight(level, bot, i).winner === 'player') wins++;
  }
  return wins / fights;
}
