// Fair difficulty (src/show/fair.js): it fits the game to the player in small steps, and never cheats.

import { describe, expect, it } from 'vitest';
import { createRng } from '../src/engine/rng.js';
import { mergeRuns, tidyRun } from '../src/account/people.js';
import { CHASE, createChase, WAYS } from '../src/show/chase.js';
import { CLAW, createClaw, SPOTS } from '../src/show/claw.js';
import { afterFight, easeFor, FAIR, fairWords, levelFor, levelOf, measure, timeFor } from '../src/show/fair.js';
import { MINDS } from '../src/show/minds.js';
import { createMirror } from '../src/show/mirror.js';
import { afterAct, afterBoss, freshRun } from '../src/show/run.js';
import { LINE } from '../src/show/shared.js';
import { createSave } from '../src/ui/save.js';

const DT = 1 / 60;
const LEVELS = [-1, -0.5, 0, 0.5, 1];
const at = (level) => ({ slow: easeFor(level).time, harm: easeFor(level).harm });
const ended = (more) => ({ won: false, you: 0, boss: 60, turns: 10, bad: 4, tricks: 4, lies: 2, acts: 5, actTime: 4, best: 10, close: 0, moves: {}, ...more });
const hopeless = ended({ boss: 100, bad: 8, lies: 0, actTime: 10 });
const perfect = ended({ won: true, you: 100, boss: 0, bad: 0, lies: 4, actTime: 2 });

describe('what a level means', () => {
  it('0 is the game as it was: nothing changes', () => {
    expect(easeFor(0)).toEqual({ time: 1, harm: 1 });
  });

  it('lower gives more time and cheaper mistakes, step by step, inside fixed limits', () => {
    const list = LEVELS.map(easeFor);
    for (let i = 1; i < list.length; i++) {
      expect(list[i].time).toBeLessThan(list[i - 1].time);
      expect(list[i].harm).toBeGreaterThan(list[i - 1].harm);
    }
    expect(list[0]).toEqual({ time: FAIR.time.help, harm: FAIR.harm.help });
    expect(list.at(-1).time).toBeCloseTo(FAIR.time.hard);
    expect(list.at(-1).harm).toBeCloseTo(FAIR.harm.hard);
  });

  it('what the player chose in Settings is never taken away, and time never grows without end', () => {
    expect(timeFor(1, 0.82)).toBe(0.82);
    expect(timeFor(1.5, 0.82)).toBe(1.5);
    expect(timeFor(1.25, 1.35)).toBeCloseTo(1.6875);
    expect(timeFor(1.5, 1.35)).toBe(FAIR.most);
    expect(timeFor(1.5 * 1.25, 1.35)).toBe(FAIR.most);
    expect(timeFor(3, 1.35)).toBe(3); // more than the limit, but their own choice
  });
});

