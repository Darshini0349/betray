// Reasons to play again: harder fights (src/show/twists.js), powers (powers.js) and the daily challenge (daily.js).

import { describe, expect, it } from 'vitest';
import { mergeRuns, progress, readRunText, RUN_MAX, tidyRun } from '../src/account/people.js';
import { actAgainst, actOfDay } from '../src/show/acts.js';
import { createChase } from '../src/show/chase.js';
import { CLAW, createClaw, SPOTS } from '../src/show/claw.js';
import { afterDaily, challengeOf, DAILY_BOSSES, dailyRun, dailyText, dayOf, dayWords, SINCE, untilNext } from '../src/show/daily.js';
import { levelFor } from '../src/show/fair.js';
import { createMirror } from '../src/show/mirror.js';
import { getPower, isUnlocked, newPower, powerOf, POWERS, SAFE_MOVES, SLOW, usesOf, withPower } from '../src/show/powers.js';
import { afterBoss, BOSSES, bossRun, freshRun, HARDER, isRankOpen, nextFight } from '../src/show/run.js';
import { LINE } from '../src/show/shared.js';
import { FITS, LAST_RANK, TWIST, TWISTS, twistNames, twistsOf } from '../src/show/twists.js';
import { games, players } from '../dev/players.mjs';

const DT = 1 / 60;
const choose = (g) => {
  for (let i = 0; i < 600 && !g.state.over && g.state.phase !== 'choose' && g.state.phase !== 'last'; i++) g.update(DT);
  return g.state;
};
const play = (g, ...moves) => {
  for (const m of moves) {
    choose(g);
    g.press(m);
  }
  return choose(g);
};
const free = (s) => SPOTS.find((d) => d !== s.closed && !s.claws.includes(d));
const won = (you = 60, more = {}) => ({ won: true, you, best: 20, ...more });
const beaten = (ranks) => ({ ...freshRun(), act: 2, bosses: Object.fromEntries(Object.entries(ranks).map(([id, rank]) => [id, { won: 1, rank }])) });

