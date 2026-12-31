// The Chase, fights II and III (src/show/chase.js: pair and gap), and their place in the game.

import { describe, expect, it } from 'vitest';
import { mergeRuns, progress, readRunText, RUN_MAX, tidyRun } from '../src/account/people.js';
import { actAgain, foeOf, getAct, noteFor } from '../src/show/acts.js';
import { CHASE, createChase, WAYS } from '../src/show/chase.js';
import { easeFor, levelFor } from '../src/show/fair.js';
import { SAFE_MOVES, withPower } from '../src/show/powers.js';
import { costWords, fightReport, tellTurn } from '../src/show/report.js';
import { afterBoss, BOSSES, bossRun, FOES, freshRun, HARDER, isRankOpen, nextFight } from '../src/show/run.js';
import { LINE } from '../src/show/shared.js';
import { LAST_RANK, TWISTS, twistsOf } from '../src/show/twists.js';
import { games, players } from '../dev/players.mjs';

const DT = 1 / 60;
const II = ['pair'];
const III = ['pair', 'gap'];
const until = (g, test) => {
  for (let i = 0; i < 2000 && !g.state.over && !test(g.state); i++) g.update(DT);
  return g.state;
};
const comes = (g) => until(g, (s) => s.phase === 'come' && !s.way);
const lands = (g) => until(g, (s) => s.phase !== 'come');
const late = (g) => until(g, (s) => s.clock - s.t <= s.window * 0.6);
const free = (s) => WAYS.filter((w) => !s.claws.includes(w) && w !== s.closed);

// Runs over `count` chimneys, always under the first claw at the last moment. look(state) sees each one as it comes.
function run(g, count, look = () => {}, move = (s) => s.claws[0]) {
  for (let i = 0; i < count && !g.state.over && !g.state.last; i++) {
    const s = comes(g);
    if (s.phase !== 'come') return;
    look(s, i);
    late(g);
    g.press(move(s, i));
    lands(g);
  }
}

describe('TWO CLAWS', () => {
  it('no rules: exactly the old Chase, with one claw where it expects you', () => {
    const [a, b] = [createChase({ seed: 4 }), createChase({ seed: 4, twists: [] })];
    run(a, 25, (s) => expect(s).toMatchObject({ claws: [s.guess], closed: null }));
    run(b, 25);
    expect(b.state).toEqual(a.state);
  });

  it('one claw while it isn’t sure, two when it is, and then exactly one way is free', () => {
    let sure = 0;
    for (let seed = 1; seed <= 20; seed++) {
      run(createChase({ seed, twists: II }), 25, (s) => {
        expect(s.claws[0]).toBe(s.guess);
        expect(s.closed).toBeNull();
        expect(new Set(s.claws).size).toBe(s.sure >= LINE ? 2 : 1);
        if (s.sure >= LINE) expect(free(s)).toHaveLength(1);
        sure += s.sure >= LINE ? 1 : 0;
      }, (s, i) => (i % 5 === 4 ? free(s)[0] : s.guess));
    }
    expect(sure).toBeGreaterThan(100);
  });

  it('the second claw goes where you lied last', () => {
    const g = createChase({ seed: 2, twists: II, habits: { left: 9 } });
    const seen = [];
    run(g, 12, (s) => seen.push([...s.claws]), (s, i) => (i === 4 ? 'right' : 'left'));
    expect(seen[4]).toHaveLength(2);
    expect(seen.at(-1)).toEqual(['left', 'right']);
  });

  it('under either claw at the last moment: a close call. Too early: caught. The free way: a lie', () => {
    const at = () => {
      const g = createChase({ seed: 3, twists: II, habits: { left: 9 } });
      run(g, 4, undefined, () => 'left');
      expect(comes(g).claws).toHaveLength(2);
      return g;
    };
    for (const n of [0, 1]) {
      const g = at();
      const { you, pot } = g.state;
      late(g);
      g.press(g.state.claws[n]);
      lands(g);
      expect(g.state).toMatchObject({ result: 'close', you, pot: Math.min(5, pot + 1) });
      const h = at();
      h.press(h.state.claws[n]);
      lands(h);
      expect(h.state).toMatchObject({ result: 'hurt', you: you - CHASE.caught, pot: 1, lies: 0 });
      expect(h.state.log.at(-1)).toMatchObject({ why: 'early', how: 'along' });
    }
    const g = at();
    g.press(free(g.state)[0]);
    lands(g);
    expect(g.state).toMatchObject({ result: 'lie', lies: 1 });
    expect(g.state.boss).toBeLessThan(100);
  });
});