describe('it never cheats', () => {
  it.each(Object.keys(MINDS))('%s: thinks exactly the same at every level, whatever you do', (boss) => {
    for (let seed = 1; seed <= 12; seed++) {
      const fights = LEVELS.map((level) => {
        const g = createClaw({ seed, boss, ...at(level) });
        const me = createRng(seed + 50);
        const seen = [];
        for (let turn = 0; turn < 14; turn++) {
          g.state.you = 100; // only its thoughts count here, so nobody may fall over early
          for (let i = 0; i < 300 && g.state.phase !== 'choose' && !g.state.last; i++) g.update(DT);
          const s = g.state;
          if (s.last) break;
          seen.push([s.guess, s.sure, s.claws.join(), s.fake, s.watch, s.closed, s.agree, s.ready, Math.round(s.boss)]);
          g.press(me.pick(SPOTS.filter((d) => d !== s.closed)));
        }
        return seen;
      });
      for (const f of fights) expect(f).toEqual(fights[2]); // your lies hurt it just as much, too
      expect(fights[2].length).toBeGreaterThan(4);
    }
  });

  it('the chase: the same guesses, chimneys and shards at every level', () => {
    const fights = LEVELS.map((level) => {
      const g = createChase({ seed: 7, habits: { left: 3, right: 9 }, ...at(level) });
      const me = createRng(8);
      const seen = [];
      for (let i = 0, count = 0; i < 4000 && seen.length < 14; i++) {
        g.state.you = 100;
        g.state.boss = 90;
        g.update(DT);
        const s = g.state;
        if (s.phase === 'come' && s.count !== count) {
          count = s.count;
          seen.push([s.guess, s.sure, s.shard]);
          g.press(me.pick(WAYS));
        }
      }
      return seen;
    });
    for (const f of fights) expect(f).toEqual(fights[2]);
  });

  it('the mirror: hides in the same places at every level', () => {
    const fights = LEVELS.map((level) => {
      const g = createMirror({ seed: 3, habits: { left: 2, up: 5, right: 1 }, ...at(level) });
      return [g.state.at, g.state.fakes, g.state.favourite, +(g.state.burst / easeFor(level).time).toFixed(6)];
    });
    for (const f of fights) expect(f).toEqual(fights[2]);
  });

  it('nothing changes during a fight: the clock is the same promise from the first turn to the last', () => {
    const g = createClaw({ seed: 4, ...at(-1) });
    for (let i = 0; i < 40 && !g.state.last && !g.state.over; i++) {
      while (g.state.phase === 'rest') g.update(DT);
      const s = g.state;
      if (s.phase !== 'choose') break;
      expect(s.clock).toBeCloseTo(CLAW.clock[s.stage] * FAIR.time.help);
      g.press(s.sure >= LINE && s.pot >= 3 ? SPOTS.find((d) => d !== s.guess) : s.guess);
    }
    expect(g.state.lies).toBeGreaterThan(2);
  });

  it('a mistake costs less or more, never nothing', () => {
    const cost = (level) => {
      const g = createClaw({ seed: 1, ...at(level) });
      g.press(SPOTS.find((d) => d !== g.state.guess)); // too early
      return 100 - g.state.you;
    };
    expect(cost(0)).toBe(CLAW.unsure);
    expect(cost(-1)).toBe(Math.round(CLAW.unsure * FAIR.harm.help));
    expect(cost(1)).toBe(Math.round(CLAW.unsure * FAIR.harm.hard));
    const c = createChase({ seed: 1, ...at(-1) });
    while (!c.state.hits) c.update(DT);
    expect(100 - c.state.you).toBe(Math.round(CHASE.crash * FAIR.harm.help));
  });
});

describe('how it measures you', () => {
  it('success, deception and reaction, each from 0 to 1', () => {
    const m = measure(ended({ turns: 10, bad: 3, tricks: 4, lies: 3, acts: 4, actTime: 4.2 }));
    expect(m.success).toBeCloseTo(0.7);
    expect(m.deception).toBeCloseTo(0.75);
    expect(m.react).toBeCloseTo(1.05);
    expect(m.speed).toBeCloseTo(0.5);
    expect(measure(perfect).form).toBeGreaterThan(0.9);
    expect(measure(hopeless).form).toBeLessThan(0.15);
    for (const part of Object.values(measure(ended({ turns: 0, bad: 0, tricks: 0, lies: 0, acts: 0, actTime: 0 })))) expect(part === null || Number.isFinite(part)).toBe(true);
  });

  it('counts what really happened in Act I', () => {
    const g = createClaw({ seed: 1 });
    const turn = (dir, wait = 0.5) => {
      while (g.state.phase !== 'choose') g.update(DT);
      for (let t = 0; t < wait; t += DT) g.update(DT);
      g.press(dir);
    };
    const away = () => SPOTS.find((d) => d !== g.state.guess);
    turn(away()); // too early: a mistake, and a try that failed
    const home = g.state.spot;
    for (let i = 0; i < 6; i++) turn(home);
    turn(away()); // a lie
    const s = g.state;
    expect(s).toMatchObject({ turns: 8, acts: 8, lies: 1 });
    expect(s.bad).toBe(s.tricks - 1);
    expect(s.actTime / s.acts).toBeCloseTo(0.5, 1);
  });

  it('while the live help stops the clock, it does not take you for lightning', () => {
    const g = createClaw({ seed: 1 });
    g.press('left');
    expect(g.state).toMatchObject({ acts: 0, turns: 1 });
    expect(measure({ ...g.state }).speed).toBe(0.5);
  });

  it('the steps of the Twins and the notes of the Conductor are no failed lies', () => {
    const c = createClaw({ seed: 1, boss: 'conductor' });
    c.press('left');
    expect(c.state).toMatchObject({ tricks: 0, bad: 0, turns: 1 });
    const t = createClaw({ seed: 1, boss: 'twins' });
    for (let i = 0; i < 10 && !t.state.ready; i++) {
      t.press(t.state.guess);
      while (t.state.phase !== 'choose') t.update(DT);
    }
    t.press(SPOTS.find((d) => d !== t.state.guess));
    expect(t.state).toMatchObject({ result: 'hurt', tricks: 0, bad: 0 });
  });
});