describe('the special rules', () => {
  it('without them every fight is exactly the old one', () => {
    for (const boss of ['counter', ...BOSSES]) {
      const [a, b] = [createClaw({ seed: 8, boss }), createClaw({ seed: 8, boss, twists: [] })];
      for (let i = 0; i < 15 && !a.state.over; i++) {
        const s = choose(a);
        expect(choose(b)).toEqual(s);
        const m = i % 4 === 3 ? free(s) : (s.guess === s.closed ? free(s) : s.guess);
        a.press(m);
        b.press(m);
      }
    }
  });

  it('SECOND CLAW: one claw until it is sure, then two, and there is always a free spot', () => {
    for (const boss of ['counter', 'conductor']) {
      for (let seed = 1; seed <= 15; seed++) {
        const g = createClaw({ seed, boss, twists: ['guard'] });
        for (let i = 0; i < 30 && !g.state.over; i++) {
          g.state.you = 100;
          const s = choose(g);
          if (s.phase !== 'choose') break;
          if (s.sure >= LINE) {
            expect(new Set(s.claws).size).toBe(2);
            expect(s.claws[0]).toBe(s.guess);
            expect(s.claws).not.toContain(s.closed);
          } else expect(s.claws.length).toBeLessThan(2);
          expect(free(s)).toBeDefined();
          g.press(i % 5 === 4 ? free(s) : s.guess === s.closed ? free(s) : s.guess);
        }
      }
    }
  });

  it('SECOND CLAW: it guards where you lied last, and walking into it is a hit, not a lie', () => {
    const g = createClaw({ seed: 3, twists: ['guard'] });
    const s = play(g, 'left', 'left', 'left', 'left', 'up', 'left', 'left');
    expect(s).toMatchObject({ guess: 'left', claws: ['left', 'up'] });
    const { boss } = s;
    g.press('up');
    expect(g.state).toMatchObject({ result: 'grab', boss });
  });

  it('only the Twins can crash into each other', () => {
    const g = createClaw({ seed: 3, twists: ['guard'] });
    play(g, 'left', 'left', 'left', 'left');
    g.events();
    g.press(free(g.state));
    expect(g.events().find((e) => e.type === 'wound').crash).toBe(false);
  });

  it('THIRSTY: a hit heals it a little, a mistake a lot, a lie not at all', () => {
    const g = createClaw({ seed: 3, twists: ['thirsty'] });
    choose(g).boss = 50;
    g.press(g.state.guess);
    expect(g.state.boss).toBe(50 + TWIST.heal[0]);
    play(g, 'left', 'left', 'left', 'left');
    g.state.boss = 50;
    g.press(free(g.state));
    expect(g.state.result).toBe('lie');
    expect(g.state.boss).toBeLessThan(50);
    const h = createClaw({ seed: 3, twists: ['thirsty'] });
    choose(h).boss = 50;
    h.press(free(h.state));
    expect(h.state).toMatchObject({ result: 'hurt', boss: 50 + TWIST.heal[1] });
  });

  it('THIRSTY: never above full health', () => {
    const g = createClaw({ seed: 3, twists: ['thirsty'] });
    play(g, g.state.guess, 'left', 'up');
    expect(g.state.boss).toBe(100);
  });

  it('FAST HANDS: less time. GLASS: everything hurts more, on both sides', () => {
    expect(createClaw({ seed: 1, twists: ['swift'] }).state.clock).toBeCloseTo(CLAW.clock[0] * TWIST.swift);
    const fight = (twists) => {
      const g = createClaw({ seed: 3, twists });
      play(g, 'left', 'left', 'left', 'left');
      const { you } = g.state;
      g.press(free(g.state));
      const { boss } = g.state;
      choose(g);
      g.press(g.state.guess === 'up' ? 'left' : g.state.guess);
      return { you: 100 - you, boss: 100 - boss };
    };
    const [a, b] = [fight([]), fight(['glass'])];
    expect(b.you).toBeGreaterThan(a.you * 1.25);
    expect(b.boss / a.boss).toBeCloseTo(TWIST.glass, 0);
  });

  it('NO METER changes only what you see, not the fight', () => {
    const [a, b] = [createClaw({ seed: 5 }), createClaw({ seed: 5, twists: ['blind'] })];
    expect(play(b, 'left', 'left', 'up', 'left')).toEqual(play(a, 'left', 'left', 'up', 'left'));
  });

  it('the boss still never knows your move before you make it', () => {
    for (const [boss, list] of Object.entries(FITS).filter(([id]) => !HARDER[id])) { // (the roofs and the mirrors: roofs.test.js, glass.test.js)
      for (const twist of list) {
        const [a, b] = [createClaw({ seed: 7, boss, twists: [twist] }), createClaw({ seed: 7, boss, twists: [twist] })];
        const first = structuredClone(a.state);
        a.press('left');
        b.press('right');
        for (const g of [a, b]) expect([g.state.guess, g.state.claws, g.state.fake]).toEqual([first.guess, first.claws, first.fake]);
      }
    }
  });

  it('every rule has words, for one boss and for two', () => {
    for (const t of Object.values(TWISTS)) for (const they of [undefined, true]) expect(`${t.name} ${t.line(they)} ${t.note(they)}`).not.toMatch(/undefined|null/);
    expect(TWISTS.thirsty.line(true)).toBe('Every time they hit you, they heal a little.');
    expect(twistNames(['blind', 'thirsty'])).toBe('NO METER + THIRSTY');
  });
});

