// The bosses of Act I (src/show/minds.js, bosses.js): each one thinks and attacks in its own way, and
// has to be beaten in its own way.

import { describe, expect, it } from 'vitest';
import { createRng } from '../src/engine/rng.js';
import { mergeRuns, progress, RUN_MAX, tidyRun } from '../src/account/people.js';
import { actAgainst, noteFor } from '../src/show/acts.js';
import { bosses, getBoss } from '../src/show/bosses.js';
import { CLAW, createClaw } from '../src/show/claw.js';
import { MINDS, SPOTS } from '../src/show/minds.js';
import { afterAct, afterBoss, BOSSES, bossMayGoSlower, bossRun, bossesOpen, freshRun, nextBoss, taughtBoss } from '../src/show/run.js';
import { LINE } from '../src/show/shared.js';

const DT = 1 / 60;
const RULES = Object.fromEntries(Object.entries(MINDS).map(([id, m]) => [id, { ...CLAW, ...m.rules }]));
const choose = (g) => {
  for (let i = 0; i < 600 && !g.state.over && g.state.phase !== 'choose' && g.state.phase !== 'last'; i++) g.update(DT);
  return g.state;
};
// Plays these moves, one per turn.
const play = (g, ...moves) => {
  for (const m of moves) {
    choose(g);
    g.press(m);
  }
  return choose(g);
};
const free = (s) => SPOTS.filter((d) => !s.claws.includes(d) && d !== s.closed);
const start = (boss, seed = 1) => createClaw({ seed, boss });

describe('every boss of Act I', () => {
  it('is the Counter unless you ask for another one: one honest claw, no closed spot', () => {
    const [plain, named] = [createClaw({ seed: 5 }), start('counter', 5)];
    const me = createRng(9);
    for (let i = 0; i < 12 && !plain.state.over; i++) {
      const s = choose(plain);
      expect(choose(named)).toEqual(s);
      expect(s).toMatchObject({ claws: [s.guess], fake: false, watch: false, closed: null, agree: false });
      const m = me.pick(SPOTS);
      plain.press(m);
      named.press(m);
    }
  });

  it.each(['counter', ...BOSSES])('%s: one move never makes it sure, and it never knows your move before you make it', (boss) => {
    for (let seed = 1; seed <= 20; seed++) {
      const [a, b] = [start(boss, seed), start(boss, seed)];
      const first = structuredClone(a.state);
      a.press('left');
      b.press('right');
      expect(first).toEqual(start(boss, seed).state); // the attack was fixed before the press
      expect([a.state.guess, a.state.claws, a.state.fake]).toEqual([first.guess, first.claws, first.fake]); // and stays the same after it
      expect(choose(a).sure).toBeLessThan(LINE);
      expect(choose(b).sure).toBeLessThan(LINE);
    }
  });

  it.each(['counter', ...BOSSES])('%s: the same seed and the same moves give the same fight', (boss) => {
    const fight = () => {
      const g = start(boss, 3);
      const me = createRng(4);
      const seen = [];
      while (!g.state.over && seen.length < 60) {
        const s = choose(g);
        if (s.over) break;
        seen.push([s.guess, s.sure, s.claws.join(), s.fake, s.closed, s.you, s.boss]);
        g.press(me.pick(SPOTS.filter((d) => d !== s.closed)));
      }
      return seen;
    };
    expect(fight()).toEqual(fight());
  });

  it.each(BOSSES)('%s: the last blow is one honest claw, and it wins', (boss) => {
    const g = start(boss, 2);
    g.state.boss = 1;
    for (let i = 0; i < 80 && !g.state.last; i++) {
      g.state.you = 100;
      const s = choose(g);
      g.press(wise(boss, s, 1, createRng(i)));
    }
    const s = choose(g);
    expect(s).toMatchObject({ phase: 'last', claws: [s.guess], fake: false, closed: null, agree: false });
    g.press(SPOTS.find((d) => d !== s.guess));
    expect(g.state).toMatchObject({ over: true, won: true });
  });
});