describe('how the level moves', () => {
  const me = createRng(1);
  const some = (won) => ended({ won, you: won ? 1 + 99 * me.next() : 0, boss: won ? 0 : 100 * me.next(), bad: Math.floor(10 * me.next()), lies: Math.floor(5 * me.next()), actTime: 10 * me.next() });

  it('slowly: small steps, never harder after a loss, never easier after a win, always inside the limits', () => {
    let run = afterAct(freshRun(), 1, perfect);
    for (let i = 0; i < 2000; i++) {
      const won = me.next() < 0.5;
      const used = levelFor(run, { act: 1 });
      const next = afterFight(run, some(won), { used });
      const step = next.level - levelOf(run);
      if (won) expect(step).toBeGreaterThanOrEqual(0);
      else expect(step).toBeLessThanOrEqual(0);
      expect(step).toBeLessThanOrEqual(FAIR.up[1] + 0.006); // (rounded to hundredths)
      expect(step).toBeGreaterThanOrEqual(-FAIR.down[1] - 0.006);
      expect(Math.abs(next.level)).toBeLessThanOrEqual(1);
      run = next;
    }
  });

  it('a hopeless loss brings more help than a close one, an easy win more challenge than a narrow one', () => {
    const run = { ...freshRun(), tries: { 1: 3 }, level: 0 };
    const to = (s) => afterFight(run, s, { used: 0 }).level;
    expect(to(hopeless)).toBeLessThan(to(ended({ boss: 5, bad: 1, lies: 4 })));
    expect(to(perfect)).toBeGreaterThan(to(ended({ won: true, you: 4, boss: 0, bad: 5, actTime: 7 })));
    expect(to(perfect)).toBeLessThan(-to(hopeless)); // help comes faster than challenge
  });

  it('the first try anywhere is never harder than normal, and losing it never makes the second one harder', () => {
    const strong = { ...freshRun(), act: 2, tries: { 1: 6 }, level: 0.8 };
    expect(levelFor(strong, { act: 1 })).toBe(0.8);
    expect(levelFor(strong, { act: 2 })).toBe(0);
    expect(levelFor(strong, { boss: 'actor' })).toBe(0);
    const lost = afterFight(afterAct(strong, 2, hopeless), hopeless, { used: 0 });
    expect(levelFor(lost, { act: 2 })).toBeLessThan(0);
    const won = afterFight(afterBoss(strong, 'actor', perfect), perfect, { used: 0 });
    expect(levelFor(won, { boss: 'actor' })).toBe(0.8);
    expect(levelFor({ ...strong, level: -0.6 }, { act: 2 })).toBe(-0.6); // help comes along
  });

  it('who lost a lot before this existed gets help at once', () => {
    expect(levelOf(freshRun())).toBe(0);
    expect(levelOf({ ...freshRun(), level: undefined, lost: { 1: 2 } })).toBe(-0.5);
    expect(levelOf({ ...freshRun(), lost: { 1: 5 } })).toBe(-1);
    expect(levelOf({ ...freshRun(), lost: { 1: 5 }, level: 0.1 })).toBe(0.1); // measured since
  });

  it('who lost a lot before this existed keeps that help after the first win: one small step, no jump', () => {
    const old = { ...freshRun(), tries: { 1: 7 }, lost: { 1: 7 } }; // never measured
    const used = levelFor(old, { act: 1 });
    expect(used).toBe(-1);
    const won = afterAct(old, 1, perfect); // (this sets the losses in a row back to 0)
    expect(afterFight(won, perfect, { used }).level).toBeCloseTo(-1 + FAIR.up[1]);
    expect(afterFight(won, perfect, { used, slower: true }).level).toBe(-1);
  });

  it('a win with SLOWER pressed does not take the help away', () => {
    const run = { ...freshRun(), tries: { 1: 3 }, level: -0.5 };
    expect(afterFight(run, perfect, { used: -0.5, slower: true }).level).toBe(-0.5);
  });

  it('says on the card what changes, and nothing when nothing does', () => {
    expect(fairWords(0, -0.3)).toMatch(/more time/);
    expect(fairWords(0.2, 0.3)).toMatch(/faster/);
    expect(fairWords(-0.5, -0.4)).toBe('');
    expect(fairWords(-1, -1)).toBe('');
  });
});

