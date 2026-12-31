// The fight report (src/show/report.js): what a fight writes down, what the report counts, and its words.

import { describe, expect, it } from 'vitest';
import { createChase } from '../src/show/chase.js';
import { createClaw, SPOTS } from '../src/show/claw.js';
import { createMirror, MIRRORS } from '../src/show/mirror.js';
import { costWords, fightReport, highlight, kindOfTurn, PLACES, shortLine, sumUp, tellTurn } from '../src/show/report.js';
import { LINE } from '../src/show/shared.js';

const DT = 1 / 60;
const NAMES = { left: 'LEFT', up: 'UP', right: 'RIGHT', down: 'DOWN' };
const lostOf = (r) => r.cost.reduce((a, c) => a + c.amount, 0);

// A turn, with only what matters to the test.
const turn = (t) => ({ way: 'left', claws: ['left'], sure: 0.3, fake: false, how: 'along', result: 'grab', cost: 0, hit: 0, why: null, last: false, ...t });
const grab = turn({ cost: 3, why: 'grab' });
const lie = turn({ way: 'up', sure: 0.6, how: 'lie', result: 'lie', hit: 14 });
const early = turn({ way: 'up', how: 'early', result: 'hurt', cost: 9, why: 'unsure' });
const slow = turn({ way: null, result: 'hurt', cost: 8, why: 'slow' });

// Plays a whole fight in Act I; pick(s, k) chooses. Returns the state and what was on the stage at each press.
function fight(boss, seed, pick) {
  const g = createClaw({ seed, boss });
  const s = g.state;
  const seen = [];
  for (let i = 0; i < 60 * 400 && !s.over; i++) {
    if (s.phase === 'choose' && s.t > 0.3) {
      const way = pick(s, seen.length);
      if (way) {
        seen.push({ way, claws: [...s.claws], sure: s.sure, fake: s.fake });
        g.press(way);
      }
    } else if (s.phase === 'last' && s.t > 0.6) g.press(SPOTS.find((d) => d !== s.guess));
    g.update(DT);
  }
  return { s, seen };
}
const away = (s) => SPOTS.find((d) => d !== s.closed && !s.claws.includes(d));