describe('fights I, II and III', () => {
  it('each one has more rules than the one before, and only rules that fit', () => {
    for (const boss of BOSSES) {
      expect([1, 2, 3].map((r) => twistsOf(boss, r).length)).toEqual([0, 1, 2]);
      for (const t of twistsOf(boss, LAST_RANK)) expect(FITS[boss]).toContain(t);
    }
  });

  it('the card says which fight, and the note starts with the new rules', () => {
    const act = actAgainst('actor', { rank: 3 });
    expect(act).toMatchObject({ name: 'The Actor', kicker: 'FIGHT III', full: 'The Actor, fight III' });
    expect(act.note).toHaveLength(3);
    expect(act.note[0]).toContain('smiles');
    expect(act.note[1]).toContain('heals');
    expect(actAgainst('actor').kicker).toBeUndefined();
  });

  it('they open one after the other, and are kept', () => {
    let run = { ...freshRun(), act: 2 };
    expect([1, 2, 3].map((r) => isRankOpen(run, 'actor', r))).toEqual([true, false, false]);
    run = afterBoss(run, 'actor', won());
    expect(bossRun(run, 'actor').rank).toBe(1);
    run = afterBoss(run, 'actor', { won: false, best: 3 }, 2);
    expect(bossRun(run, 'actor').rank).toBe(1);
    run = afterBoss(run, 'actor', won(), 2);
    run = afterBoss(run, 'actor', won(), 1); // an easy one again takes nothing away
    expect([1, 2, 3].map((r) => isRankOpen(run, 'actor', r))).toEqual([true, true, true]);
    expect(bossRun(run, 'actor').rank).toBe(2);
  });

  it('a boss beaten before there were three fights counts as fight I', () => {
    expect(bossRun({ bosses: { twins: { won: 3 } } }, 'twins').rank).toBe(1);
    expect(bossRun({ bosses: { twins: { won: 0, tries: 3 } } }, 'twins').rank).toBe(0);
  });

  it('what comes next: every boss once, then the lowest fight that is left, then nothing', () => {
    expect(nextFight(beaten({ actor: 1 }), 'actor')).toEqual({ boss: 'twins', rank: 1 });
    expect(nextFight(beaten({ actor: 1, twins: 1, conductor: 1 }), 'actor')).toEqual({ boss: 'actor', rank: 2 });
    expect(nextFight(beaten({ actor: 2, twins: 1, conductor: 1 }), 'actor')).toEqual({ boss: 'twins', rank: 2 });
    expect(nextFight(beaten({ actor: 3, twins: 3, conductor: 2 }), 'actor')).toEqual({ boss: 'conductor', rank: 3 });
    expect(nextFight(beaten({ actor: 3, twins: 3, conductor: 3 }), 'actor')).toBeNull();
  });

  it('fight II is never harder than normal before you win it', () => {
    const run = { ...beaten({ actor: 1 }), level: 0.8 };
    run.bosses.actor.tries = 5;
    expect(levelFor(run, { boss: 'actor', rank: 1 })).toBe(0.8);
    expect(levelFor(run, { boss: 'actor', rank: 2 })).toBe(0);
    expect(levelFor({ ...run, level: -0.5 }, { boss: 'actor', rank: 2 })).toBe(-0.5);
  });

  // 150 fights each. The first THIRSTY healed 3 for every hit, and nobody could win: this must stay true.
  it('harder every time, but a good player still wins and pressing anything never does', () => {
    const rate = (boss, who, rank) => {
      let n = 0;
      for (let seed = 1; seed <= 150; seed++) n += games[boss](players[who], seed, { twists: twistsOf(boss, rank) }).won ? 1 : 0;
      return n / 150;
    };
    for (const boss of BOSSES) {
      expect(rate(boss, 'good', 3)).toBeGreaterThan(0.7);
      expect(rate(boss, 'novice', 3)).toBeLessThan(rate(boss, 'novice', 1) - 0.05);
      expect(rate(boss, 'masher', 3)).toBeLessThan(0.05);
    }
  }, 20000);
});