describe('The Conductor: it hears your pattern', () => {
  it('closes your last spot: trying it costs nothing, and the turn goes on', () => {
    const g = start('conductor');
    const s = play(g, 'left');
    expect(s.closed).toBe('left');
    const before = { ...s };
    g.events();
    g.press('left');
    expect(g.state).toEqual(before);
    expect(g.events()).toEqual([{ type: 'blocked', spot: 'left' }]);
    g.press('up');
    expect(choose(g).closed).toBe('up');
  });

  it('hides its claw until it is sure. A pattern of three brings it out in the third round', () => {
    const g = start('conductor');
    for (const m of ['left', 'right', 'up', 'left', 'right', 'up']) {
      expect(choose(g).claws).toEqual([]);
      g.press(m);
    }
    const s = play(g, 'left');
    expect(s).toMatchObject({ guess: 'right', claws: ['right'], closed: 'left' });
    expect(s.sure).toBeGreaterThanOrEqual(LINE);
  });

  it('a note it expected makes the lie stronger; a surprise costs a little and keeps the lie', () => {
    const g = start('conductor');
    let s = play(g, 'left', 'right', 'up', 'left'); // it has heard LEFT, RIGHT once
    const { pot, you } = s;
    g.press('right');
    expect(g.state).toMatchObject({ result: 'grab', pot: pot + 1 });
    s = choose(g);
    expect(s.guess).toBe('up');
    const now = { pot: s.pot, you: s.you };
    expect(now.you).toBeLessThan(you);
    g.press('down');
    expect(g.state).toMatchObject({ result: 'hurt', pot: now.pot, you: now.you - RULES.conductor.unsure });
    expect(RULES.conductor.unsure).toBeLessThan(CLAW.unsure);
  });

  it('breaking the pattern when its claw is out hurts it', () => {
    const g = start('conductor');
    const s = play(g, 'left', 'right', 'up', 'left', 'right', 'up', 'left');
    const { you } = s;
    g.press('up');
    expect(g.state).toMatchObject({ result: 'lie', you, pot: 1 });
    expect(g.state.boss).toBeLessThan(100);
  });
});

describe('The Actor: it lies back', () => {
  // Up to the first turn where `test` is true.
  const find = (test) => {
    for (let seed = 1; seed < 60; seed++) {
      const g = start('actor', seed);
      for (let i = 0; i < 25 && !g.state.over; i++) {
        const s = choose(g);
        if (s.over || s.last) break;
        if (test(s)) return g;
        g.press(wise('actor', s, 3, createRng(i)));
      }
    }
    throw new Error('never happened');
  };

  it('is honest until you lie to it, and never fakes while it is unsure', () => {
    let fakes = 0;
    let watched = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const g = start('actor', seed);
      for (let i = 0; i < 30 && !g.state.over; i++) {
        const s = choose(g);
        if (s.over || s.last) break;
        if (s.lies === 0 || s.sure < LINE) expect(s).toMatchObject({ fake: false, watch: false });
        else expect(s.watch).toBe(true);
        watched += s.watch;
        fakes += s.fake;
        g.press(wise('actor', s, 3, createRng(seed * 100 + i)));
      }
    }
    expect(fakes / watched).toBeGreaterThan(0.42); // about half: you can't guess, you have to look
    expect(fakes / watched).toBeLessThan(0.58);
  });

  it('walking into a fake is the lie; running from it costs a lot', () => {
    const into = find((s) => s.fake && s.pot > 1);
    const { you, boss } = into.state;
    into.press(into.state.guess);
    expect(into.state).toMatchObject({ result: 'lie', you, pot: 1, caught: into.state.caught });
    expect(into.state.caught).toBeGreaterThan(0);
    expect(into.state.boss).toBeLessThan(boss);

    const away = find((s) => s.fake && s.pot > 1);
    const before = { ...away.state };
    away.press(free(before)[0]);
    expect(away.state).toMatchObject({ result: 'hurt', you: before.you - CLAW.tricked, pot: 1, boss: before.boss });
  });

  it('a real claw still grabs you, and running from it is still the lie', () => {
    const into = find((s) => s.watch && !s.fake);
    into.press(into.state.guess);
    expect(into.state.result).toBe('grab');
    const away = find((s) => s.watch && !s.fake);
    away.press(free(away.state)[0]);
    expect(away.state.result).toBe('lie');
  });
});