describe('BROKEN ROOF', () => {
  it('about 3 times in 10, never at first, and never the same way twice in a row', () => {
    let closed = 0;
    let all = 0;
    const ways = new Set();
    for (let seed = 1; seed <= 40; seed++) {
      let was = null;
      run(createChase({ seed, twists: III }), 30, (s, i) => {
        all += 1;
        if (i === 0) expect(s.closed).toBeNull();
        if (!s.closed) return;
        closed += 1;
        expect(s.closed).not.toBe(was);
        was = s.closed;
        ways.add(was);
      });
    }
    expect(closed / all).toBeGreaterThan(CHASE.gaps - 0.06);
    expect(closed / all).toBeLessThan(CHASE.gaps + 0.06);
    expect(ways.size).toBe(3);
  });

  it('its claws take the other two ways, and nothing to pick up lies in the closed one', () => {
    for (let seed = 1; seed <= 30; seed++) {
      run(createChase({ seed, twists: III }), 25, (s) => {
        if (!s.closed) return;
        expect([...s.claws, s.closed].sort()).toEqual([...WAYS].sort());
        expect(free(s)).toEqual([]);
        expect(s.shard).not.toBe(s.closed);
      });
    }
  });

  it('taking the closed way hurts like a chimney, and your strong lie is gone', () => {
    const g = createChase({ seed: 1, twists: III });
    run(g, 2);
    for (let i = 0; i < 60 && !comes(g).closed; i++) run(g, 1);
    const { you, pot, closed } = g.state;
    expect(pot).toBeGreaterThan(1);
    g.press(closed);
    lands(g);
    expect(g.state).toMatchObject({ result: 'hurt', you: you - CHASE.crash, pot: 1, lies: 0, boss: expect.any(Number) });
    expect(g.state.log.at(-1)).toMatchObject({ why: 'closed', cost: CHASE.crash });
  });

  it('there is always a way that costs nothing: under a claw at the last moment', () => {
    for (let seed = 1; seed <= 20; seed++) {
      for (const n of [0, -1]) {
        const g = createChase({ seed, twists: III });
        run(g, 60, undefined, (s) => s.claws.at(n));
        expect(g.state).toMatchObject({ you: 100, hits: 0 });
      }
    }
  });

  it('the last leap is the same as ever', () => {
    const g = createChase({ seed: 5, twists: III });
    run(g, 200, undefined, (s) => (s.sure >= LINE && free(s).length ? free(s)[0] : s.claws[0]));
    until(g, (s) => s.phase === 'leap');
    expect(g.state).toMatchObject({ phase: 'leap', claws: [], closed: null });
    until(g, (s) => s.clock - s.t < s.window * 0.5);
    g.press('up');
    expect(g.state.won).toBe(true);
  });
});

