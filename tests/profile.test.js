// What kind of player are you? (src/show/profile.js): the diary, the numbers and the kinds.

import { describe, expect, it } from 'vitest';
import { createRng } from '../src/engine/rng.js';
import { mergeRuns, progress, RUN_MAX, tidyRun } from '../src/account/people.js';
import { createChase, WAYS as THREE } from '../src/show/chase.js';
import { createClaw, SPOTS } from '../src/show/claw.js';
import { MINDS } from '../src/show/minds.js';
import { createMirror } from '../src/show/mirror.js';
import { analyse, DIARY_MAX, ENOUGH, inTen, letter, MARKS, remember, tidyDiary, TYPES, typeOf, WAYS } from '../src/show/profile.js';
import { afterMoves, facts } from '../src/show/profileCard.js';
import { afterAct, freshRun } from '../src/show/run.js';
import { LINE } from '../src/show/shared.js';

const DT = 1 / 60;

describe('what a fight writes down', () => {
  // Plays the ways `pick` chooses, one per turn.
  function fight(boss, seed, pick, turns = 12) {
    const g = createClaw({ seed, boss });
    const kinds = [];
    for (let k = 0; k < turns; k++) {
      while (g.state.phase === 'rest') g.update(DT);
      const s = g.state;
      if (s.phase !== 'choose') break;
      s.you = 100;
      const way = pick(s, k);
      kinds.push({ way, guess: s.guess, sure: s.sure, claws: [...s.claws], fake: s.fake, agree: s.agree });
      g.press(way);
    }
    return { path: g.state.path, kinds };
  }

  it('Act I: along, a lie while it is sure, and a lie that came too early', () => {
    const away = (s) => SPOTS.find((d) => !s.claws.includes(d));
    const { path, kinds } = fight('counter', 1, (s, k) => (k === 0 || k === 4 ? away(s) : s.guess), 5);
    expect(path).toHaveLength(5);
    expect(path[0]).toBe(letter(kinds[0].way, 'early'));
    expect(path.slice(1, 4)).toBe(kinds.slice(1, 4).map((x) => letter(x.way)).join(''));
    expect(kinds[4].sure).toBeGreaterThanOrEqual(LINE);
    expect(path[4]).toBe(letter(kinds[4].way, 'lie'));
  });

  it('every boss: a letter for each move, and "lie" only for a real try while it was sure', () => {
    for (const boss of Object.keys(MINDS)) {
      for (let seed = 1; seed <= 20; seed++) {
        const me = createRng(seed + 70);
        let last = null;
        const { path, kinds } = fight(boss, seed, (s) => (last = me.next() < 0.6 && s.guess !== s.closed ? s.guess : me.pick(SPOTS.filter((d) => d !== s.closed))), 14);
        expect(path).toHaveLength(kinds.length);
        kinds.forEach((x, i) => {
          const tried = x.claws.length > 0 && !x.agree && (x.fake || !x.claws.includes(x.way));
          expect(path[i]).toBe(letter(x.way, !tried ? 'along' : x.sure >= LINE ? 'lie' : 'early'));
        });
        expect(last).not.toBeNull();
      }
    }
  });

  it('no move, no letter: waiting too long and a closed spot write nothing', () => {
    const g = createClaw({ seed: 1, boss: 'conductor' });
    g.press('left');
    while (g.state.phase !== 'choose') g.update(DT);
    g.press('left'); // closed
    expect(g.state.path).toBe('l');
    for (let i = 0; i < 200; i++) g.update(DT);
    expect(g.state.path).toBe('l');
  });

  it('Act II: another way is a lie only when it was sure. Act III writes nothing', () => {
    const g = createChase({ seed: 3 });
    let count = 0;
    const wanted = [];
    for (let i = 0; i < 4000 && wanted.length < 12; i++) {
      g.state.you = 100;
      g.update(DT);
      const s = g.state;
      if (s.phase !== 'come' || s.count === count) continue;
      count = s.count;
      const way = wanted.length % 4 === 3 ? THREE.find((w) => w !== s.guess) : s.guess;
      wanted.push(letter(way, way !== s.guess && s.sure >= LINE ? 'lie' : 'along'));
      g.press(way);
    }
    expect(g.state.path).toBe(wanted.join(''));
    expect(g.state.path).toMatch(/[LRU]/);
    const m = createMirror({ seed: 1 });
    m.hold('left');
    expect(m.state.path).toBe('');
  });
});

