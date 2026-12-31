// The three acts (src/show): their rules, the story progress and the words.

import { describe, expect, it } from 'vitest';
import { CLAW, createClaw, SPOTS } from '../src/show/claw.js';
import { CHASE, createChase, WAYS } from '../src/show/chase.js';
import { createMirror, MIRROR, MIRRORS } from '../src/show/mirror.js';
import { createReader, LINE, POT_MAX } from '../src/show/shared.js';
import { createRng } from '../src/engine/rng.js';
import { afterAct, freshRun, habitsBefore, isOpen, mayGoSlower, readRun } from '../src/show/run.js';
import { acts, getAct, noteFor } from '../src/show/acts.js';
import { inviteText, winText } from '../src/show/invite.js';

const DT = 1 / 120;
const other = (list, no) => list.find((d) => d !== no);
const wait = (g, test, max = 20) => {
  for (let t = 0; t < max && !test(g.state); t += DT) g.update(DT);
  expect(test(g.state)).toBe(true);
};
const types = (g) => g.events().map((e) => e.type);

describe('how sure it is of you (Acts I and II)', () => {
  const make = (seed = 1, options = {}) => createReader(SPOTS, options, createRng(seed));
  const after = (reader, ...moves) => (moves.forEach((m) => reader.learn(m)), reader);
  const percent = (reader) => Math.round(100 * reader.guess().sure);
  const wander = (seed, n) => {
    const rng = createRng(seed);
    return Array.from({ length: n }, () => rng.pick(SPOTS));
  };

  it('the same way again and again: 25, 46, 58, 66, 71%, and never more than 87%', () => {
    const reader = make();
    const seen = [0, 1, 2, 3, 4].map(() => {
      const p = percent(reader);
      reader.learn('left');
      return p;
    });
    expect(seen).toEqual([25, 46, 58, 66, 71]);
    expect(reader.guess().guess).toBe('left');
    after(reader, ...Array(100).fill('left'));
    expect(reader.guess().sure).toBeCloseTo(5.25 / 6, 6); // it knows you well: as sure as it ever was
  });

  it('one move never makes it sure, in either act', () => {
    for (const way of SPOTS) expect(after(make(), way).guess().sure).toBeLessThan(LINE);
    for (let seed = 1; seed <= 20; seed++) {
      const g = createClaw({ seed });
      g.press(g.state.guess);
      wait(g, (s) => s.phase === 'choose');
      expect(g.state.sure).toBeLessThan(LINE);
      const h = createChase({ seed, habits: { left: 5, right: 9, up: 4 } });
      wait(h, (s) => s.phase === 'come');
      h.press(h.state.guess);
      wait(h, (s) => s.phase === 'run');
      wait(h, (s) => s.phase === 'come');
      expect(h.state.sure).toBeLessThan(LINE);
    }
  });

  it('keeps a chance for every way: together 1, and the best one is how sure it is', () => {
    expect(make().chances()).toEqual({ left: 0.25, right: 0.25, up: 0.25, down: 0.25 });
    for (let seed = 1; seed <= 20; seed++) {
      const reader = make(seed);
      for (const m of wander(seed + 50, 60)) {
        reader.learn(m);
        const chance = reader.chances();
        const { guess, sure } = reader.guess();
        expect(SPOTS.reduce((sum, d) => sum + chance[d], 0)).toBeCloseTo(1, 10);
        expect(chance[guess]).toBeCloseTo(sure, 8);
        expect(sure).toBe(Math.max(...Object.values(chance)));
      }
    }
  });

  it('after every move that way gets likelier, and the others less', () => {
    const reader = make();
    for (const m of wander(9, 80)) {
      const before = reader.chances();
      reader.learn(m);
      const now = reader.chances();
      for (const d of SPOTS) (d === m ? expect(now[d]).toBeGreaterThan(before[d]) : expect(now[d]).toBeLessThan(before[d]));
    }
  });

  it('learning move by move gives the same as working it out from all of them at once', () => {
    const moves = wander(4, 25);
    const chance = after(make(), ...moves).chances();
    const seen = (d) => moves.reduce((sum, m, i) => sum + (m === d ? 0.8 ** (moves.length - 1 - i) : 0), 0);
    const belief = Object.fromEntries(SPOTS.map((d) => [d, seen(d) + 0.5 * 0.8 ** moves.length + 0.25]));
    const total = Object.values(belief).reduce((a, b) => a + b, 0);
    for (const d of SPOTS) expect(chance[d]).toBeCloseTo(belief[d] / total, 10);
  });

  it('is honest: what it says is about how often it is right, from the first turns on', () => {
    // 1,500 players who go LEFT more often than not, but not always
    const sums = { first: [0, 0, 0], all: [0, 0, 0] };
    for (let g = 0; g < 1500; g++) {
      const [reader, me] = [make(g), createRng(g + 7e5)];
      for (let t = 0; t < 25; t++) {
        const { guess, sure } = reader.guess();
        const move = me.next() < 0.5 ? 'left' : me.pick(SPOTS);
        for (const part of t === 0 ? [] : t < 4 ? ['first', 'all'] : ['all']) {
          sums[part][0] += sure;
          sums[part][1] += guess === move;
          sums[part][2] += 1;
        }
        reader.learn(move);
      }
    }
    for (const [says, right, n] of Object.values(sums)) expect(Math.abs(says - right) / n).toBeLessThan(0.04);
  });

  it('a new habit replaces the old one', () => {
    const reader = after(make(), ...Array(6).fill('left'), 'up');
    expect(reader.guess().guess).toBe('left'); // one other move doesn't change its mind
    after(reader, 'up', 'up', 'up');
    expect(reader.guess().guess).toBe('up');
  });

  it('what it knows from an earlier act counts; its doubt does not', () => {
    const known = make(1, { start: { up: 1 } });
    expect(known.guess()).toMatchObject({ guess: 'up' });
    expect(known.guess().sure).toBeGreaterThan(0.25);
    expect(make().weights()).toEqual({ left: 0, right: 0, up: 0, down: 0 });
    expect(percent(after(make(1, { doubt: 0 }), 'left'))).toBe(63); // without doubt: sure after one move
  });

  it('the same seed gives the same guesses, two bosses share nothing, and unknown moves are refused', () => {
    const guesses = (seed) => {
      const reader = make(seed);
      return wander(3, 40).map((m) => (reader.learn(m), reader.guess().guess));
    };
    expect(guesses(8)).toEqual(guesses(8));
    const [one, two] = [make(), make()];
    after(one, 'left', 'left');
    expect(two.chances().left).toBe(0.25);
    const before = one.chances();
    expect(() => one.learn('sideways')).toThrow('Unknown move');
    expect(one.chances()).toEqual(before);
  });
});

