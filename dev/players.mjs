// Test players for the three acts and the bosses of Act I: showBots.mjs and fairBots.mjs use them.
// sd = how badly they time things (s); react = seconds to see and act; slip = how often they press just anything;
// hasty = how often they lie too early. The sizes of the mistakes are guesses.
//   play(player, seed, { slow, harm, twists, power, uses }) -> the state of the finished game
const base = '../src/show/';
const { createClaw, SPOTS } = await import(base + 'claw.js');
const { MINDS } = await import(base + 'minds.js');
const { createChase, WAYS } = await import(base + 'chase.js');
const { createMirror, MIRRORS } = await import(base + 'mirror.js');
const { withPower } = await import(base + 'powers.js');
const dt = 1 / 60;
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2832 * Math.random());
const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const players = { masher: { sd: 0.2, react: 0.35, mash: true }, careful: { sd: 0.1, react: 0.4, never: true }, beginner: { sd: 0.2, react: 0.75, pot: 2, slip: 0.2, hasty: 0.2 }, novice: { sd: 0.13, react: 0.42, pot: 2, slip: 0.12 }, okay: { sd: 0.085, react: 0.34, pot: 3, slip: 0.05 }, good: { sd: 0.05, react: 0.28, pot: 4, slip: 0.02 } };

// misread: how often a player looks at the Actor's eyes and gets it wrong. careful: never lies.
const MISREAD = { masher: 0.5, careful: 0.5, beginner: 0.3, novice: 0.2, okay: 0.07, good: 0.02 };
export const newSong = () => [...SPOTS].sort(() => Math.random() - 0.5).slice(0, 3);
// When they use their power: slow time when it's furious, the stand-in when they're nearly dead, and the
// double lie with a strong lie ready.
function usePower(g, p, strong) {
  const s = g.state;
  if (!g.power?.can() || p.mash) return;
  const { id } = g.power;
  if (id === 'slow' ? s.stage === 2 || s.last : id === 'standin' ? s.you < 40 : strong && s.sure >= 0.55 && s.pot >= Math.min(4, p.pot + 1)) g.power.use();
}
const claw = (boss) => (p, seed, { power = null, uses = 1, ...ease } = {}) => {
  const who = Object.keys(players).find((k) => players[k] === p);
  const g = withPower(createClaw({ seed, boss, ...ease }), power, uses); const s = g.state; let plan = null, turn = 0;
  const song = p.song ?? newSong(); // for the Conductor
  while (!s.over && s.time < 400) {
    if (s.turn !== turn && (s.phase === 'choose' || s.phase === 'last')) { turn = s.turn; plan = { at: p.react + Math.abs(gauss()) * 0.12 + (s.watch ? 0.12 : 0) }; }
    if (s.phase === 'choose' && plan && s.t >= plan.at) {
      const open = SPOTS.filter((d) => d !== s.closed), free = open.filter((d) => !s.claws.includes(d));
      // NO METER: they read its smile, and sometimes wrongly
      const sure = ease.twists?.includes('blind') && Math.random() < MISREAD[who] ? s.sure < 0.55 : s.sure >= 0.55, strong = s.pot >= p.pot;
      usePower(g, p, true);
      let dir = s.guess; // going along with it
      if (p.mash) dir = pick(open);
      else if (boss === 'conductor') dir = !p.never && s.claws.length && strong ? (free.find((d) => song.includes(d)) ?? free[0]) : song[(song.indexOf(s.closed) + 1) % 3];
      else if (p.never) dir = s.guess;
      else if (s.watch) { const fake = Math.random() < MISREAD[who] ? !s.fake : s.fake; dir = fake || s.pot < Math.min(2, p.pot) ? s.guess : pick(free); }
      else if (boss === 'twins') dir = s.agree ? (s.ready && strong ? pick(free) : s.guess) : sure ? pick(free) : s.guess;
      else if (sure && strong) dir = pick(free);
      if (!sure && s.claws.length && Math.random() < (p.hasty ?? 0)) dir = pick(free);
      if (Math.random() < (p.slip ?? 0)) dir = pick(open);
      plan = null; g.press(dir);
    } else if (s.phase === 'last' && plan && s.t >= 0.6) { plan = null; const was = s.guess; g.press(pick(SPOTS.filter((d) => d !== was))); }
    g.update(dt); g.events();
  }
  return s;
};
function chase(p, seed, { power = null, uses = 1, ...ease } = {}) {
  const who = Object.keys(players).find((k) => players[k] === p);
  const g = withPower(createChase({ seed, habits: { left: 5, right: 9, up: 4 }, ...ease }), power, uses); const s = g.state; let plan = null, n = 0;
  while (!s.over && s.time < 400) {
    if (s.count !== n) { n = s.count; plan = null;
      if (s.phase === 'come') {
        let way = s.guess, lie = p.mash || (!p.never && s.sure >= 0.55 && s.pot >= p.pot);
        const blind = ease.twists?.length && Math.random() < MISREAD[who];
        if (s.closed && !blind && !p.mash) lie = false;
        // Two claws, or a closed way: sometimes they only see the first claw. (As often as they misread the Actor.)
        if (p.mash) way = pick(WAYS); else if (lie) way = pick(WAYS.filter((w) => !(blind ? [s.guess] : s.claws).includes(w)));
        if (Math.random() < (p.slip ?? 0)) way = pick(WAYS);
        plan = { way, at: way === s.guess && !p.mash ? s.clock - (s.window * 0.5 + gauss() * p.sd) : p.react + 0.2 };
      } else if (s.phase === 'leap') plan = { way: 'up', at: s.clock - (s.window * 0.5 + gauss() * p.sd) };
    }
    usePower(g, p, plan && !s.claws.includes(plan.way));
    if (plan && s.t >= plan.at) { g.press(plan.way); plan = null; }
    g.update(dt); g.events();
  }
  return s;
}
// In the dark they remember where it is (think). At every leap and every swap they may lose it, as often as they
// misread the Actor: that is a guess. probe: they don't follow it, they point at one mirror, look, and try the next.
function mirror(p, seed, { power = null, uses = 1, probe = false, ...ease } = {}) {
  const who = Object.keys(players).find((k) => players[k] === p);
  let think = 'up';
  const follow = (e, s) => {
    if (!s.dark) return;
    if ((e.type !== 'leap' && e.type !== 'trade') || Math.random() < MISREAD[who]) return;
    if (e.type === 'leap') think = e.to;
    else if (e.pair.includes(think)) think = e.pair.find((m) => m !== think);
  };
  const g = withPower(createMirror({ seed, habits: { left: 15, right: 22, up: 12 }, ...ease }), power, uses); const s = g.state; let plan = null, wait = 0, tries = 0;
  while (!s.over && s.time < 400) {
    if (!s.dark) think = s.at;
    if (s.phase === 'last') { if (s.t > 1.2) g.hold(Math.random() < 0.7 ? s.favourite : pick(MIRRORS)); }
    else if (s.phase === 'wait') { plan = null; if (s.t > p.react + 0.2) g.hold(p.mash ? pick(MIRRORS) : pick(MIRRORS.filter((m) => m !== s.at))); }
    else if (s.phase === 'hold') {
      if (p.mash) { if (s.held > 0.6 + Math.random()) g.letGo(); }
      else if (!plan) {
        const enough = s.pot >= p.pot + 1 || s.warned;
        const still = s.leaping <= 0 && s.trading <= 0 && s.trades <= 0;
        if (enough && still && think !== s.aim && (s.dark || !s.lean)) plan = { to: Math.random() < (p.slip ?? 0) ? pick(MIRRORS) : s.fakes.length && Math.random() < (p.slip ?? 0) * 2 ? pick(MIRRORS) : think, at: s.time + p.react * 0.7 + Math.abs(gauss()) * p.sd };
        else if (think === s.aim && still) g.hold(pick(MIRRORS.filter((m) => m !== think)));
      } else if (!plan.moved && s.time >= plan.at) { g.hold(plan.to); plan.moved = s.time + (probe && s.dark ? p.react * 0.8 : 0.13) + Math.abs(gauss()) * p.sd; }
      else if (plan.moved && s.time >= plan.moved && probe && s.dark && s.at !== s.aim && !(s.fakes.includes(s.aim) && Math.random() < MISREAD[who])) plan = { to: MIRRORS.find((m) => m !== s.aim && m !== s.known) ?? think, at: s.time };
      else if (plan.moved && s.time >= plan.moved) { g.letGo(); plan = null; }
    }
    g.update(dt); for (const e of g.events()) follow(e, s);
  }
  return s;
}
export const games = { ...Object.fromEntries(Object.keys(MINDS).map((b) => [b, claw(b)])), chase, mirror };
