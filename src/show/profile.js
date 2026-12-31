// WHAT KIND OF PLAYER ARE YOU? Pure: it reads a diary of your last moves and says what it sees.
// It only watches. No boss uses it, so it can't make a fight harder.
//
// The diary is one short text in the save (run.diary). Every fight starts with the number of its boss
// (MARKS), then comes one letter per move:
//   l r u d   you went along, or nothing was at stake
//   L R U D   you tried to fool it while it was sure
//   < > ^ v   you tried to fool it too early
// Moves the live help told you to make are left out: they say nothing about you.
//
//   remember(run, who, path)   the run with one more fight in its diary
//   analyse(diary)             { moves, ways, top, switches, restless, tries, early, wait, patience, lieWay, pattern, type }
//   typeOf(run)                the kind of player, or null while it knows too little

export const MARKS = { counter: '1', chase: '2', conductor: '3', actor: '4', twins: '5' };
export const DIARY_MAX = 96; // characters: about the last four fights
export const ENOUGH = 15; // moves, before it says anything about you
export const WAYS = ['left', 'up', 'right', 'down'];

const LETTERS = { along: { left: 'l', right: 'r', up: 'u', down: 'd' }, lie: { left: 'L', right: 'R', up: 'U', down: 'D' }, early: { left: '<', right: '>', up: '^', down: 'v' } };
const READ = Object.fromEntries(Object.entries(LETTERS).flatMap(([kind, of]) => Object.entries(of).map(([way, letter]) => [letter, { way, kind }])));

// how: 'along' | 'lie' | 'early'
export const letter = (way, how = 'along') => LETTERS[how][way];

// Only letters we know, and a cut diary starts with a whole fight mark again.
export function tidyDiary(text) {
  if (typeof text !== 'string') return '';
  const clean = text.replace(/[^1-5lrudLRUD<>^v]/g, '');
  if (clean.length <= DIARY_MAX) return /^[1-5]/.test(clean) ? clean : '';
  const cut = clean.slice(-(DIARY_MAX - 1));
  if (/^[1-5]/.test(cut)) return cut;
  const marks = clean.slice(0, -(DIARY_MAX - 1)).match(/[1-5]/g);
  return marks ? marks.at(-1) + cut : '';
}

export function remember(run, { act = 1, boss = null } = {}, path = '') {
  const mark = MARKS[boss ?? (act === 2 ? 'chase' : 'counter')];
  if (!path || act === 3) return run; // in Act III you hold the claw: there it's the boss who runs
  return { ...run, diary: tidyDiary(`${run.diary ?? ''}${mark}${path}`) };
}

// [{ mark, moves: [{ way, kind }] }]
const fights = (diary) => [...diary.matchAll(/([1-5])([^1-5]*)/g)].map(([, mark, path]) => ({ mark, moves: [...path].map((c) => READ[c]) }));

// The sequence that fills the most of your moves: 2 to 5 moves, not all the same way, and not itself a shorter
// one twice. Somebody who presses anything repeats a little too, by chance: `share` has to be above that.
const PATTERN = { from: 2, to: 5, times: { 2: 5, 3: 3, 4: 3, 5: 3 }, share: 0.3 };
const repeats = (w) => (w.length === 4 && w[0] === w[2] && w[1] === w[3]) || w.every((x) => x === w[0]);

function findPattern(list, total) {
  const seen = new Map();
  list.forEach(({ moves }, f) => {
    for (let n = PATTERN.from; n <= PATTERN.to; n++) {
      for (let i = 0; i + n <= moves.length; i++) {
        const part = moves.slice(i, i + n);
        const ways = part.map((m) => m.way);
        const key = ways.join();
        const it = seen.get(key) ?? { ways, times: 0, lies: 0, fight: -1, free: 0 };
        if (it.fight === f && i < it.free) continue; // the same moves don't count twice
        Object.assign(it, { times: it.times + 1, lies: it.lies + (part.at(-1).kind === 'along' ? 0 : 1), fight: f, free: i + n });
        seen.set(key, it);
      }
    }
  });
  let best = null;
  for (const it of seen.values()) {
    const n = it.ways.length;
    if (it.times < PATTERN.times[n] || (it.times * n) / total < PATTERN.share || repeats(it.ways)) continue;
    // "right, right, LEFT" and "LEFT, right, right" are one habit: the one that ends with the lie says it better.
    const score = it.times * n + (it.lies * 2 >= it.times ? n + 0.5 : 0);
    if (!best || score > best.score) best = { ways: it.ways, times: it.times, share: (it.times * n) / total, score };
  }
  return best && { ways: best.ways, times: best.times, share: best.share };
}