describe('Act I: the claw', () => {
  // Go where it waits: it strikes in the same moment, and the next turn comes after a short pause.
  const feed = (g) => {
    wait(g, (s) => s.phase === 'choose');
    g.press(g.state.guess);
  };

  it('answers every press at once: no waiting, no timing', () => {
    const g = createClaw({ seed: 1 });
    g.press(g.state.guess);
    expect(g.state).toMatchObject({ phase: 'rest', result: 'grab' });
    expect(types(g)).toEqual(['turn', 'grab']);
    const t = g.state.time;
    wait(g, (s) => s.phase === 'choose');
    expect(g.state.time - t).toBeLessThan(0.3);
  });

  it('going where it waits costs a little and makes the lie stronger', () => {
    const g = createClaw({ seed: 1 });
    feed(g);
    expect(g.state).toMatchObject({ pot: 2, you: 100 - CLAW.grab[0] });
    for (let i = 0; i < 8; i++) feed(g);
    expect(g.state.pot).toBe(POT_MAX);
    expect(g.state.you).toBeGreaterThanOrEqual(100 - 9 * CLAW.grab[1]);
    expect(CLAW.grab[1]).toBeLessThan(CLAW.unsure); // a mistake costs a lot more
  });

  it('a second press in the same moment does nothing', () => {
    const g = createClaw({ seed: 1 });
    g.press(g.state.guess);
    const before = { ...g.state };
    g.press('left');
    g.press('right');
    expect(g.state).toEqual(before);
  });

  it('only going along with it loses in the end', () => {
    const g = createClaw({ seed: 1 });
    for (let i = 0; i < 200 && !g.state.over; i++) feed(g);
    expect(g.state).toMatchObject({ over: true, won: false, you: 0, boss: 100 });
    expect(types(g).at(-1)).toBe('lost');
  });

  it('a lie works only when it is sure, and a bigger pot hurts more', () => {
    const early = createClaw({ seed: 1 });
    expect(early.state.sure).toBeLessThan(LINE);
    early.press(other(SPOTS, early.state.guess));
    expect(early.state).toMatchObject({ boss: 100, you: 100 - CLAW.unsure, pot: 1 });

    const damage = [2, 4].map((n) => {
      const g = createClaw({ seed: 1 });
      for (let i = 0; i < n; i++) feed(g);
      wait(g, (s) => s.phase === 'choose');
      expect(g.state.sure).toBeGreaterThanOrEqual(LINE);
      const { you } = g.state;
      g.press(other(SPOTS, g.state.guess));
      expect(g.state).toMatchObject({ result: 'lie', pot: 1, you });
      return 100 - g.state.boss;
    });
    expect(damage[1]).toBeGreaterThan(damage[0]);
  });

  it('choosing nothing hurts', () => {
    const g = createClaw({ seed: 1 });
    wait(g, (s) => s.phase === 'rest');
    expect(g.state.you).toBe(100 - CLAW.slow);
  });

  it('it gets angry twice, stands at 0 for one last blow, and that blow wins', () => {
    const g = createClaw({ seed: 3 });
    const seen = [];
    for (let i = 0; i < 400 && !g.state.last; i++) {
      feed(g);
      feed(g);
      wait(g, (s) => s.phase === 'choose');
      g.press(other(SPOTS, g.state.guess));
      seen.push(...types(g));
    }
    expect(seen.filter((t) => t === 'angry')).toHaveLength(2);
    expect(seen).toContain('last');
    expect(g.state).toMatchObject({ boss: 0, over: false });
    wait(g, (s) => s.phase === 'last');
    g.press(other(SPOTS, g.state.guess));
    expect(g.state).toMatchObject({ over: true, won: true });
  });

  it('missing the last blow lets it stand up again', () => {
    const g = createClaw({ seed: 3 });
    while (!g.state.last) {
      feed(g);
      feed(g); // (after a lie, one habit more isn't always enough to make it sure)
      wait(g, (s) => s.phase === 'choose');
      g.press(other(SPOTS, g.state.guess));
    }
    wait(g, (s) => s.phase === 'last');
    g.press(g.state.guess);
    expect(g.state).toMatchObject({ over: false, last: false, boss: CLAW.last.back });
  });

  it('the slower timer gives more time to choose', () => {
    const a = createClaw({ seed: 1 });
    const b = createClaw({ seed: 1, slow: 1.5 });
    expect(b.state.clock).toBeCloseTo(a.state.clock * 1.5);
  });
});

