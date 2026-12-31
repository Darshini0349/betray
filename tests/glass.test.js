// The Mirror, fights II and III (src/show/mirror.js: dark and swap), and their place in the game.

import { describe, expect, it } from 'vitest';
import { mergeRuns, progress, readRunText } from '../src/account/people.js';
import { actAgain, getAct, noteFor } from '../src/show/acts.js';
import { easeFor } from '../src/show/fair.js';
import { createMirror, MIRROR, MIRRORS } from '../src/show/mirror.js';
import { costWords, fightReport, tellTurn } from '../src/show/report.js';
import { afterBoss, bossRun, freshRun, isRankOpen, nextFight } from '../src/show/run.js';
import { LAST_RANK, TWISTS, twistsOf } from '../src/show/twists.js';
import { games, players } from '../dev/players.mjs';

const DT = 1 / 60;
const II = ['dark'];
const III = ['dark', 'swap'];

// Steps until test(state) is true, and gives back everything that happened on the way.
function until(g, test, look = () => {}) {
  const seen = [];
  for (let i = 0; i < 1200 && !g.state.over && !test(g.state); i++) {
    g.update(DT);
    seen.push(...g.events());
    look(g.state);
  }
  return seen;
}
const empty = (s) => MIRRORS.find((m) => m !== s.at && !s.fakes.includes(m)) ?? MIRRORS.find((m) => m !== s.at);
const quiet = (s) => s.leaping <= 0 && s.trading <= 0 && s.trades <= 0;
const others = (s) => MIRRORS.filter((m) => m !== s.aim);

// Raises the claw over an empty mirror and waits for its first leap.
function firstLeap(g) {
  until(g, (s) => s.phase === 'wait' && s.leaping <= 0);
  g.hold(empty(g.state));
  g.events();
  until(g, (s) => s.leaping > 0 || s.phase !== 'hold');
  return g.state.phase === 'hold';
}

describe('DARK GLASS', () => {
  it('no rules: exactly the old Mirror, never dark', () => {
    const play = (g) => {
      const log = [];
      for (let i = 0; i < 1500 && !g.state.over; i++) {
        const s = g.state;
        if (s.phase === 'wait') g.hold(empty(s));
        else if (s.phase === 'hold' && s.held > 1 && s.at !== s.aim && s.leaping <= 0) {
          g.hold(s.at);
          g.letGo();
        }
        g.update(DT);
        log.push(`${s.at}${s.phase}${s.pot}${s.dark}${s.trades}`, ...g.events().map((e) => e.type));
      }
      return log;
    };
    const old = play(createMirror({ seed: 3 }));
    expect(play(createMirror({ seed: 3, twists: [] }))).toEqual(old);
    expect(old.join()).not.toMatch(/true|trade/);
  });

  it('dark only while you hold the claw up', () => {
    const g = createMirror({ seed: 5, twists: II });
    expect(g.state.dark).toBe(false);
    g.hold('left');
    expect(g.state.dark).toBe(true);
    g.update(DT);
    g.letGo(); // too weak
    expect(g.state).toMatchObject({ phase: 'wait', dark: false });
    g.hold('left');
    until(g, (s) => s.held > 0.5);
    g.hold(g.state.at);
    g.letGo();
    expect(g.state).toMatchObject({ phase: 'rest', result: 'lie', dark: false });
  });

  it('the last question is never dark', () => {
    const g = createMirror({ seed: 5, twists: III });
    until(g, (s) => s.last && s.phase === 'last', (s) => {
      if (s.phase === 'wait' && s.leaping <= 0) g.hold(empty(s));
      else if (s.phase === 'hold' && s.pot >= 2 && quiet(s) && s.at !== s.aim) {
        g.hold(s.at);
        g.letGo();
      }
    });
    expect(g.state).toMatchObject({ phase: 'last', dark: false, trades: 0, trading: 0 });
    g.hold(g.state.favourite);
    expect(g.state.won).toBe(true);
  });

  it('you see where it landed, and longer when the game goes easy on you', () => {
    const shown = (slow) => {
      const g = createMirror({ seed: 5, twists: II, slow });
      expect(firstLeap(g)).toBe(true);
      let time = 0;
      until(g, (s) => s.glimpse <= 0, (s) => (time += s.leaping <= 0 && s.glimpse > 0 ? DT : 0));
      return time;
    };
    expect(shown(1)).toBeGreaterThan(MIRROR.look - 3 * DT);
    expect(shown(1.4)).toBeGreaterThan(shown(1) + 0.06);
  });

  it('a miss in the dark has its own tip', () => {
    const g = createMirror({ seed: 5, twists: II });
    g.hold('left');
    until(g, (s) => s.held > 0.5);
    g.hold('right');
    g.letGo();
    expect(g.events().find((e) => e.type === 'hurt')).toMatchObject({ why: 'dark', amount: MIRROR.missed });
    expect(getAct(3).lost.dark).toContain('claw lights');
  });
});