describe('the powers', () => {
  it('every other boss gives one, the first time you beat it', () => {
    expect(POWERS.map((p) => p.boss).sort()).toEqual([...BOSSES].sort());
    const before = beaten({});
    const after = afterBoss(before, 'twins', won());
    expect(newPower(before, after)).toBe('double');
    expect(newPower(after, afterBoss(after, 'twins', won()))).toBeNull();
  });

  it('you take one with you: the one you chose, or the first you have, or none', () => {
    expect(powerOf(freshRun())).toBeNull();
    const run = beaten({ actor: 1, twins: 2 });
    expect(powerOf(run)).toBe('standin');
    expect(powerOf({ ...run, power: 'double' })).toBe('double');
    expect(powerOf({ ...run, power: 'slow' })).toBe('standin'); // not yours yet
    expect(powerOf({ ...run, power: 'none' })).toBeNull();
    expect([usesOf(run, 'standin'), usesOf(run, 'double'), usesOf(run, 'slow')]).toEqual([1, 2, 0]);
    expect(isUnlocked(run, 'constructor')).toBe(false);
  });

  it('no power: the game is the same', () => {
    const g = withPower(createClaw({ seed: 1 }), null, 0);
    expect(g.power).toBeNull();
    expect(play(g, 'left', 'left')).toEqual(play(createClaw({ seed: 1 }), 'left', 'left'));
  });

  it('works once, says so, and not again', () => {
    const g = withPower(createClaw({ seed: 1 }), 'double', 1);
    g.events();
    expect(g.power.use()).toBe(true);
    expect(g.events()).toEqual([{ type: 'power', id: 'double' }]);
    expect(g.power.use()).toBe(false);
    g.state.double = false;
    expect(g.power.use()).toBe(false);
    const two = withPower(createClaw({ seed: 1 }), 'double', 2);
    two.power.use();
    expect(two.power.use()).toBe(false); // not while the first still works
    two.state.double = false;
    expect(two.power.use()).toBe(true);
  });

  it('DOUBLE LIE: the next lie hits twice as hard, and only that one. A mistake keeps it', () => {
    const lie = (power) => {
      const g = withPower(createClaw({ seed: 3 }), 'double', 1);
      if (power) g.power.use();
      play(g, 'left', 'left', 'left', 'left');
      g.press(free(g.state));
      return g.state;
    };
    expect((100 - lie(true).boss) / (100 - lie(false).boss)).toBeCloseTo(2, 0);
    expect(lie(true).double).toBe(false);
    const g = withPower(createClaw({ seed: 3 }), 'double', 1);
    g.power.use();
    g.press(free(choose(g))); // far too early
    expect(g.state).toMatchObject({ result: 'hurt', double: true });
  });

  it(`STAND-IN: for ${SAFE_MOVES} moves nothing hurts you, and you keep your strong lie`, () => {
    const g = withPower(createClaw({ seed: 3, twists: ['thirsty'] }), 'standin', 1);
    play(g, choose(g).guess); // one move: not sure yet
    const { you, pot, bad } = g.state;
    expect([pot, g.state.sure < LINE]).toEqual([2, true]);
    g.state.boss = 50;
    g.power.use();
    choose(g);
    g.press(free(g.state)); // a mistake
    expect(g.state).toMatchObject({ result: 'hurt', you, pot, bad, boss: 50 }); // it hit your stand-in: nothing to drink
    expect(g.state.log.at(-1)).toMatchObject({ cost: 0 });
    choose(g);
    while (g.state.phase === 'choose') g.update(DT); // and waiting too long
    play(g, g.state.guess);
    expect(g.state).toMatchObject({ you, standin: 0 });
    g.press(g.state.guess);
    expect(g.state.you).toBeLessThan(you);
  });

  it('STAND-IN and DOUBLE LIE work in Acts II and III too', () => {
    const run = withPower(createChase({ seed: 2 }), 'standin', 1);
    run.power.use();
    while (run.state.log.length < SAFE_MOVES) run.update(DT); // straight into three chimneys
    expect(run.state.you).toBe(100);
    while (run.state.log.length < SAFE_MOVES + 1) run.update(DT);
    expect(run.state.you).toBeLessThan(100);
    const hunt = withPower(createMirror({ seed: 2 }), 'double', 1);
    hunt.power.use();
    for (let i = 0; i < 5000 && !hunt.state.lies; i++) {
      const s = hunt.state;
      if (s.phase === 'wait') hunt.hold(['left', 'up', 'right'].find((m) => m !== s.at));
      else if (s.phase === 'hold' && s.pot >= 3 && s.leaping <= 0) {
        hunt.hold(s.at);
        hunt.letGo();
      }
      hunt.update(DT);
    }
    expect(hunt.state).toMatchObject({ lies: 1, double: false });
    expect(hunt.state.best).toBeGreaterThanOrEqual(21); // 3.6 x 3 would be 11
  });

  it('SLOW TIME: half speed for a while, then normal again', () => {
    const g = withPower(createClaw({ seed: 1 }), 'slow', 1);
    g.power.use();
    for (let i = 0; i < 60; i++) g.update(DT);
    expect(g.state.time).toBeCloseTo(SLOW.pace, 1);
    g.state.you = 1e6;
    for (let i = 0; i < 60 * SLOW.seconds; i++) g.update(DT);
    const { time } = g.state;
    for (let i = 0; i < 60; i++) g.update(DT);
    expect(g.state.time - time).toBeCloseTo(1, 1);
  });

  it('they help, but pressing anything still never wins', () => {
    const rate = (who, power) => {
      let n = 0;
      for (let seed = 1; seed <= 200; seed++) n += games.twins(players[who], seed, { power }).won ? 1 : 0;
      return n / 200;
    };
    expect(rate('beginner', 'double')).toBeGreaterThan(rate('beginner', null));
    for (const { id } of POWERS) expect(rate('masher', id)).toBeLessThan(0.05);
  }, 20000);
});