describe('The Twins: two claws', () => {
  const ready = (seed = 1) => {
    const g = start('twins', seed);
    for (let i = 0; i < 10 && !choose(g).ready; i++) g.press(g.state.guess);
    return g;
  };

  it('nothing hurts them while they agree: stepping away costs a little, splits them, and keeps the lie', () => {
    const g = ready();
    const { you, pot, guess } = g.state;
    expect(g.state).toMatchObject({ agree: true, claws: [guess] });
    const spot = free(g.state)[0];
    g.press(spot);
    expect(g.state).toMatchObject({ result: 'hurt', boss: 100, you: you - CLAW.split, pot });
    expect(choose(g)).toMatchObject({ agree: false, claws: [guess, spot] });
  });

  it('STEP AWAY is a promise: they are still sure after it', () => {
    let early = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const g = start('twins', seed);
      for (let i = 0; i < 7; i++) {
        const s = choose(g);
        if (s.ready || s.sure < LINE) {
          if (!s.ready) g.press(s.guess);
          else break;
        } else {
          early += 1; // sure, but not ready: stepping away now would be too soon
          g.press(s.guess);
        }
      }
      expect(choose(g).ready).toBe(true);
      g.press(free(g.state)[0]);
      expect(choose(g).sure).toBeGreaterThanOrEqual(LINE);
    }
    expect(early).toBeGreaterThan(0);
  });

  it('dodge both and they crash, harder than any single claw; either one can grab you', () => {
    const split = () => {
      const g = ready();
      g.press(free(g.state)[0]);
      choose(g);
      return g;
    };
    const g = split();
    const { pot, sure } = g.state;
    g.press(free(g.state)[0]);
    expect(g.state).toMatchObject({ result: 'lie', crashes: 1, pot: 1 });
    const one = CLAW.lie * pot * (0.75 + 0.5 * Math.min(1, (sure - LINE) / 0.3));
    expect(100 - g.state.boss).toBe(Math.round(one * CLAW.crash));

    for (const which of [0, 1]) {
      const h = split();
      h.press(h.state.claws[which]);
      expect(h.state).toMatchObject({ result: 'grab', boss: 100 });
    }
  });
});

// What a player does who knows this boss. pot: how strong the lie should be.
function wise(boss, s, pot, me) {
  const sure = s.sure >= LINE;
  if (boss === 'conductor') {
    const song = ['left', 'right', 'up'];
    return sure && s.pot >= pot ? (free(s).find((d) => song.includes(d)) ?? free(s)[0]) : song[(song.indexOf(s.closed) + 1) % 3];
  }
  if (boss === 'actor' && s.watch) return s.fake || s.pot < Math.min(2, pot) ? s.guess : me.pick(free(s));
  if (boss === 'twins') return s.agree ? (s.ready && s.pot >= pot ? me.pick(free(s)) : s.guess) : sure ? me.pick(free(s)) : s.guess;
  return sure && s.pot >= pot ? me.pick(free(s)) : s.guess;
}
// Plays any boss as if it were the Counter: go to the claw, and away from it when it's sure.
const oldWay = (boss, s, me) => (!s.claws.length ? me.pick(free(s)) : s.sure >= LINE && s.pot >= 3 ? me.pick(SPOTS.filter((d) => d !== s.guess && d !== s.closed)) : s.guess);

describe('200 fights per player and boss', () => {
  const wins = (boss, move, slip) => {
    let won = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const g = start(boss, seed);
      const me = createRng(seed + 5000);
      while (!g.state.over && g.state.time < 200) {
        const s = choose(g);
        if (s.over) break;
        if (s.phase === 'last') g.press(me.pick(SPOTS.filter((d) => d !== s.guess)));
        else g.press(me.next() < slip ? me.pick(SPOTS.filter((d) => d !== s.closed)) : move(s, me));
        g.events();
      }
      won += g.state.won;
    }
    return won / 200;
  };

  it.each(BOSSES)('%s: pressing anything never works, and playing it like the Counter is a bad plan', (boss) => {
    expect(wins(boss, (s, me) => me.pick(SPOTS.filter((d) => d !== s.closed)), 0)).toBeLessThan(0.06);
    expect(wins(boss, (s, me) => oldWay(boss, s, me), 0.12)).toBeLessThan(0.6);
  });

  it.each(['counter', ...BOSSES])('%s: whoever knows how it works wins most fights, even with slips', (boss) => {
    expect(wins(boss, (s, me) => wise(boss, s, 3, me), 0.12)).toBeGreaterThan(0.75);
    expect(wins(boss, (s, me) => wise(boss, s, 3, me), 0.03)).toBeGreaterThan(0.93);
  });
});

