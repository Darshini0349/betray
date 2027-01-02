// ONE LIFE (src/show/oneLife.js): one health bar, one fight after another, and your record.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mergeRuns, tidyRun } from '../src/account/people.js';
import { playLife } from '../dev/lifeBots.mjs';
import { createRng } from '../src/engine/rng.js';
import { actOfLife } from '../src/show/acts.js';
import { afterLife, boutOf, foeAt, foesOf, fooledBy, LIFE, lifeBest, lifeOpen, newLife, nextLife } from '../src/show/oneLife.js';
import { freshRun, HARDER } from '../src/show/run.js';
import { createCore } from '../src/show/shared.js';
import { FITS, TWISTS } from '../src/show/twists.js';

const WON = { ...freshRun(), act: 4 }; // the whole story
const ONE = { ...freshRun(), act: 2 }; // only Act I
const SEEDS = Array.from({ length: 60 }, (_, i) => i * 7919 + 1);
const at = (life, n) => boutOf({ ...life, n });
const start = (bout) => actOfLife(bout).start({ slow: bout.time, harm: bout.harm, habits: {} });

describe('who comes', () => {
  it('opens with the other bosses, when Act I is won, and only uses acts you have won', () => {
    expect(lifeOpen(freshRun())).toBe(false);
    expect(lifeOpen(ONE)).toBe(true);
    expect(foesOf(ONE)).toEqual(['counter', 'conductor', 'actor', 'twins']);
    expect(foesOf({ ...ONE, act: 3 })).toEqual(['counter', 'conductor', 'actor', 'twins', 'chase']);
    expect(foesOf(WON)).toEqual(['counter', 'conductor', 'actor', 'twins', 'chase', 'mirror']);
  });

  it.each([['all three acts', WON], ['two acts', { ...ONE, act: 3 }], ['Act I', ONE]])('%s: everybody once per round, and never the same one twice in a row', (_, run) => {
    for (const seed of SEEDS) {
      const life = newLife(run, seed);
      const size = life.pool.length;
      const list = Array.from({ length: size * 4 }, (_, i) => foeAt(life, i + 1));
      for (let r = 0; r < 4; r++) expect([...list.slice(r * size, (r + 1) * size)].sort()).toEqual([...life.pool].sort());
      for (let i = 1; i < list.length; i++) expect(list[i]).not.toBe(list[i - 1]);
    }
  });

  it('never more than three fights in a row on the stage of Act I', () => {
    for (const seed of SEEDS) {
      const life = newLife(WON, seed);
      const acts = Array.from({ length: 24 }, (_, i) => at(life, i + 1).act).join('');
      expect(acts).not.toContain('1111');
      expect(acts).not.toMatch(/22|33|23|32/); // and the other two never follow each other at once
    }
  });

  it('a new run has a new order, and the same run always the same fights', () => {
    const order = (seed) => Array.from({ length: 6 }, (_, i) => foeAt(newLife(WON, seed), i + 1)).join();
    expect(new Set(SEEDS.map(order)).size).toBeGreaterThan(40);
    expect(new Set(SEEDS.map((seed) => foeAt(newLife(WON, seed), 1))).size).toBe(4); // it may start with each boss of Act I
    const life = newLife(WON, 5);
    for (let n = 1; n < 20; n++) expect(at(life, n)).toEqual(at(life, n));
  });
});

describe('it gets harder', () => {
  it('no special rule at first, then one, then two different ones that fit', () => {
    for (const seed of SEEDS) {
      const life = newLife(WON, seed);
      for (let n = 1; n <= 14; n++) {
        const { boss, twists } = at(life, n);
        expect(twists).toHaveLength(n < LIFE.rules[0] ? 0 : n < LIFE.rules[1] ? 1 : 2);
        expect(new Set(twists).size).toBe(twists.length);
        for (const t of twists) expect(FITS[boss]).toContain(t);
      }
    }
  });

  it('every fight a little faster and a little more dangerous, but never without end', () => {
    const life = newLife(WON, 3);
    expect(at(life, 1)).toMatchObject({ time: 1, harm: 1 });
    for (let n = 2; n < 40; n++) {
      expect(at(life, n).time).toBeLessThanOrEqual(at(life, n - 1).time);
      expect(at(life, n).harm).toBeGreaterThanOrEqual(at(life, n - 1).harm);
      expect(at(life, n).time).toBeGreaterThanOrEqual(0.6);
      expect(at(life, n).harm).toBeLessThanOrEqual(1.6);
    }
  });
});

