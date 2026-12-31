// How often do different players win? sd = how badly they time things (s); react = seconds to see and act.
const base = '../src/show/'; // run: node dev/showBots.mjs (the sizes of the mistakes are guesses)
const { createClaw, SPOTS } = await import(base + 'claw.js');
const { MINDS } = await import(base + 'minds.js');
const { createChase, WAYS } = await import(base + 'chase.js');
const { createMirror, MIRRORS } = await import(base + 'mirror.js');
const N = 400, dt = 1 / 60;
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2832 * Math.random());
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const players = { masher: { sd: 0.2, react: 0.35, mash: true }, careful: { sd: 0.1, react: 0.4, never: true }, novice: { sd: 0.13, react: 0.42, pot: 2, slip: 0.12 }, okay: { sd: 0.085, react: 0.34, pot: 3, slip: 0.05 }, good: { sd: 0.05, react: 0.28, pot: 4, slip: 0.02 } };

// misread: how often a player looks at the Actor's eyes and gets it wrong. careful: never lies.
const MISREAD = { masher: 0.5, careful: 0.5, novice: 0.2, okay: 0.07, good: 0.02 };
const claw = (boss) => (p, seed, who) => {
  const g = createClaw({ seed, boss }); const s = g.state; let plan = null, turn = 0;
  const song = [...SPOTS].sort(() => Math.random() - 0.5).slice(0, 3); // for the Conductor
  while (!s.over && s.time < 400) {
    if (s.turn !== turn && (s.phase === 'choose' || s.phase === 'last')) { turn = s.turn; plan = { at: p.react + Math.abs(gauss()) * 0.12 + (s.watch ? 0.12 : 0) }; }
    if (s.phase === 'choose' && plan && s.t >= plan.at) {
      const open = SPOTS.filter((d) => d !== s.closed), free = open.filter((d) => !s.claws.includes(d));
      const sure = s.sure >= 0.55, strong = s.pot >= p.pot;
      let dir = s.guess; // going along with it
      if (p.mash) dir = pick(open);
      else if (boss === 'conductor') dir = !p.never && s.claws.length && strong ? (free.find((d) => song.includes(d)) ?? free[0]) : song[(song.indexOf(s.closed) + 1) % 3];
      else if (p.never) dir = s.guess;
      else if (s.watch) { const fake = Math.random() < MISREAD[who] ? !s.fake : s.fake; dir = fake || s.pot < Math.min(2, p.pot) ? s.guess : pick(free); }
      else if (boss === 'twins') dir = s.agree ? (s.ready && strong ? pick(free) : s.guess) : sure ? pick(free) : s.guess;
      else if (sure && strong) dir = pick(free);
      if (Math.random() < (p.slip ?? 0)) dir = pick(open);
      plan = null; g.press(dir);
    } else if (s.phase === 'last' && plan && s.t >= 0.6) { plan = null; const was = s.guess; g.press(pick(SPOTS.filter((d) => d !== was))); }
    g.update(dt); g.events();
  }
  return s;
};
function chase(p, seed) {
  const g = createChase({ seed, habits: { left: 5, right: 9, up: 4 } }); const s = g.state; let plan = null, n = 0;
  while (!s.over && s.time < 400) {
    if (s.count !== n) { n = s.count; plan = null;
      if (s.phase === 'come') {
        let way = s.guess, lie = p.mash || (!p.never && s.sure >= 0.55 && s.pot >= p.pot);
        if (p.mash) way = pick(WAYS); else if (lie) way = pick(WAYS.filter((w) => w !== s.guess));
        if (Math.random() < (p.slip ?? 0)) way = pick(WAYS);
        plan = { way, at: way === s.guess && !p.mash ? s.clock - (s.window * 0.5 + gauss() * p.sd) : p.react + 0.2 };
      } else if (s.phase === 'leap') plan = { way: 'up', at: s.clock - (s.window * 0.5 + gauss() * p.sd) };
    }
    if (plan && s.t >= plan.at) { g.press(plan.way); plan = null; }
    g.update(dt); g.events();
  }
  return s;
}
function mirror(p, seed) {
  const g = createMirror({ seed, habits: { left: 15, right: 22, up: 12 } }); const s = g.state; let plan = null, wait = 0, tries = 0;
  while (!s.over && s.time < 400) {
    if (s.phase === 'last') { if (s.t > 1.2) g.hold(Math.random() < 0.7 ? s.favourite : pick(MIRRORS)); }
    else if (s.phase === 'wait') { plan = null; if (s.t > p.react + 0.2) g.hold(p.mash ? pick(MIRRORS) : pick(MIRRORS.filter((m) => m !== s.at))); }
    else if (s.phase === 'hold') {
      if (p.mash) { if (s.held > 0.6 + Math.random()) g.letGo(); }
      else if (!plan) {
        const enough = s.pot >= p.pot + 1 || s.warned;
        if (enough && s.leaping <= 0 && s.at !== s.aim && !s.lean) plan = { to: Math.random() < (p.slip ?? 0) ? pick(MIRRORS) : s.fakes.length && Math.random() < (p.slip ?? 0) * 2 ? pick(MIRRORS) : s.at, at: s.time + p.react * 0.7 + Math.abs(gauss()) * p.sd };
        else if (s.at === s.aim && s.leaping <= 0) g.hold(pick(MIRRORS.filter((m) => m !== s.at)));
      } else if (!plan.moved && s.time >= plan.at) { g.hold(plan.to); plan.moved = s.time + 0.13 + Math.abs(gauss()) * p.sd; }
      else if (plan.moved && s.time >= plan.moved) { g.letGo(); plan = null; }
    }
    g.update(dt); g.events();
  }
  return s;
}
for (const [name, play] of Object.entries({ ...Object.fromEntries(Object.keys(MINDS).map((b) => [b, claw(b)])), chase, mirror })) {
  console.log(name);
  for (const [who, p] of Object.entries(players)) {
    if (p.never && name === 'mirror') continue;
    let w = 0, t = 0, close = 0, lies = 0, hits = 0, best = 0;
    for (let i = 0; i < N; i++) { const s = play(p, i * 7 + 1, who); w += s.won; t += s.time; close += s.close; lies += s.lies; hits += s.hits; best += s.best; }
    console.log(`  ${who.padEnd(8)} wins ${(100 * w / N).toFixed(0).padStart(3)}%  ${(t / N).toFixed(0)}s  close ${(close / N).toFixed(1)}  lies ${(lies / N).toFixed(1)}  hits ${(hits / N).toFixed(1)}  best ${(best / N).toFixed(0)}`);
  }
}