const share = (part, all) => (all ? part / all : 0);

export function analyse(diary) {
  const list = fights(tidyDiary(diary));
  const count = { left: 0, up: 0, right: 0, down: 0 };
  const lied = { left: 0, up: 0, right: 0, down: 0 };
  let moves = 0;
  let could = 0; // moves where you could have stayed in the same place
  let switched = 0;
  let quiet = 0; // the same, but only where no lie was involved: every lie makes you switch, there and back
  let wandered = 0;
  let lies = 0;
  let early = 0;
  let chosen = 0; // lies where the way was your own choice
  let waited = 0;
  let free = 0; // the same two, only against bosses that let you lie when you like
  let freeWaited = 0;
  for (const { mark, moves: path } of list) {
    let calm = 0; // moves since your last try
    path.forEach(({ way, kind }, i) => {
      moves += 1;
      count[way] += 1;
      if (i && mark !== MARKS.conductor) {
        could += 1; // (the Conductor closes your last spot: there everybody has to switch)
        const moved = way !== path[i - 1].way ? 1 : 0;
        switched += moved;
        if (kind !== 'lie' && path[i - 1].kind !== 'lie') {
          quiet += 1;
          wandered += moved;
        }
      }
      if (kind === 'along') {
        calm += 1;
        return;
      }
      if (kind === 'lie') lies += 1;
      else early += 1;
      waited += calm;
      if (mark === MARKS.counter || mark === MARKS.chase) {
        free += 1;
        freeWaited += calm;
      }
      calm = 0;
      if (mark !== MARKS.actor) {
        chosen += 1; // (against the Actor the fake claw decides the way)
        lied[way] += 1;
      }
    });
  }
  const most = (counts) => WAYS.reduce((a, b) => (counts[b] > counts[a] ? b : a));
  const tried = lies + early;
  const lieWay = most(lied);
  const seen = {
    moves,
    ways: Object.fromEntries(WAYS.map((w) => [w, share(count[w], moves)])),
    top: moves ? most(count) : null,
    switches: could ? switched / could : null,
    restless: quiet ? wandered / quiet : null,
    tries: share(tried, moves),
    early: share(early, tried),
    wait: tried ? waited / tried : null, // moves you go along before a try
    patience: free >= 3 ? freeWaited / free : null,
    lieWay: chosen >= 3 && lied[lieWay] / chosen > 0.5 ? { way: lieWay, share: lied[lieWay] / chosen } : null,
    pattern: findPattern(list, moves),
  };
  return { ...seen, type: moves < ENOUGH ? null : kindOf(seen) };
}

// The first one that fits. Every line can be seen in the numbers above.
export const LIMITS = { clock: 0.75, wind: 0.55, shadow: 0.12, spark: 0.4, spider: 2.5 };
function kindOf({ restless, tries, early, patience, pattern }) {
  if (pattern?.share >= LIMITS.clock && tries >= LIMITS.shadow) return 'clock';
  if (restless === null ? !pattern : restless >= LIMITS.wind) return 'wind'; // (null: only the Conductor, who wants a pattern)
  if (tries < LIMITS.shadow) return 'shadow';
  if (early >= LIMITS.spark) return 'spark';
  return patience >= LIMITS.spider ? 'spider' : 'fox';
}

export const TYPES = {
  shadow: { name: 'The Shadow', line: 'You follow the claw, and you almost never lie.', tip: 'When it’s sure of you, go somewhere else. Only a lie can hurt it.' },
  spark: { name: 'The Spark', line: 'You lie before it trusts you.', tip: 'Wait until it’s sure of you. Then the same lie works.' },
  wind: { name: 'The Wind', line: 'You’re always somewhere else.', tip: 'It’s hardly ever sure of you, so a lie can’t work. Stay with one way first.' },
  clock: { name: 'The Clock', line: 'You do the same again and again.', tip: 'Good for making it sure. But the Conductor would hear your pattern.' },
  spider: { name: 'The Spider', line: 'You wait, you wait, and then you strike.', tip: 'Your lies are strong. Watch your health while you wait.' },
  fox: { name: 'The Fox', line: 'You mix truth and lies.', tip: 'Let it trust you one move longer now and then. Then your lie is stronger.' },
};

export const typeOf = (run) => analyse(run.diary ?? '').type;

// 0.38 -> "4 in 10"
export const inTen = (part) => `${Math.round(part * 10)} in 10`;