describe('it stays honest', () => {
  it('it never knows your move: claws and closed way are the same whatever you do', () => {
    for (const twists of [II, III]) {
      for (let seed = 1; seed <= 12; seed++) {
        const three = WAYS.map(() => createChase({ seed, twists }));
        for (const g of three) run(g, 5);
        const first = structuredClone(comes(three[0]));
        three.forEach((g, i) => {
          comes(g);
          g.press(WAYS[i]);
          expect([g.state.guess, g.state.claws, g.state.closed, g.state.sure]).toEqual([first.guess, first.claws, first.closed, first.sure]);
        });
      }
    }
  });

  it('fair difficulty changes time and harm, never where its claws go', () => {
    const seen = [-1, 0, 1].map((level) => {
      const { time, harm } = easeFor(level);
      const list = [];
      run(createChase({ seed: 9, twists: III, slow: time, harm }), 20, (s) => list.push([s.claws.join(), s.closed]));
      return list;
    });
    expect(seen[0]).toEqual(seen[1]);
    expect(seen[2]).toEqual(seen[1]);
  });

  it('STAND-IN takes a hole for you, and you keep your strong lie', () => {
    const g = withPower(createChase({ seed: 1, twists: III }), 'standin', 1);
    run(g, 2);
    for (let i = 0; i < 60 && !comes(g).closed; i++) run(g, 1);
    const { you, pot, closed } = g.state;
    g.power.use();
    g.press(closed);
    lands(g);
    expect(g.state).toMatchObject({ you, pot, standin: SAFE_MOVES - 1 });
  });

  // 200 fights each, with players who sometimes only see the first claw. The first BROKEN ROOF left one way
  // free, and III was no harder than II: this must stay true.
  it('harder every time, a good player still wins, and pressing anything never does', () => {
    const rate = (who, rank, ease = {}) => {
      let n = 0;
      for (let seed = 1; seed <= 200; seed++) n += games.chase(players[who], seed, { twists: twistsOf('chase', rank), ...ease }).won ? 1 : 0;
      return n / 200;
    };
    const novice = [1, 2, 3].map((r) => rate('novice', r));
    expect(novice[1]).toBeLessThan(novice[0] - 0.15);
    expect(novice[2]).toBeLessThan(novice[1] - 0.06);
    expect(rate('good', 3)).toBeGreaterThan(0.9);
    for (const rank of [2, 3]) {
      expect(rate('masher', rank)).toBeLessThan(0.03);
      expect(rate('careful', rank)).toBeLessThan(0.03); // never lying loses too
    }
    const { time, harm } = easeFor(-1);
    expect(rate('novice', 3, { slow: time, harm })).toBeGreaterThan(0.75); // and who keeps losing gets there
  }, 30000);
});