describe('Act II: the chase', () => {
  const comes = (g) => wait(g, (s) => s.phase === 'come');
  const late = (g) => wait(g, (s) => s.clock - s.t <= s.window * 0.5);

  it('going its way at the last moment is a close call, going early gets you caught', () => {
    const g = createChase({ seed: 2 });
    comes(g);
    late(g);
    g.press(g.state.guess);
    wait(g, (s) => s.phase === 'run');
    expect(g.state).toMatchObject({ you: 100, pot: 2, result: 'close' });

    const h = createChase({ seed: 2 });
    comes(h);
    h.press(h.state.guess);
    wait(h, (s) => s.phase === 'run');
    expect(h.state).toMatchObject({ you: 100 - CHASE.caught, pot: 1, result: 'hurt' });
  });

  it('doing nothing runs you into the chimney', () => {
    const g = createChase({ seed: 2 });
    comes(g);
    wait(g, (s) => s.phase === 'run');
    expect(g.state.you).toBe(100 - CHASE.crash);
  });

  it('another way is safe while it is unsure, and hurts it when it is sure', () => {
    const g = createChase({ seed: 2 });
    comes(g);
    expect(g.state.sure).toBeLessThan(LINE);
    g.press(other(WAYS, g.state.guess));
    wait(g, (s) => s.phase === 'run');
    expect(g.state.you).toBe(100);
    expect(g.state.boss).toBeGreaterThanOrEqual(100 - CHASE.shard);

    const h = createChase({ seed: 2 });
    comes(h);
    for (let i = 0; i < 2; i++) {
      expect(h.state.sure).toBeLessThan(LINE); // going its way once isn't enough
      late(h);
      h.press(h.state.guess);
      wait(h, (s) => s.phase === 'run');
      comes(h);
    }
    const before = h.state.boss;
    expect(h.state.sure).toBeGreaterThanOrEqual(LINE);
    h.press(other(WAYS, h.state.guess));
    wait(h, (s) => s.phase === 'run');
    expect(h.state.result).toBe('lie');
    expect(h.state.boss).toBeLessThan(before - CHASE.shard);
  });

  it('it starts with your favourite way from Act I', () => {
    for (let seed = 1; seed < 20; seed++) {
      const g = createChase({ seed, habits: { left: 2, right: 11, up: 3, down: 9 } });
      comes(g);
      expect(g.state.guess).toBe('right');
      expect(g.state.sure).toBeLessThan(LINE); // an idea, not a certainty
    }
  });

  it('the leap needs the last moment', () => {
    const g = createChase({ seed: 2 });
    while (!g.state.last) {
      comes(g);
      if (g.state.pot >= 3 && g.state.sure >= LINE) g.press(other(WAYS, g.state.guess));
      else {
        late(g);
        g.press(g.state.guess);
      }
      wait(g, (s) => s.phase === 'run');
    }
    wait(g, (s) => s.phase === 'leap');
    g.press('left'); // only a jump counts
    expect(g.state.phase).toBe('leap');
    late(g);
    g.press('up');
    expect(g.state).toMatchObject({ over: true, won: true });
  });
});