describe('does it help?', () => {
  // Act I. slip: how often this player just presses something. hasty: how often they lie too early.
  function fight(seed, level, { slip, hasty, pot, mash = false }, boss = 'counter') {
    const g = createClaw({ seed, boss, ...at(level) });
    const me = createRng(seed + 9000);
    while (!g.state.over && g.state.time < 300) {
      const s = g.state;
      if (s.phase === 'rest' || s.t < 0.6) g.update(1 / 30);
      else {
        const free = SPOTS.filter((d) => !s.claws.includes(d) && d !== s.closed);
        const lie = s.phase === 'last' || (s.sure >= LINE ? s.pot >= pot : me.next() < hasty);
        g.press(mash || me.next() < slip ? me.pick(SPOTS.filter((d) => d !== s.closed)) : lie ? me.pick(free) : s.guess);
      }
      g.events();
    }
    return { ...g.state };
  }
  function career(player, seed, fights = 20) {
    let run = freshRun();
    const wins = [];
    for (let k = 0; k < fights; k++) {
      const used = levelFor(run, { act: 1 });
      const s = fight(seed * 1000 + k, used, player);
      wins.push(s.won);
      run = afterFight(afterAct(run, 1, s), s, { used });
    }
    return { late: wins.slice(8).filter(Boolean).length / (fights - 8), level: run.level };
  }
  const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
  const normal = (player) => mean(Array.from({ length: 200 }, (_, i) => Number(fight(i + 1, 0, player).won)));
  const people = (player) => Array.from({ length: 40 }, (_, i) => career(player, i + 1));

  it('a beginner who hardly ever won now wins about every second fight', () => {
    const beginner = { slip: 0.2, hasty: 0.2, pot: 2 };
    const list = people(beginner);
    expect(normal(beginner)).toBeLessThan(0.25);
    expect(mean(list.map((p) => p.late))).toBeGreaterThan(0.35);
    expect(mean(list.map((p) => p.level))).toBeLessThan(-0.6);
  });

  it('a strong player gets a harder game, but still wins most fights', () => {
    const list = people({ slip: 0.03, hasty: 0, pot: 3 });
    expect(mean(list.map((p) => p.level))).toBeGreaterThan(0.6);
    expect(mean(list.map((p) => p.late))).toBeGreaterThan(0.8);
  });

  it.each(Object.keys(MINDS))('%s: pressing anything does not win, even with the most help', (boss) => {
    const wins = Array.from({ length: 200 }, (_, i) => Number(fight(i + 1, -1, { slip: 1, hasty: 0, pot: 9, mash: true }, boss).won));
    expect(mean(wins)).toBeLessThan(0.08);
  });
});

describe('the save', () => {
  it('keeps the level, tidies nonsense away, and this device knows best', () => {
    expect(tidyRun({ level: -0.333 }).level).toBe(-0.33);
    expect(tidyRun({ level: 9 }).level).toBe(1);
    for (const level of ['x', NaN, undefined, null, {}]) expect(tidyRun({ level }).level).toBeNull();
    expect(mergeRuns({ level: -0.4 }, { level: 0.6 }).level).toBe(-0.4);
    expect(mergeRuns({}, { level: 0.6 }).level).toBe(0.6);
  });

  it('is on for everybody, also for older saves, and can be switched off', () => {
    const memory = new Map([['k', JSON.stringify({ volume: 0.5 })]]);
    const storage = { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v) };
    const save = createSave(storage, 'k');
    expect(save.data.fair).toBe(true);
    save.set({ fair: false });
    expect(createSave(storage, 'k').data.fair).toBe(false);
  });
});