describe('the diary', () => {
  it('adds each fight with the number of its boss, and leaves Act III and empty fights out', () => {
    let run = remember(freshRun(), { act: 1 }, 'rrL');
    run = remember(run, { act: 1, boss: 'twins' }, 'uuuD');
    run = remember(run, { act: 2 }, 'l');
    expect(run.diary).toBe('1rrL5uuuD2l');
    expect(remember(run, { act: 3 }, 'rr')).toBe(run);
    expect(remember(run, { act: 1 }, '')).toBe(run);
    expect(Object.keys(MARKS).filter((id) => id !== 'chase').sort()).toEqual(Object.keys(MINDS).sort());
  });

  it('never gets too long, and always starts with a boss', () => {
    let run = freshRun();
    for (let i = 0; i < 40; i++) {
      run = remember(run, { act: 1, boss: i % 2 ? 'actor' : null }, 'rrrL'.repeat(1 + (i % 9)));
      expect(run.diary.length).toBeLessThanOrEqual(DIARY_MAX);
      expect(run.diary).toMatch(/^[1-5]/);
      expect(run.diary.endsWith('rrrL')).toBe(true);
    }
    const long = remember(freshRun(), { act: 1, boss: 'actor' }, 'r'.repeat(300)).diary;
    expect(long).toBe(`4${'r'.repeat(DIARY_MAX - 1)}`); // one endless fight keeps its boss
  });

  it('nonsense in the save becomes an empty diary', () => {
    for (const bad of [null, undefined, 7, {}, [], 'rrr', '<script>']) expect(tidyDiary(bad)).toBe('');
    expect(tidyDiary('1r r"L')).toBe('1rrL');
  });

  it('is kept by a login, on the device you play on, and still fits', () => {
    expect(tidyRun({ diary: '1rrL' }).diary).toBe('1rrL');
    expect(tidyRun({}).diary).toBe('');
    expect(mergeRuns({ diary: '1rr' }, { diary: '1ll' }).diary).toBe('1rr');
    expect(mergeRuns({}, { diary: '1ll' }).diary).toBe('1ll');
    const big = { left: 1e9, right: 1e9, up: 1e9, down: 1e9 };
    const n = { 1: 1e9, 2: 1e9, 3: 1e9 };
    const boss = { won: 1e9, tries: 1e9, lost: 1e9, best: 1e9, taught: true };
    const text = progress({ act: 4, moves: { 1: big, 2: big, 3: big }, best: 1e9, close: 1e9, lies: 1e9, tries: n, lost: n, taught: { 1: true, 2: true, 3: true }, bosses: { conductor: boss, actor: boss, twins: boss }, level: -0.55, diary: `1${'<'.repeat(500)}` }).run;
    expect(text.length).toBeLessThan(RUN_MAX);
  });

  it('winning or losing a fight does not touch it', () => {
    const run = { ...freshRun(), diary: '1rrL' };
    expect(afterAct(run, 1, { won: true, best: 1, close: 0, lies: 1, moves: {} }).diary).toBe('1rrL');
  });
});

describe('the numbers', () => {
  it('how often you go each way', () => {
    const { ways, top, moves } = analyse('1rrrL1ru');
    expect(moves).toBe(6);
    expect(ways).toEqual({ left: 1 / 6, up: 1 / 6, right: 4 / 6, down: 0 });
    expect(top).toBe('right');
  });

  it('how often you change direction: never across two fights, and not against the Conductor, where you must', () => {
    expect(analyse('1rrll').switches).toBeCloseTo(1 / 3);
    expect(analyse('1rr1ll').switches).toBe(0);
    expect(analyse('3lrulru').switches).toBeNull();
    expect(analyse('3lrulru1rrr').switches).toBe(0);
  });

  it('a lie makes everybody change direction, so the kind only looks at changes without one', () => {
    const seen = analyse('1rrLrrUrrD');
    expect(seen.switches).toBeGreaterThan(0.5);
    expect(seen.restless).toBe(0);
  });

  it('when you lie, where to, and how many came too early', () => {
    const seen = analyse('1rrrLrLr^');
    expect(seen.wait).toBeCloseTo((3 + 1 + 1) / 3);
    expect(seen.lieWay).toEqual({ way: 'left', share: 2 / 3 });
    expect(seen.early).toBeCloseTo(1 / 3);
    expect(analyse('1rrrr')).toMatchObject({ wait: null, lieWay: null, early: 0 });
    expect(analyse('1rrLrrLrrUrrU').lieWay).toBeNull(); // half and half is not "mostly"
    expect(analyse('4rRrRrR').lieWay).toBeNull(); // the Actor's fake claw chose the way, not you
  });

  it('finds the sequence you repeat, and says it the way you play it: the lie comes last', () => {
    expect(analyse('1rrLrrLrrLrrL').pattern).toMatchObject({ ways: ['right', 'right', 'left'], times: 4, share: 1 });
    expect(analyse('1uurrLrrLrrLrr').pattern.ways).toEqual(['right', 'right', 'left']);
    expect(analyse('3lrulrulrulru').pattern).toMatchObject({ ways: ['left', 'right', 'up'], times: 4 });
    expect(analyse('1lrlrlrlrlrlr').pattern.ways).toHaveLength(2); // not "left, right, left, right"
  });

  it('one way all the time is no sequence, and two fights are not one', () => {
    expect(analyse(`1${'r'.repeat(40)}`).pattern).toBeNull();
    expect(analyse('1rrl1rrl').pattern).toBeNull(); // only twice
    expect(analyse('1rr1L1rr1L1rr1L1rr1L').pattern).toBeNull();
  });

  it('does not see patterns in pure chance', () => {
    let found = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const me = createRng(seed);
      if (analyse(`1${Array.from({ length: 80 }, () => letter(me.pick(SPOTS))).join('')}`).pattern) found += 1;
    }
    expect(found).toBeLessThan(20);
  });

  it('the same diary always gives the same answer', () => {
    const text = '1rrrLrru<5dddLd2rrurL3lrulR';
    expect(analyse(text)).toEqual(analyse(text));
  });
});