describe('Act III: the mirror', () => {
  const ready = (g, pot = 1) => {
    wait(g, (s) => s.phase === 'wait');
    g.hold(other(MIRRORS, g.state.at));
    for (let t = 0; t < 3 && (g.state.pot < pot || g.state.leaping > 0 || g.state.lean || g.state.held < MIRROR.least); t += DT) g.update(DT);
  };

  it('hold an empty mirror, slide to it, let go: that hurts it, more if you held longer', () => {
    const damage = [1, 4].map((pot) => {
      const g = createMirror({ seed: 5 });
      ready(g, pot);
      g.hold(g.state.at);
      g.letGo();
      expect(g.state).toMatchObject({ result: 'lie', you: 100 });
      return 100 - g.state.boss;
    });
    expect(damage[1]).toBeGreaterThan(damage[0]);
  });

  it('it runs when it notices the claw', () => {
    const g = createMirror({ seed: 5 });
    ready(g, 1);
    const was = g.state.at;
    g.hold(was);
    wait(g, (s) => s.at !== was, 2);
    g.letGo();
    expect(g.state).toMatchObject({ result: 'hurt', you: 100 - MIRROR.missed });
  });

  it('it never leaps into the mirror it knows you point at', () => {
    for (let seed = 1; seed < 40; seed++) {
      const g = createMirror({ seed });
      g.hold(other(MIRRORS, g.state.at));
      while (g.state.phase === 'hold') {
        g.update(DT);
        if (g.state.known) expect(g.state.at).not.toBe(g.state.known);
      }
    }
  });

  it('holding too long breaks the glass, and it warns you first', () => {
    const g = createMirror({ seed: 5 });
    g.hold(other(MIRRORS, g.state.at));
    wait(g, (s) => s.phase === 'rest');
    const seen = types(g);
    expect(seen.indexOf('warn')).toBeGreaterThan(-1);
    expect(seen.indexOf('warn')).toBeLessThan(seen.indexOf('hurt'));
    expect(g.state.you).toBe(100 - MIRROR.bursts);
  });

  it('a tap is too weak, and costs nothing', () => {
    const g = createMirror({ seed: 5 });
    g.hold('left');
    g.letGo();
    expect(g.state).toMatchObject({ phase: 'wait', you: 100, boss: 100 });
  });

  it('when it is angry there are false ones, and never where the real one stands', () => {
    const g = createMirror({ seed: 9 });
    let most = 0;
    while (!g.state.last && !g.state.over) {
      ready(g, 4);
      most = Math.max(most, g.state.fakes.length);
      expect(g.state.fakes).not.toContain(g.state.at);
      g.hold(g.state.at);
      g.letGo();
      wait(g, (s) => s.phase !== 'rest');
    }
    expect(most).toBe(2);
    expect(g.state.last).toBe(true);
  });

  it('the last question: it runs where you ran the most', () => {
    const g = createMirror({ seed: 9, habits: { left: 4, right: 3, up: 12, down: 30 } });
    expect(g.state.favourite).toBe('up');
    while (!g.state.last) {
      ready(g, 4);
      g.hold(g.state.at);
      g.letGo();
      wait(g, (s) => s.phase !== 'rest');
    }
    g.hold('left');
    expect(g.state.over).toBe(false);
    expect(g.state.boss).toBe(MIRROR.last.back);
  });
});