describe('one health bar', () => {
  it.each([1, 2, 3])('act %i starts with the health you have left, and a whole boss', (act) => {
    const life = { ...newLife(WON, 11), you: 37 };
    const n = Array.from({ length: 6 }, (_, i) => i + 1).find((i) => at(life, i).act === act);
    const { state } = start(at(life, n));
    expect(state).toMatchObject({ you: 37, boss: 100, over: false });
  });

  it('takes the health you have left to the next fight, and nothing is given back', () => {
    let life = newLife(WON, 2);
    expect(life).toMatchObject({ n: 1, you: 100 });
    life = nextLife(life, { won: true, you: 61 });
    expect(life).toMatchObject({ n: 2, you: 61 });
    expect(boutOf(life).carry.you).toBe(61);
    expect(nextLife(life, { won: true, you: 0.4 }).you).toBe(1); // a won fight never leaves you with nothing
  });

  it('your lies hurt twice as much, going along costs little, and a mistake costs the same', () => {
    const play = (opts) => {
      const core = createCore(opts);
      core.grab(4);
      const grab = 100 - core.state.you;
      core.hurt(12, { why: 'tricked' });
      const hurt = 100 - core.state.you - grab;
      core.state.pot = 3;
      core.wound(15);
      return { grab, hurt, wound: 100 - core.state.boss };
    };
    const [normal, life] = [play({}), play(boutOf(newLife(WON, 1)).carry)];
    expect(normal).toEqual({ grab: 4, hurt: 12, wound: 15 });
    expect(life).toEqual({ grab: 1, hurt: 12, wound: 30 });
  });
});

describe('the record', () => {
  it('counts the bosses you fooled, and only goes up', () => {
    const life = { ...newLife(WON, 1), n: 5 };
    expect(fooledBy(life, { won: false })).toBe(4);
    expect(fooledBy(life, { won: true })).toBe(5);
    let run = WON;
    expect(lifeBest(run)).toBe(0);
    run = afterLife(run, 4);
    expect(lifeBest(run)).toBe(4);
    expect(lifeBest(afterLife(run, 2))).toBe(4);
    expect(lifeBest(afterLife(run, 9))).toBe(9);
    expect(newLife(run).record).toBe(4);
  });

  it('changes nothing else in the save', () => {
    const { life, ...rest } = afterLife(WON, 3);
    const { life: _, ...before } = WON;
    expect(rest).toEqual(before);
    expect(life).toEqual({ best: 3 });
  });

  it('a login keeps the better one of two phones, and drops nonsense', () => {
    expect(mergeRuns(afterLife(WON, 3), afterLife(WON, 7)).life).toEqual({ best: 7 });
    expect(mergeRuns(WON, afterLife(WON, 7)).life).toEqual({ best: 7 });
    expect(mergeRuns(WON, WON).life).toBeNull();
    expect(tidyRun({ life: { best: 1e9, x: 1 } }).life).toEqual({ best: 999 });
    for (const life of ['a lot', 5, null]) expect(tidyRun({ life }).life).toBeNull();
  });
});

describe('the words before a fight', () => {
  it('who it is and the new rule, in words without gaps', () => {
    for (const seed of SEEDS.slice(0, 20)) {
      for (let n = 1; n <= 12; n++) {
        const bout = at(newLife(WON, seed), n);
        const act = actOfLife(bout);
        expect(act.id).toBe(HARDER[bout.boss] ?? 1);
        expect(act.kicker).toBe(`ONE LIFE · FIGHT ${n}`);
        expect(act.words).not.toMatch(/undefined|[{}]|\.\./);
        expect(act.words.length).toBeGreaterThan(5);
        expect(act.words.length).toBeLessThan(75);
        for (const t of bout.twists) expect(act.words).toContain(TWISTS[t].name);
      }
    }
  });
});

describe('how far the test players get', () => {
  // Their mistakes are luck: the same luck every time, so this test always says the same.
  beforeEach(() => vi.spyOn(Math, 'random').mockImplementation(createRng(20270102).next));
  afterEach(() => vi.restoreAllMocks());

  const middle = (who, run = WON) => {
    const all = Array.from({ length: 80 }, (_, i) => playLife(who, i + 1, run).fooled).sort((a, b) => a - b);
    return { half: all[40], most: all.at(-1) };
  };

  it('pressing anything, or never lying, gets you nowhere', () => {
    for (const run of [WON, ONE]) {
      expect(middle('masher', run).half).toBe(0);
      expect(middle('careful', run).half).toBe(0);
    }
  });

  it('the better you play, the further you get, and every run ends', () => {
    for (const run of [WON, ONE]) {
      const [beginner, okay, good] = ['beginner', 'okay', 'good'].map((who) => middle(who, run));
      expect(beginner.half).toBeGreaterThanOrEqual(1);
      expect(okay.half).toBeGreaterThanOrEqual(beginner.half + 2);
      expect(good.half).toBeGreaterThanOrEqual(okay.half);
      expect(good.most).toBeLessThan(20);
    }
  });
});