describe('the kinds of player', () => {
  const kind = (path, mark = '1') => analyse(mark + path).type;

  it('says nothing before it has seen enough', () => {
    expect(analyse('').type).toBeNull();
    expect(typeOf(freshRun())).toBeNull();
    expect(typeOf({})).toBeNull(); // a save from before the diary
    expect(kind('r'.repeat(ENOUGH - 1))).toBeNull();
    expect(kind('r'.repeat(ENOUGH))).toBe('shadow');
  });

  it('each kind, from the way it plays', () => {
    expect(kind('rrrrrrrrrLrrrrrrrrrrrr')).toBe('shadow'); // nearly never lies
    expect(kind('rr<rrr^rrr<rrLrrrvrr')).toBe('spark'); // lies too soon
    expect(kind('<u>v<^>d<^v>u<>^v<')).toBe('wind'); // always somewhere else
    expect(kind('rrLrrLrrLrrLrrLrrL')).toBe('clock'); // the same again and again
    expect(kind('rrrrLrrrUrrrrDrrrLrrrrU')).toBe('spider'); // waits, then strikes
    expect(kind('rrLrUrrDrLrrUrDrrL')).toBe('fox'); // some truth, some lies
  });

  it('against the Conductor everybody changes direction: only no pattern at all makes you the Wind', () => {
    expect(kind('lrulruldlrulrulr', '3')).not.toBe('wind');
    expect(kind('lrudlduruldrdulrudrl', '3')).toBe('wind');
  });

  it('waiting is only patience where you may lie when you like: the Twins make everybody wait', () => {
    expect(kind('rrrruLrrrruDrrrrlU', '5')).toBe('fox');
  });

  it('every kind has a name, a line and a tip, and together they fit any player', () => {
    const me = createRng(5);
    for (let i = 0; i < 300; i++) {
      const hows = ['along', 'along', 'lie', 'early'].slice(0, 1 + Math.floor(4 * me.next()));
      const path = Array.from({ length: 15 + Math.floor(60 * me.next()) }, () => letter(me.pick(SPOTS), me.pick(hows))).join('');
      const type = kind(path, me.pick(Object.values(MARKS)));
      expect(TYPES[type]).toMatchObject({ name: expect.stringMatching(/^The /), line: expect.any(String), tip: expect.any(String) });
    }
  });

  it('changes slowly: one odd fight does not turn a Spider into something else', () => {
    let run = freshRun();
    for (let i = 0; i < 4; i++) run = remember(run, { act: 1 }, 'rrrrLrrrUrrrrDrrrL');
    expect(typeOf(run)).toBe('spider');
    expect(typeOf(remember(run, { act: 1 }, '<r^rr'))).toBe('spider');
  });
});

describe('the words on the card', () => {
  const said = (diary) => Object.fromEntries(facts(analyse(diary)));

  it('plain numbers', () => {
    expect(inTen(0.38)).toBe('4 in 10');
    expect(afterMoves(0.3)).toBe('at once');
    expect(afterMoves(1.2)).toBe('after 1 move');
    expect(afterMoves(2.6)).toBe('after 3 moves');
  });

  it('only says what it knows', () => {
    const shadow = said(`1${'r'.repeat(20)}`);
    expect(shadow['You lie']).toBe('never');
    expect(shadow).not.toHaveProperty('Your lies mostly go');
    expect(shadow['Your pattern']).toBe('none');
    expect(said(`1${'r'.repeat(12)}U${'r'.repeat(12)}`)['You lie']).toBe('almost never');
    expect(said('3lrulrulrulrulru')).not.toHaveProperty('You change direction');
    const clock = said('1rrLrrLrrLrrLrrL');
    expect(clock['Your lies mostly go']).toBe('LEFT');
    expect(clock['Your pattern']).toContain('aria-label="right, right, left"');
    expect(clock).not.toHaveProperty('Lies that came too early');
  });

  it('shows the four ways in one fixed order', () => {
    expect(WAYS).toEqual(['left', 'up', 'right', 'down']);
    expect([...WAYS].sort()).toEqual([...SPOTS].sort());
  });
});

it('only watches: no boss and no rule reads the diary', () => {
  for (const boss of Object.keys(MINDS)) {
    const [a, b] = [createClaw({ seed: 9, boss }), createClaw({ seed: 9, boss })];
    b.state.path = 'LLLLLLLL';
    const me = createRng(4);
    for (let i = 0; i < 12; i++) {
      for (const g of [a, b]) while (g.state.phase === 'rest') g.update(DT);
      if (a.state.phase !== 'choose') break;
      expect([b.state.guess, b.state.sure, b.state.claws, b.state.fake]).toEqual([a.state.guess, a.state.sure, a.state.claws, a.state.fake]);
      const way = me.pick(SPOTS.filter((d) => d !== a.state.closed));
      a.press(way);
      b.press(way);
    }
  }
});