describe('their words', () => {
  it('each has its own name, face, colours, a note of three steps and a tip for every way to get hurt', () => {
    expect(bosses.map((b) => b.boss)).toEqual(BOSSES);
    for (const key of ['name', 'look', 'line']) expect(new Set(bosses.map((b) => b[key])).size).toBe(3);
    for (const id of BOSSES) {
      const act = actAgainst(id);
      expect(act).toMatchObject({ id: 1, boss: id, options: SPOTS });
      expect(act.theme.paint).toMatch(/^#/);
      for (const touch of [true, false]) {
        const note = noteFor(act, touch);
        expect(note).toHaveLength(3);
        for (const line of note) expect(line).not.toMatch(/[{}]|undefined/);
      }
      for (const why of ['grab', 'unsure', 'slow', 'last']) expect(act.lost[why]).toBeTruthy();
    }
    expect(actAgainst('actor').lost.tricked).toBeTruthy();
    expect(actAgainst('twins').lost.split).toBeTruthy();
    expect(actAgainst('nobody')).toBeNull();
    expect(getBoss('counter')).toBeNull();
  });

  it('the Actor never gives a fake away in words or golden edges', () => {
    const { says, gold } = getBoss('actor');
    const [real, fake] = [false, true].map((f) => ({ sure: 0.7, watch: true, fake: f, claws: ['up'] }));
    expect(says(real)).toBe(says(fake));
    expect(gold(real)).toBe(gold(fake));
  });

  it.each(BOSSES)('%s: doing what the live help says wins the lesson', (boss) => {
    const act = actAgainst(boss);
    for (let seed = 1; seed <= 15; seed++) {
      const g = createClaw({ seed, boss });
      const me = createRng(seed);
      for (let i = 0; i < 40 && !act.learned(g.state); i++) {
        const s = choose(g);
        const help = act.teach(s);
        expect(help).toMatchObject({ hold: true });
        expect(help.text).not.toMatch(/undefined|null/);
        const named = help.text.match(/: (?:go )?(LEFT|RIGHT|UP|DOWN)$|Go (?:back to )?(LEFT|RIGHT|UP|DOWN)$/);
        const to = named ? (named[1] ?? named[2]).toLowerCase() : /Walk into it/.test(help.text) ? s.guess : me.pick(free(s));
        g.press(to);
      }
      expect(act.learned(g.state)).toBe(true);
      expect(g.state.over).toBe(false);
      expect(act.teach(choose(g))).toBeNull();
    }
  });
});

describe('beating them', () => {
  const won = { won: true, best: 30, lies: 4, close: 0, moves: { left: 3 } };
  const lost = { won: false, best: 12, lies: 1, close: 0, moves: {} };

  it('they open when Act I is won, and change nothing in the story', () => {
    expect(bossesOpen(freshRun())).toBe(false);
    const run = afterAct(freshRun(), 1, won);
    expect(bossesOpen(run)).toBe(true);
    const { bosses: now, ...story } = afterBoss(run, 'actor', won);
    const { bosses: before, ...same } = run;
    expect(story).toEqual(same);
    expect(before).toEqual({});
    expect(now.actor).toMatchObject({ won: 1, tries: 1, best: 30, lost: 0 });
  });

  it('counts tries, offers a slower fight after two losses in a row, and remembers the lesson', () => {
    let run = taughtBoss(freshRun(), 'twins');
    run = afterBoss(afterBoss(run, 'twins', lost), 'twins', lost);
    expect(bossRun(run, 'twins')).toEqual({ won: 0, tries: 2, lost: 2, best: 12, taught: true, rank: 0 });
    expect(bossMayGoSlower(run, 'twins')).toBe(true);
    expect(bossMayGoSlower(run, 'actor')).toBe(false);
    expect(bossMayGoSlower(afterBoss(run, 'twins', won), 'twins')).toBe(false);
  });

  it('NEXT BOSS brings the ones you have not beaten, until there are none', () => {
    let run = afterBoss(freshRun(), 'actor', won);
    expect(nextBoss(run, 'actor')).toBe('twins');
    run = afterBoss(run, 'twins', won);
    expect(nextBoss(run, 'twins')).toBe('conductor');
    expect(nextBoss(afterBoss(run, 'conductor', won), 'conductor')).toBeNull();
  });

  it('a login keeps them: the best of both devices, only known bosses, and it still fits', () => {
    const [here, there] = [afterBoss(freshRun(), 'actor', won), afterBoss(afterBoss(freshRun(), 'actor', lost), 'twins', won)];
    const both = mergeRuns(here, there);
    expect(both.bosses.actor).toMatchObject({ won: 1, best: 30, lost: 0 });
    expect(both.bosses.twins).toMatchObject({ won: 1 });
    expect(tidyRun({ bosses: { actor: { won: -4, best: 1e9, extra: 'x' }, stranger: { won: 1 }, twins: 7 } }).bosses).toEqual({ actor: { won: 0, tries: 0, lost: 0, best: 100, taught: false, rank: 0 } });
    const big = { left: 1e9, right: 1e9, up: 1e9, down: 1e9 };
    const n = { 1: 1e9, 2: 1e9, 3: 1e9 };
    const boss = { won: 1e9, tries: 1e9, lost: 1e9, best: 1e9, taught: true };
    expect(progress({ act: 4, moves: { 1: big, 2: big, 3: big }, best: 1e9, close: 1e9, lies: 1e9, tries: n, lost: n, taught: { 1: true, 2: true, 3: true }, bosses: { conductor: boss, actor: boss, twins: boss } }).run.length).toBeLessThan(RUN_MAX);
  });
});