describe('fights I, II and III on the roofs', () => {
  const beaten = (act, bosses = {}) => ({ ...freshRun(), act, bosses: Object.fromEntries(Object.entries(bosses).map(([id, rank]) => [id, { won: 1, rank }])) });
  const won = { won: true, you: 60, best: 20 };

  it('winning Act II in the story is fight I, also in an old save', () => {
    expect(bossRun(beaten(2), 'chase').rank).toBe(0);
    expect(bossRun(beaten(3), 'chase').rank).toBe(1);
    expect(bossRun({ act: 4 }, 'chase').rank).toBe(1);
    expect(bossRun(beaten(4), 'actor').rank).toBe(0); // the story says nothing about the other bosses
    expect([1, 2, 3].map((r) => isRankOpen(beaten(2), 'chase', r))).toEqual([true, false, false]);
    expect([1, 2, 3].map((r) => isRankOpen(beaten(3), 'chase', r))).toEqual([true, true, false]);
  });

  it('a harder fight is counted by itself: the story doesn’t move', () => {
    const run = beaten(3);
    const lost = afterBoss(run, 'chase', { won: false, best: 3 }, 2);
    expect(bossRun(lost, 'chase')).toMatchObject({ rank: 1, tries: 1, lost: 1 });
    const after = afterBoss(lost, 'chase', won, 2);
    expect(bossRun(after, 'chase')).toMatchObject({ rank: 2, tries: 2, lost: 0, won: 1 });
    expect({ ...after, bosses: {} }).toEqual({ ...run, bosses: {} });
  });

  it('what comes next: the next one on the roofs, then the other bosses, then nothing', () => {
    expect(nextFight(beaten(3, { chase: 2 }), 'chase')).toEqual({ act: 2, boss: 'chase', rank: 3 });
    expect(nextFight(beaten(3, { chase: 3 }), 'chase')).toEqual({ boss: 'conductor', rank: 1 });
    expect(nextFight(beaten(3, { chase: 3, conductor: 2, actor: 1, twins: 3 }), 'chase')).toEqual({ boss: 'actor', rank: 2 });
    const all = { conductor: 3, actor: 3, twins: 3 };
    expect(nextFight(beaten(3, { ...all, chase: 3 }), 'chase')).toBeNull();
    expect(nextFight(beaten(3, all), 'twins')).toEqual({ act: 2, boss: 'chase', rank: 2 });
    expect(nextFight(beaten(2, all), 'twins')).toBeNull(); // Act II isn't won yet: that's the story, not a harder fight
  });

  it('never harder than normal before you win it', () => {
    const run = { ...beaten(3), level: 0.7, tries: { 2: 4 } };
    expect(levelFor(run, { act: 2 })).toBe(0.7);
    expect(levelFor(run, { act: 2, boss: 'chase', rank: 2 })).toBe(0);
    expect(levelFor(afterBoss(run, 'chase', won, 2), { act: 2, boss: 'chase', rank: 2 })).toBe(0.7);
    expect(levelFor({ ...run, level: -0.6 }, { act: 2, boss: 'chase', rank: 3 })).toBe(-0.6);
  });

  it('the cards and the note have words for all of it', () => {
    expect([1, 2, 3].map((r) => twistsOf('chase', r))).toEqual([[], II, III]);
    expect(actAgain(2)).toBe(getAct(2));
    expect(actAgain(1, { rank: 2 })).toBe(getAct(1)); // only acts with harder fights
    const act = actAgain(2, { rank: LAST_RANK });
    expect(act).toMatchObject({ id: 2, key: 'chase', name: 'The Chase', kicker: 'FIGHT III', full: 'The Chase, fight III' });
    for (const touch of [true, false]) expect(noteFor(act, touch).join(' ')).not.toMatch(/undefined|[{}]/);
    expect(act.note).toEqual([TWISTS.pair.note(), TWISTS.gap.note(), getAct(2).note[2]]);
    expect(act.start({}).state.claws).toEqual([]);
    expect(act.lost.closed).toContain('closed');
    for (const id of FOES) expect(foeOf(id)).toMatchObject({ name: expect.any(String), line: expect.any(String) });
    for (const [key, id] of Object.entries(HARDER)) expect(getAct(id).key).toBe(key);
  });

  it('the fight report says what happened', () => {
    const turn = { way: 'left', claws: ['right', 'up'], sure: 0.62, fake: false, how: 'along', result: 'hurt', cost: 20, hit: 0, why: 'closed', last: false };
    expect(tellTurn(turn, 3, getAct(2).ways)).toBe('3. It waited at RIGHT and JUMP. You went LEFT, but that way was closed. −20');
    expect(tellTurn({ ...turn, way: 'up', claws: ['left', 'right'] }, 4, getAct(2).ways)).toContain('You jumped, but that way was closed. −20');
    const r = fightReport({ log: [turn, { ...turn, way: 'up', result: 'close', cost: 0, why: null }] }, { act: 2 });
    expect(r).toMatchObject({ guesses: { right: 1, of: 2 }, places: { left: 0, up: 2, right: 2 } });
    expect(costWords(r.cost[0].why)).toBe('taking a closed way');
  });

  it('the save keeps it, joins it, and still fits in the database', () => {
    const run = afterBoss(beaten(3), 'chase', won, 2);
    expect(bossRun(readRunText(progress(run).run), 'chase')).toEqual(bossRun(run, 'chase'));
    expect(bossRun(mergeRuns(run, beaten(4)), 'chase').rank).toBe(2);
    expect(bossRun(mergeRuns(beaten(4), run), 'chase').rank).toBe(2);
    expect(tidyRun({ act: 3, bosses: { chase: { rank: 99, won: 'x' }, clock: { rank: 3 } } }).bosses).toEqual({ chase: { won: 0, tries: 0, lost: 0, best: 0, taught: false, rank: 3 } });
    const big = { left: 1e9, right: 1e9, up: 1e9, down: 1e9 };
    const n = { 1: 1e9, 2: 1e9, 3: 1e9 };
    const boss = { won: 1e9, tries: 1e9, lost: 1e9, best: 1e9, taught: true, rank: 3 };
    const most = progress({ act: 4, moves: { 1: big, 2: big, 3: big }, best: 1e9, close: 1e9, lies: 1e9, tries: n, lost: n, level: -0.55, taught: { 1: true, 2: true, 3: true }, diary: `1${'r'.repeat(200)}`, bosses: Object.fromEntries(FOES.map((id) => [id, boss])), power: 'standin', daily: { day: 1e9, tries: 1e9, best: 1e9, wonDay: 1e9, streak: 1e9 } });
    expect(FOES).toHaveLength(BOSSES.length + 2); // the Chase and the Mirror
    expect(most.run.length).toBeLessThan(RUN_MAX);
  });
});