describe('what a fight writes down', () => {
  for (const boss of ['counter', 'conductor', 'actor', 'twins']) {
    it(`Act I, ${boss}: every turn exactly as it stood when you pressed`, () => {
      for (let seed = 1; seed <= 6; seed++) {
        const { s, seen } = fight(boss, seed, (st, k) => (k % 4 === 3 ? away(st) : (st.guess ?? away(st))));
        const pressed = s.log.filter((t) => t.way && !t.last);
        expect(pressed.map(({ way, claws, sure, fake }) => ({ way, claws, sure, fake: Boolean(fake) }))).toEqual(seen.map((t) => ({ ...t, fake: Boolean(t.fake) })));
        expect(s.over).toBe(true);
      }
    });
  }

  it('the lies in it are the lies the fight counted', () => {
    const { s } = fight('counter', 3, (st) => (st.sure >= LINE && st.pot >= 3 ? away(st) : st.guess));
    const r = fightReport(s);
    expect(r.lies.worked).toBeGreaterThan(2);
    expect(r.lies.worked).toBe(s.lies);
    expect(Math.max(...r.turns.map((t) => t.hit))).toBe(s.best);
  });

  it('a turn keeps nothing of the turn before', () => {
    const { s } = fight('counter', 3, (st, k) => (st.sure >= LINE && st.pot >= 3 ? away(st) : st.guess));
    for (const t of s.log) {
      if (t.result === 'lie') expect(t).toMatchObject({ cost: 0, why: null });
      if (t.result === 'grab') expect(t).toMatchObject({ hit: 0, why: 'grab', how: 'along' });
    }
    expect(s.log.some((t) => t.result === 'lie') && s.log.some((t) => t.result === 'grab')).toBe(true);
  });

  it('waiting is a turn too, without a way', () => {
    const { s } = fight('counter', 2, () => null);
    expect(s.log.length).toBeGreaterThan(3);
    expect(s.log.every((t) => t.way === null && t.why === 'slow')).toBe(true);
    expect(fightReport(s).cost).toEqual([{ why: 'slow', amount: 100 }]);
  });

  it('Act II: turns and crashes', () => {
    const g = createChase({ seed: 4 });
    const s = g.state;
    let n = 0;
    for (let i = 0; i < 60 * 400 && !s.over; i++) {
      if (s.phase === 'come' && s.count !== n && s.t > 0.3 && s.count % 3) {
        n = s.count;
        g.press(s.guess);
      }
      g.update(DT);
    }
    const r = fightReport(s, { act: 2 });
    expect(r.turns.some((t) => t.why === 'crash' && t.way === null)).toBe(true);
    expect(r.turns.some((t) => t.way && t.claws[0] === t.way)).toBe(true);
    expect(lostOf(r)).toBe(100 - s.you);
  });

  it('Act III: where you struck and where it hid', () => {
    const g = createMirror({ seed: 4 });
    const s = g.state;
    for (let i = 0; i < 60 * 400 && !s.over; i++) g.update(DT);
    const r = fightReport(s, { act: 3 });
    expect(r.hunt).toBe(true);
    expect(r.guesses.of).toBe(0);
    expect(r.turns.every((t) => MIRRORS.includes(t.claws[0]))).toBe(true);
    expect(Object.values(r.places)).toEqual([0, 0, 0, 0]); // you never struck: nothing to learn from
    expect(sumUp(r)).toBe('You never struck.');
    expect(lostOf(r)).toBe(100 - s.you);
  });

  it('every point of health you lost has a reason with words', () => {
    for (const boss of ['counter', 'conductor', 'actor', 'twins']) {
      for (let seed = 1; seed <= 8; seed++) {
        const { s } = fight(boss, seed, (st, k) => (k % 5 === 4 ? null : k % 3 === 2 ? away(st) : (st.guess ?? away(st))));
        const r = fightReport(s);
        expect(lostOf(r)).toBe(100 - s.you);
        for (const c of r.cost) expect(costWords(c.why)).not.toBe(c.why);
      }
    }
  });
});

describe('what the report counts', () => {
  it('how often it guessed you: only moves it had a guess for', () => {
    const r = fightReport({ log: [grab, grab, lie, slow, turn({ claws: [] })] });
    expect(r.guesses).toEqual({ right: 2, of: 3 });
  });

  it('a fake claw is right when you run from it', () => {
    const fake = { fake: true, claws: ['down'], sure: 0.7 };
    const ran = turn({ ...fake, way: 'up', how: 'lie', result: 'hurt', why: 'tricked', cost: 12 });
    const stood = turn({ ...fake, way: 'down', how: 'lie', result: 'lie', hit: 12 });
    expect(fightReport({ log: [ran] }).guesses).toEqual({ right: 1, of: 1 });
    expect(fightReport({ log: [stood] }).guesses).toEqual({ right: 0, of: 1 });
    expect(fightReport({ log: [ran, stood] }).top).toEqual([]); // it didn't expect you there
  });

  it('lies: how many worked, of how many tries', () => {
    expect(fightReport({ log: [grab, lie, early, lie], best: 14 })).toMatchObject({ lies: { worked: 2, of: 3 }, best: 14, sure: 2 });
  });

  it('where it expected you most, both claws of the Twins', () => {
    const r = fightReport({ log: [turn({ claws: ['left', 'down'] }), turn({ claws: ['down', 'up'] }), grab] });
    expect(r.places).toEqual({ left: 2, up: 1, right: 0, down: 2 });
    expect(r.top).toEqual(['left', 'down']);
    expect(PLACES).toEqual(['left', 'up', 'right', 'down']);
  });

  it('what cost you most, the biggest first; the last blow only counts there', () => {
    const r = fightReport({ log: [grab, early, early, slow, turn({ way: null, claws: [], result: null, last: true, cost: 15, why: 'last' })] });
    expect(r.cost).toEqual([{ why: 'unsure', amount: 18 }, { why: 'last', amount: 15 }, { why: 'slow', amount: 8 }, { why: 'grab', amount: 3 }]);
    expect(r.turns).toHaveLength(4);
  });

  it('kinds of turns: a lie, a mistake, or calm', () => {
    expect([grab, lie, early, slow].map(kindOfTurn)).toEqual(['calm', 'lie', 'miss', 'miss']);
    expect(kindOfTurn(turn({ result: 'hurt', why: 'split', cost: 6 }))).toBe('calm');
    expect(kindOfTurn(turn({ result: 'hurt', why: 'unsure', claws: [], cost: 4 }))).toBe('calm'); // a note of your pattern
  });

  it('an empty fight breaks nothing', () => {
    const r = fightReport({});
    expect(r).toMatchObject({ turns: [], guesses: { right: 0, of: 0 }, top: [], cost: [] });
    expect(shortLine(r)).toBe('Your fight, move by move');
    expect(highlight([])).toBe(0);
  });

  it('reading a fight changes nothing in it', () => {
    const { s } = fight('twins', 5, (st) => st.guess ?? away(st));
    const before = JSON.stringify(s.log);
    fightReport(s);
    expect(JSON.stringify(s.log)).toBe(before);
  });
});