describe('the daily challenge', () => {
  it('a day is your own calendar day, from midnight to midnight', () => {
    expect(dayOf(new Date(2027, 0, 1, 0, 0, 1))).toBe(dayOf(new Date(2027, 0, 1, 23, 59, 59)));
    expect(dayOf(new Date(2027, 0, 1))).toBe(dayOf(new Date(2026, 11, 31, 23, 59)) + 1);
    expect(dayWords(dayOf(new Date(2026, 11, 31, 22)))).toBe('31 December');
    expect(untilNext(new Date(2026, 11, 31, 19, 0))).toBe('5 hours');
    expect(untilNext(new Date(2026, 11, 31, 23, 59, 30))).toBe('1 minute');
  });

  it('the same for everyone, and another one tomorrow', () => {
    const fight = (c) => {
      const g = actOfDay(c).start({ slow: 1, harm: 0.65 }); // no help from fair.js
      const seen = [];
      while (seen.length < 25 && !g.state.over) {
        const s = choose(g);
        if (s.phase !== 'choose') break;
        seen.push([s.guess, s.sure, s.claws.join(), s.fake, s.you, s.boss]);
        g.press(seen.length % 4 ? (s.guess === s.closed ? free(s) : s.guess) : free(s));
      }
      return seen;
    };
    for (let day = 20818; day < 20834; day++) {
      if (challengeOf(day).act > 1) continue; // daily.test.js
      expect(challengeOf(day)).toEqual(challengeOf(day));
      expect(fight(challengeOf(day))).toEqual(fight(challengeOf(day)));
      expect(challengeOf(day).seed).not.toBe(challengeOf(day + 1).seed);
    }
  });

  it('a year of them: every boss as often, never the same boss twice in a row, only rules that fit', () => {
    const year = Array.from({ length: 366 }, (_, i) => challengeOf(SINCE + i));
    for (const boss of DAILY_BOSSES) expect(year.filter((c) => c.boss === boss)).toHaveLength(61);
    const rules = new Set();
    year.forEach((c, i) => {
      if (i) expect(c.boss).not.toBe(year[i - 1].boss);
      expect(FITS[c.boss]).toContain(c.twists[0]);
      expect(getPower(c.power)).not.toBeNull();
      rules.add(c.twists[0]);
    });
    expect([...rules].sort()).toEqual([...new Set(Object.values(FITS).flat())].sort()); // every rule has its day
  });

  it('the first boss can stand there too, with its rule first', () => {
    const act = actOfDay({ day: 1, boss: 'counter', twists: ['swift'], seed: 1 });
    expect(act).toMatchObject({ name: 'The Claw', kicker: 'DAILY CHALLENGE' });
    expect(act.note[0]).toBe(TWISTS.swift.note());
    expect(act.note).toHaveLength(4);
  });

  it('counts your best result today and the days in a row', () => {
    let run = freshRun();
    run = afterDaily(run, 100, { won: false, you: 0 });
    expect(dailyRun(run, 100)).toMatchObject({ tries: 1, best: 0, streak: 0 });
    run = afterDaily(run, 100, won(40));
    run = afterDaily(run, 100, won(70));
    run = afterDaily(run, 100, won(10));
    expect(dailyRun(run, 100)).toMatchObject({ tries: 4, best: 70, streak: 1 });
    expect(dailyRun(run, 101)).toMatchObject({ tries: 0, best: 0, streak: 1 }); // today can still be won
    run = afterDaily(run, 101, won(5));
    expect(dailyRun(run, 101).streak).toBe(2);
    expect(dailyRun(run, 103).streak).toBe(0); // missed a day
    expect(dailyRun(afterDaily(run, 103, won(5)), 103).streak).toBe(1);
  });

  it('a win with almost no health is still a win, and nothing else changes', () => {
    const run = beaten({ actor: 2 });
    const after = afterDaily(run, 100, won(0.3));
    expect(dailyRun(after, 100).best).toBe(1);
    expect({ ...after, daily: null }).toEqual(run);
  });

  it('the words to send to a friend', () => {
    expect(dailyText(20818, 'the Twins', 'GLASS', 64)).toBe('BETRAY, 31 December: I beat the Twins (GLASS) with 64 health left. Can you?');
  });
});

