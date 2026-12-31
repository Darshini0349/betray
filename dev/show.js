// Dev-only: plays the three acts by themselves with real key presses, for screenshots and checks.
//   const { createShow } = await import('/dev/show.js');
//   const S = createShow(window.__betray);
//   S.start(1); S.until((d) => d.state.result === 'grab'); await S.D.shotFull('acts/grab');
//   S.play(1)   // the whole act, won
//   S.start(1, { boss: 'twins' }); S.play(1)   // Act I against another boss
//   S.start(2, { rank: 2 })                    // The Chase, fight II. Fight III: also bosses: { chase: { rank: 2 } }
//   S.start(3, { rank: 2, act: 4 })            // The Mirror, fight II. Fight III: also bosses: { mirror: { rank: 2 } }

import { createDriver } from './drive.js';

const KEY = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown' };
const STEP = 1 / 60;

export function createShow(A) {
  const D = createDriver(A);
  const key = (dir, type = 'keydown') => window.dispatchEvent(new KeyboardEvent(type, { code: KEY[dir] ?? dir, bubbles: true }));
  const dbg = () => A.screen.debug();

  // taught: skip the live help. moves: what the boss remembers from the acts before.
  function start(act, { taught = true, retry = false, boss = null, rank = 1, daily = null, ...show } = {}) {
    A.save.set({ show: { act: 3, moves: { 1: { left: 7, right: 12, up: 4, down: 3 }, 2: { left: 5, right: 9, up: 6 } }, best: 0, close: 0, lies: 0, tries: {}, lost: {}, taught: taught ? { 1: true, 2: true, 3: true } : {}, bosses: boss && taught ? { [boss]: { taught: true } } : {}, ...show } });
    A.go('act', { act, retry, boss, rank, daily }, { instant: true });
    A.step(0.5);
    if (!retry) {
      key('Space');
      A.step(0.4);
    }
  }

  // Step until test(debug) is true, playing with `bot` if there is one.
  function until(test, { bot = null, max = 60 } = {}) {
    for (let t = 0; t < max; t += STEP) {
      if (A.screenName !== 'act') return false;
      if (test(dbg())) return true;
      bot?.(dbg());
      A.skip(STEP);
    }
    return false;
  }

  // Act I: what a good player does against each boss, from what can be seen on the stage.
  function wise(s, boss, pot) {
    const spots = ['up', 'left', 'right', 'down'];
    const free = spots.find((d) => !s.claws.includes(d) && d !== s.closed);
    const sure = s.sure >= 0.55;
    if (boss === 'conductor') {
      const song = ['left', 'right', 'up'];
      return sure && s.pot >= pot ? (song.find((d) => d !== s.closed && !s.claws.includes(d)) ?? free) : song[(song.indexOf(s.closed) + 1) % 3];
    }
    if (boss === 'actor' && s.watch) return s.fake || s.pot < 2 ? s.guess : free;
    if (boss === 'twins') return s.agree ? (s.ready && s.pot >= pot ? free : s.guess) : sure ? free : s.guess;
    return sure && s.pot >= pot ? free : s.guess;
  }

  // Plays well: close calls until the pot is `pot`, then a lie. lose: does nothing.
  function bot(act, { pot = 3 } = {}) {
    const other = (list, no) => list.find((d) => d !== no);
    let down = null;
    return (d) => {
      const s = d.state;
      if (d.phase !== 'play' || d.banner || d.freeze > 0) return;
      const lie = s.sure >= 0.55 && s.pot >= pot;
      if (act === 1) {
        if (s.phase === 'choose' && (s.t > 0.25 || d.help?.hold)) key(wise(s, d.boss, pot));
        else if (s.phase === 'last' && s.t > 0.5) key(other(['up', 'left', 'right', 'down'], s.guess));
      } else if (act === 2) {
        const left = s.clock - s.t;
        const free = ['left', 'right', 'up'].find((m) => !s.claws.includes(m) && m !== s.closed);
        const away = lie && free;
        if (s.phase === 'come' && !s.way && (away ? left < 0.7 : left <= s.window * 0.5)) key(away ? free : s.guess);
        else if (s.phase === 'leap' && left <= s.window * 0.5) key('up');
      } else {
        const go = (m) => {
          key(m);
          if (down && down !== m) key(down, 'keyup');
          down = m;
        };
        if (s.phase === 'last' && s.t > 1) go(s.favourite);
        else if (s.phase === 'wait' && s.t > 0.2) go(['left', 'up', 'right'].find((m) => m !== s.at));
        else if (s.phase === 'hold' && down) {
          if (s.aim === s.at && s.leaping <= 0 && s.pot >= pot) {
            key(down, 'keyup');
            down = null;
          } else if (s.pot >= pot && s.leaping <= 0 && !s.lean && s.at !== s.aim) go(s.at);
        } else if (s.phase === 'rest' && down) {
          key(down, 'keyup');
          down = null;
        }
      }
    };
  }

  // Does what the live help says, while time stands still for it.
  let held = null;
  function follow(act, s) {
    const other = (list, no) => list.find((d) => d !== no);
    const lie = s.sure >= 0.55 && s.pot >= 2;
    if (act === 1) key(lie ? other(['up', 'left', 'right', 'down'], s.guess) : s.guess);
    else if (act === 2) key(lie ? other(['left', 'right', 'up'], s.guess) : s.guess);
    else if (s.phase === 'hold' && s.aim === s.at) key(held, 'keyup');
    else {
      if (held) key(held, 'keyup'); // like most people: let go first, then press the next one
      held = s.phase === 'wait' ? other(['left', 'up', 'right'], s.at) : s.at;
      key(held);
    }
  }

  function play(act, opts) {
    const b = bot(act, opts);
    const done = until((d) => d.state.over, { bot: b, max: 150 });
    return { done, won: dbg().state?.won, time: Math.round(dbg().state?.time), you: dbg().state?.you };
  }

  return { D, key, dbg, start, until, bot, follow, play };
}