describe('the words', () => {
  it('the fight in one line', () => {
    expect(sumUp(fightReport({ log: [grab] }))).toBe('It was never sure of you, so no lie could work.');
    expect(sumUp(fightReport({ log: [lie, lie, lie] }))).toBe('It was sure of you 3 times. You fooled it 3 times.');
    expect(sumUp(fightReport({ log: [turn({ sure: 0.7 })] }))).toBe('It was sure of you once. You never fooled it.');
    expect(sumUp(fightReport({ log: [lie] }), { they: true })).toBe('They were sure of you once. You fooled them once.');
  });

  it('one move in one line', () => {
    expect(tellTurn(lie, 7, NAMES)).toBe('7. It was 60% sure of LEFT. You went UP: your lie hit for 14.');
    expect(tellTurn(grab, 1, NAMES)).toBe('1. It was 30% sure of LEFT. You went there. −3');
    expect(tellTurn(early, 2, NAMES)).toBe('2. It was 30% sure of LEFT. You went UP: too soon. −9');
    expect(tellTurn(slow, 3, NAMES)).toBe('3. It was 30% sure of LEFT. You waited too long. −8');
    expect(tellTurn(lie, 4, { ...NAMES, up: 'JUMP' })).toContain('You jumped: your lie hit for 14.');
    expect(tellTurn(turn({ way: 'up', claws: ['left', 'down'], result: 'lie', hit: 26 }), 5, NAMES, { they: true })).toBe('5. They waited at LEFT and DOWN. You went UP: your lie hit for 26.');
    expect(tellTurn(turn({ way: 'up', claws: ['left'], result: 'hurt', why: 'missed', cost: 13 }), 6, NAMES, { hunt: true })).toBe('6. You struck UP: it wasn’t there. −13');
  });

  it('never says undefined, NaN or null, whatever happens', () => {
    for (const boss of ['counter', 'conductor', 'actor', 'twins']) {
      for (let seed = 1; seed <= 6; seed++) {
        const { s } = fight(boss, seed, (st, k) => (k % 6 === 5 ? null : k % 2 ? away(st) : (st.guess ?? away(st))));
        const r = fightReport(s);
        const all = [sumUp(r), shortLine(r), ...r.turns.map((t, i) => tellTurn(t, i + 1, NAMES))].join(' ');
        expect(all).not.toMatch(/undefined|NaN|null/);
      }
    }
  });

  it('starts on your hardest lie, or on your worst mistake', () => {
    expect(highlight([grab, lie, early])).toBe(1);
    expect(highlight([grab, slow, early])).toBe(2);
  });
});