describe('the save', () => {
  it('an old save opens as before, a strange one is cleaned', () => {
    expect(tidyRun({ act: 3 })).toMatchObject({ act: 3, power: null, daily: null });
    expect(tidyRun({ power: '<b>', daily: 'x', bosses: { actor: { won: 2, rank: 99 } } })).toMatchObject({ power: null, daily: null, bosses: { actor: { rank: 3 } } });
    expect(tidyRun({ power: 'none', daily: { day: -4, best: 1e9, streak: 'x', more: 1 } })).toMatchObject({ power: 'none', daily: { day: 0, tries: 0, best: 100, wonDay: 0, streak: 0 } });
    expect(tidyRun({ power: 'toString' }).power).toBeNull();
  });

  it('two devices: the furthest fight, and the newest day', () => {
    const a = { ...beaten({ actor: 3 }), power: null, daily: { day: 10, tries: 2, best: 30, wonDay: 10, streak: 4 } };
    const b = { ...beaten({ actor: 1, twins: 2 }), power: 'double', daily: { day: 10, tries: 1, best: 50, wonDay: 10, streak: 1 } };
    const m = mergeRuns(a, b);
    expect([m.bosses.actor.rank, m.bosses.twins.rank, m.power]).toEqual([3, 2, 'double']);
    expect(m.daily).toEqual({ day: 10, tries: 2, best: 50, wonDay: 10, streak: 4 });
    const late = { ...b, daily: { day: 12, tries: 1, best: 0, wonDay: 0, streak: 0 } };
    expect(mergeRuns(a, late).daily).toEqual({ day: 12, tries: 1, best: 0, wonDay: 10, streak: 4 });
    expect(mergeRuns(freshRun(), a).daily).toEqual(a.daily);
  });

  it('survives a trip through the database, and the biggest one still fits', () => {
    const run = { ...beaten({ actor: 3, twins: 2 }), power: 'slow', daily: { day: 20818, tries: 3, best: 64, wonDay: 20818, streak: 12 } };
    expect(readRunText(progress(run).run)).toEqual(tidyRun(run));
    const big = { left: 1e9, right: 1e9, up: 1e9, down: 1e9 };
    const n = { 1: 1e9, 2: 1e9, 3: 1e9 };
    const boss = { won: 1e9, tries: 1e9, lost: 1e9, best: 1e9, taught: true, rank: 3 };
    const most = progress({ act: 4, moves: { 1: big, 2: big, 3: big }, best: 1e9, close: 1e9, lies: 1e9, tries: n, lost: n, level: -0.55, taught: { 1: true, 2: true, 3: true }, diary: `1${'r'.repeat(200)}`, bosses: { conductor: boss, actor: boss, twins: boss }, power: 'standin', daily: { day: 1e9, tries: 1e9, best: 1e9, wonDay: 1e9, streak: 1e9 } });
    expect(most.run.length).toBeLessThan(RUN_MAX);
  });
});