// tour() takes longer than one browser call may: start it with go(), then ask window.__tour.
export function go(A, tag, opts) {
  window.__tour = 'running';
  tour(A, tag, opts).then(
    (n) => (window.__tour = `done: ${n} pictures at ${innerWidth}x${innerHeight}`),
    (e) => (window.__tour = `failed: ${e.stack}`),
  );
}

// Every kind of picture of the show at this window size, saved as acts/<tag>-01 ... and one sheet.
export async function tour(A, tag, { cols = 4, width = 480 } = {}) {
  const S = createShow(A);
  const names = [];
  const shot = async () => {
    const name = `acts/${tag}-${String(names.length + 1).padStart(2, '0')}`;
    await S.D.shotFull(name);
    names.push(name);
  };
  const keep = A.save.data.show;
  A.save.set({ show: undefined });
  A.go('title', {}, { instant: true });
  A.step(0.3);
  await shot();
  for (const act of [1, 2, 3]) {
    S.start(act, { taught: false });
    A.go('act', { act }, { instant: true });
    A.step(0.6);
    await shot(); // the note
    S.key('Space');
    A.step(0.4);
    S.until((d) => d.help?.hold, { max: 6 });
    await shot(); // the live help
    S.start(act);
    const b = S.bot(act);
    if (act === 1) S.until((d) => d.state.result === 'grab' && d.state.pot === 3 && d.state.t > 0.08, { bot: b });
    if (act === 2) S.until((d) => d.state.phase === 'come' && d.state.pot === 2 && d.state.clock - d.state.t < d.state.window * 0.8, { bot: b });
    if (act === 3) S.until((d) => d.state.phase === 'hold' && d.state.pot === 3, { bot: b });
    await shot();
    S.until((d) => d.state.result === 'lie' && d.state.t > 0.12, { bot: b });
    await shot();
    S.until((d) => d.banner && d.banner.t > 0.4, { bot: b });
    await shot();
    S.until((d) => ['last', 'leap'].includes(d.state.phase) && d.state.t > 0.45, { bot: b });
    await shot();
  }
  for (const [after, t] of [[1, 1], [2, 4.4], [3, 5.6]]) {
    A.go('story', { after }, { instant: true });
    A.step(t);
    await shot();
  }
  A.save.set({ show: { act: 4, best: 31, close: 34, tries: { 1: 2, 2: 3, 3: 1 } } });
  A.go('final', {}, { instant: true });
  A.step(0.5);
  await shot();
  A.save.set({ show: { act: 2, lost: { 1: 3 }, taught: { 1: true } } });
  A.go('title', {}, { instant: true });
  A.step(0.3);
  document.querySelector('.btn-play').click();
  await shot(); // the three acts
  S.start(1, { lost: { 1: 3 } });
  for (let i = 0; i < 1500 && !document.querySelector('.lost-card'); i++) A.skip();
  await shot(); // lost
  A.save.set({ show: keep });
  await S.D.sheet(names, `acts/${tag}`, { cols, width });
  return names.length;
}