describe('MOVING MIRRORS', () => {
  it('after a leap the two mirrors you don’t point at change places, once or twice', () => {
    const counts = { 1: 0, 2: 0 };
    for (let seed = 1; seed <= 60; seed++) {
      const g = createMirror({ seed, twists: III });
      if (!firstLeap(g)) continue;
      const s = g.state;
      let at = s.at;
      let n = 0;
      while (s.phase === 'hold' && !quiet(s)) {
        g.update(DT);
        for (const e of g.events()) {
          if (e.type !== 'trade') continue;
          n += 1;
          expect(e.pair).toEqual(others(s)); // never the one you point at
          expect(s.at).toBe(e.pair.find((m) => m !== at)); // it goes along with its mirror
          at = s.at;
        }
      }
      if (s.phase === 'hold') counts[n] += 1;
    }
    // Always twice would put everything back where it was: you could look away.
    expect(counts[1]).toBeGreaterThan(10);
    expect(counts[2]).toBeGreaterThan(10);
    expect(counts[1] + counts[2]).toBeGreaterThan(40);
  });

  it('you see where it landed before they move, and they move one after the other', () => {
    let twice = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const g = createMirror({ seed, twists: III });
      if (!firstLeap(g)) continue;
      const s = g.state;
      let last = s.time + s.leaping;
      let gap = MIRROR.look;
      while (s.phase === 'hold' && !quiet(s)) {
        g.update(DT);
        for (const e of g.events()) {
          if (e.type !== 'trade') continue;
          expect(s.time - last).toBeGreaterThan(gap - 2 * DT);
          twice += gap === MIRROR.trade ? 1 : 0;
          last = s.time;
          gap = MIRROR.trade;
        }
      }
    }
    expect(twice).toBeGreaterThan(5);
  });

  it('nothing leaps while the mirrors move', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const g = createMirror({ seed, twists: III });
      if (!firstLeap(g)) continue;
      const seen = until(g, (s) => s.phase !== 'hold' || quiet(s));
      expect(seen.filter((e) => e.type === 'leap')).toEqual([]);
    }
  });

  it('false reflections move along too', () => {
    let moved = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const g = createMirror({ seed, twists: III });
      g.state.stage = 1;
      g.state.stageAt = 1;
      if (!firstLeap(g)) continue;
      const before = () => ({ at: g.state.at, fakes: [...g.state.fakes] });
      let was = before();
      while (g.state.phase === 'hold' && !quiet(g.state)) {
        g.update(DT);
        for (const e of g.events()) {
          if (e.type !== 'trade') continue;
          const other = (m) => (e.pair.includes(m) ? e.pair.find((x) => x !== m) : m);
          expect(before()).toEqual({ at: other(was.at), fakes: was.fakes.map(other) });
          moved += 1;
        }
        was = before();
        expect(was.fakes).not.toContain(was.at);
      }
    }
    expect(moved).toBeGreaterThan(20);
  });

  it('whoever follows it can strike at once, while they still move', () => {
    let hits = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const g = createMirror({ seed, twists: III });
      if (!firstLeap(g)) continue;
      until(g, (s) => s.phase !== 'hold' || (s.trades === 0 && s.trading > 0 && s.held > 0.5));
      if (g.state.phase !== 'hold') continue;
      g.hold(g.state.at);
      g.letGo();
      expect(g.state.result).toBe('lie');
      hits += 1;
    }
    expect(hits).toBeGreaterThan(15);
  });

  it('the mirrors stand still again after a strike, a burst or a weak claw', () => {
    for (const end of [(g) => { g.hold(g.state.at); g.letGo(); }, (g) => until(g, (s) => s.phase === 'rest')]) {
      const g = createMirror({ seed: 5, twists: III });
      firstLeap(g);
      end(g);
      expect(g.state).toMatchObject({ phase: 'rest', dark: false, trades: 0, trading: 0 });
    }
    const g = createMirror({ seed: 5, twists: III });
    firstLeap(g);
    g.state.held = 0.1;
    g.letGo();
    expect(g.state).toMatchObject({ phase: 'wait', dark: false, trades: 0, trading: 0 });
  });
});

