// How often do different players win? sd = how badly they time things (s); react = seconds to see and act.
const base = '../src/show/'; // run: node dev/showBots.mjs (the sizes of the mistakes are guesses)
const { createClaw, SPOTS } = await import(base + 'claw.js');
const { createChase, WAYS } = await import(base + 'chase.js');
const { createMirror, MIRRORS } = await import(base + 'mirror.js');
const N = 400, dt = 1 / 60;
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2832 * Math.random());
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const players = { masher: { sd: 0.2, react: 0.35, mash: true }, careful: { sd: 0.1, react: 0.4, never: true }, novice: { sd: 0.13, react: 0.42, pot: 2, slip: 0.12 }, okay: { sd: 0.085, react: 0.34, pot: 3, slip: 0.05 }, good: { sd: 0.05, react: 0.28, pot: 4, slip: 0.02 } };

function claw(p, seed) {
  const g = createClaw({ seed }); const s = g.state; let plan = null, turn = 0;
  while (!s.over && s.time < 400) {
    if (s.turn !== turn && (s.phase === 'choose' || s.phase === 'last')) { turn = s.turn; plan = { at: p.react + Math.abs(gauss()) * 0.12 }; }
    if (s.phase === 'choose' && plan && s.t >= plan.at) {
      let dir = s.guess;
      if (p.mash) dir = pick(SPOTS);
      else if (s.sure >= 0.55 && s.pot >= p.pot && !p.never) dir = pick(SPOTS.filter((d) => d !== s.guess));
      if (Math.random() < (p.slip ?? 0)) dir = pick(SPOTS);
      plan = null; g.press(dir);
      if (s.phase === 'inside') plan = { jump: s.shut - (s.window * 0.55 + gauss() * p.sd) };
    } else if (s.phase === 'inside' && plan && s.t >= plan.jump) { plan = null; g.press('left'); }
    else if (s.phase === 'last' && plan && s.t >= 0.6) { plan = null; const was = s.guess; g.press(pick(SPOTS.filter((d) => d !== was))); }
    g.update(dt); g.events();
  }
  return s;
}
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
for (const [name, play] of Object.entries({ claw, chase, mirror })) {
  console.log(name);
  for (const [who, p] of Object.entries(players)) {
    if (p.never && name === 'mirror') continue;
    let w = 0, t = 0, close = 0, lies = 0, hits = 0, best = 0;
    for (let i = 0; i < N; i++) { const s = play(p, i * 7 + 1); w += s.won; t += s.time; close += s.close; lies += s.lies; hits += s.hits; best += s.best; }
    console.log(`  ${who.padEnd(8)} wins ${(100 * w / N).toFixed(0).padStart(3)}%  ${(t / N).toFixed(0)}s  close ${(close / N).toFixed(1)}  lies ${(lies / N).toFixed(1)}  hits ${(hits / N).toFixed(1)}  best ${(best / N).toFixed(0)}`);
  }
}