describe('the story', () => {
  const won = (moves = {}) => ({ won: true, best: 20, close: 9, lies: 5, moves });
  const lost = { won: false, best: 12, close: 3, lies: 2, moves: { left: 9 } };

  it('opens one act after the other', () => {
    let run = freshRun();
    expect([1, 2, 3].map((a) => isOpen(run, a))).toEqual([true, false, false]);
    run = afterAct(run, 1, lost);
    expect(run.act).toBe(1);
    run = afterAct(run, 1, won());
    expect([1, 2, 3].map((a) => isOpen(run, a))).toEqual([true, true, false]);
    run = afterAct(afterAct(run, 2, won()), 3, won());
    expect(run.act).toBe(4);
    expect(afterAct(run, 1, won()).act).toBe(4); // playing an old act again takes nothing away
  });

  it('remembers how you moved in the acts you won, for the acts after them', () => {
    let run = afterAct(freshRun(), 1, won({ left: 1, right: 5, up: 2, down: 3 }));
    expect(habitsBefore(run, 1)).toEqual({ left: 0, right: 0, up: 0, down: 0 });
    expect(habitsBefore(run, 2)).toEqual({ left: 1, right: 5, up: 2, down: 3 });
    run = afterAct(run, 2, won({ left: 4, right: 1, up: 1 }));
    expect(habitsBefore(run, 3)).toEqual({ left: 5, right: 6, up: 3, down: 3 });
  });

  it('offers a slower game after two losses in a row, and counts tries', () => {
    let run = afterAct(freshRun(), 1, lost);
    expect(mayGoSlower(run, 1)).toBe(false);
    run = afterAct(run, 1, lost);
    expect(mayGoSlower(run, 1)).toBe(true);
    expect(mayGoSlower(run, 2)).toBe(false);
    expect(run.tries[1]).toBe(2);
    expect(mayGoSlower(afterAct(run, 1, won()), 1)).toBe(false);
  });

  it('reads old saves that have no story yet', () => {
    expect(readRun({ levels: { 7: {} } })).toEqual(freshRun());
    expect(readRun(undefined)).toEqual(freshRun());
  });
});

describe('the words', () => {
  it('every act has a name, a note of three steps, and a tip for everything that can hurt you', () => {
    expect(acts.map((a) => a.id)).toEqual([1, 2, 3]);
    expect(new Set(acts.map((a) => a.name)).size).toBe(3);
    for (const act of acts) {
      for (const touch of [true, false]) {
        const lines = noteFor(act, touch);
        expect(lines).toHaveLength(3);
        for (const line of lines) expect(line).not.toMatch(/[{}]|undefined/);
      }
      expect(act.angry).toHaveLength(2);
      expect(act.last).toHaveLength(2);
      for (const o of act.options) expect(act.ways[o]).toBeTruthy();
    }
    expect(Object.keys(getAct(1).lost).sort()).toEqual(['grab', 'last', 'slow', 'unsure']);
    expect(Object.keys(getAct(2).lost).sort()).toEqual(['closed', 'crash', 'early', 'late']); // (closed: fights II and III)
    expect(Object.keys(getAct(3).lost).sort()).toEqual(['burst', 'dark', 'fake', 'missed', 'slow', 'wrong']); // (dark: fights II and III)
  });

  it('the live help leads a new player to the first lie in every act', () => {
    // It holds time only where the player can really do what it says.
    const plays = {
      1: (g, s) => g.press(s.sure >= LINE && s.pot >= 2 ? other(SPOTS, s.guess) : s.guess),
      2: (g, s) => g.press(s.sure >= LINE && s.pot >= 2 ? other(WAYS, s.guess) : s.guess),
      3: (g, s) => {
        if (s.phase === 'wait') g.hold(other(MIRRORS, s.at));
        else if (s.aim === s.at) g.letGo();
        else g.hold(s.at);
      },
    };
    for (const act of acts) {
      for (let seed = 1; seed < 15; seed++) {
        const make = { 1: createClaw, 2: createChase, 3: createMirror }[act.id];
        const g = make({ seed });
        for (let i = 0; i < 6000 && g.state.lies === 0; i++) {
          const help = act.teach(g.state, false);
          if (help) expect(help.text).not.toMatch(/undefined/);
          if (help?.hold) plays[act.id](g, g.state);
          else g.update(DT);
        }
        expect(g.state.lies).toBe(1);
        expect(act.teach(g.state, false)).toBe(null);
      }
    }
  });

  it('invites without anything personal in it', () => {
    expect(inviteText).toMatch(/Can you beat it\?$/);
    expect(winText({ best: 28 })).toBe('I beat all three acts of BETRAY. My hardest lie hit it for 28. Can you?');
    expect(winText({ best: 0 })).toBe('I beat all three acts of BETRAY. Can you?');
  });
});