describe('fair', () => {
  it('the same seed and the same hands give the same fight', () => {
    const play = () => {
      const g = createMirror({ seed: 12, twists: III });
      const log = [];
      for (let i = 0; i < 1200 && !g.state.over; i++) {
        const s = g.state;
        if (s.phase === 'wait' && s.leaping <= 0) g.hold(empty(s));
        else if (s.phase === 'hold' && s.pot >= 3 && quiet(s)) {
          g.hold(s.at);
          g.letGo();
        }
        g.update(DT);
        log.push(...g.events());
      }
      return log;
    };
    expect(play()).toEqual(play());
  });

  // 200 fights each, with players who sometimes lose sight of it.
  it('harder every time, a good player still wins, and pressing anything never does', () => {
    const rate = (who, rank, ease = {}) => {
      let n = 0;
      for (let seed = 1; seed <= 200; seed++) n += games.mirror(players[who], seed, { twists: twistsOf('mirror', rank), ...ease }).won ? 1 : 0;
      return n / 200;
    };
    const novice = [1, 2, 3].map((r) => rate('novice', r));
    expect(novice[1]).toBeLessThan(novice[0] - 0.2);
    expect(novice[2]).toBeLessThan(novice[1]);
    for (const rank of [2, 3]) {
      expect(rate('good', rank)).toBeGreaterThan(0.8);
      expect(rate('masher', rank)).toBeLessThan(0.03);
    }
    const { time, harm } = easeFor(-1);
    expect(rate('novice', 3, { slow: time, harm })).toBeGreaterThan(novice[2] + 0.15); // and who keeps losing gets there
  }, 30000);
});

describe('fights I, II and III in the mirrors', () => {
  const beaten = (act, bosses = {}) => ({ ...freshRun(), act, bosses: Object.fromEntries(Object.entries(bosses).map(([id, rank]) => [id, { won: 1, rank }])) });
  const won = { won: true, you: 60, best: 20 };
  const all = { conductor: 3, actor: 3, twins: 3 };

  it('open once Act III is won, also in an old save', () => {
    expect([1, 2, 3].map((r) => isRankOpen(beaten(3), 'mirror', r))).toEqual([true, false, false]);
    expect([1, 2, 3].map((r) => isRankOpen(beaten(4), 'mirror', r))).toEqual([true, true, false]);
    expect([1, 2, 3].map((r) => isRankOpen(afterBoss(beaten(4), 'mirror', won, 2), 'mirror', r))).toEqual([true, true, true]);
  });

  it('what comes next: the next one in the mirrors, then what is left, then nothing', () => {
    expect(nextFight(beaten(4, { mirror: 2 }), 'mirror')).toEqual({ act: 3, boss: 'mirror', rank: 3 });
    expect(nextFight(beaten(4, { ...all, mirror: 3 }), 'mirror')).toEqual({ act: 2, boss: 'chase', rank: 2 });
    expect(nextFight(beaten(4, { ...all, chase: 3 }), 'chase')).toEqual({ act: 3, boss: 'mirror', rank: 2 });
    expect(nextFight(beaten(3, { ...all, chase: 3 }), 'chase')).toBeNull(); // Act III isn't won yet
    expect(nextFight(beaten(4, { ...all, chase: 3, mirror: 3 }), 'mirror')).toBeNull();
  });

  it('the card and the note have words for all of it', () => {
    expect([1, 2, 3].map((r) => twistsOf('mirror', r))).toEqual([[], II, III]);
    const act = actAgain(3, { rank: LAST_RANK });
    expect(act).toMatchObject({ id: 3, key: 'mirror', name: 'The Mirror', kicker: 'FIGHT III', full: 'The Mirror, fight III' });
    for (const touch of [true, false]) expect(noteFor(act, touch).join(' ')).not.toMatch(/undefined|[{}]/);
    expect(act.note.slice(0, 2)).toEqual([TWISTS.dark.note(), TWISTS.swap.note()]);
    const { state, hold } = act.start({});
    hold('left');
    expect(state.dark).toBe(true);
  });

  it('the fight report says what happened', () => {
    const turn = { way: 'left', claws: ['up'], sure: 0.6, result: 'hurt', cost: 15, hit: 0, why: 'dark', last: false };
    expect(tellTurn(turn, 2, getAct(3).ways, { hunt: true })).toMatch(/^2\. You struck LEFT: it wasn’t there\. −15$/);
    expect(costWords(fightReport({ log: [turn] }, { act: 3 }).cost[0].why)).toBe('striking an empty mirror in the dark');
  });

  it('the save keeps it and joins it', () => {
    const run = afterBoss(beaten(4), 'mirror', won, 2);
    expect(bossRun(readRunText(progress(run).run), 'mirror')).toEqual(bossRun(run, 'mirror'));
    expect(bossRun(mergeRuns(beaten(4), run), 'mirror').rank).toBe(2);
    expect({ ...run, bosses: {} }).toEqual({ ...beaten(4), bosses: {} }); // the story doesn't move
  });
});
