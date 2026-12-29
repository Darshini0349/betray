import { describe, expect, it } from 'vitest';
import { createUnderstudyBrain, PARTS } from '../src/brains/understudy.js';
import { DIRECTIONS } from '../src/engine/directions.js';
import { createFight } from '../src/engine/fight.js';
import { createRng } from '../src/engine/rng.js';
import { levels } from '../src/levels/index.js';
import level1 from '../src/levels/level-01.js';
import level9 from '../src/levels/level-09.js';
import { bots, playFight, winRate } from './bots.js';

// never shuffles, never doubts, never fakes; ties go to the first
const calm = { next: () => 0.99, pick: (l) => l[0] };
const make = (rng = calm) => createUnderstudyBrain(level9.brainParams, rng);
const pct = (c) => Math.round(c * 100);
const free = (t) => DIRECTIONS.find((d) => d !== t.guess && d !== t.closed && !t.seen?.includes(d));
// Repeats a habit until it's sure, then tells it a lie, until it wears `part`.
const reach = (brain, part, { habit = 'left', lie = 'up' } = {}) => {
  for (let i = 0; i < 60; i++) {
    const t = brain.predict();
    if (t.part === part) return t;
    const sure = t.confidence >= 0.55 && t.guess !== t.closed;
    brain.learn(!sure ? (habit === t.closed ? t.guess : habit) : t.guess === lie || t.closed === lie ? free(t) : lie);
  }
  throw new Error(`never wore ${part}`);
};

describe('The Understudy brain: its masks', () => {
  it('starts as the Counter, turn for turn: 25, 63, 73, 78, 81%', () => {
    const brain = make();
    const seen = [];
    for (let i = 0; i < 5; i++) {
      const t = brain.predict();
      expect(t).toMatchObject({ part: 'counter', next: 'doubter' });
      seen.push(pct(t.confidence));
      brain.learn('left');
    }
    expect(seen).toEqual([25, 63, 73, 78, 81]);
  });

  it('every round: the Counter first, three shuffled masks, then the Conductor and the Critic', () => {
    const orders = new Set();
    for (let seed = 1; seed <= 60; seed++) {
      const brain = make(createRng(seed));
      const parts = [];
      let promised = null;
      for (let i = 0; i < 400 && parts.length < 13; i++) {
        const t = brain.predict();
        if (t.part !== parts.at(-1)) {
          if (promised) expect(t.part).toBe(promised); // the mask in the wings is always the next one
          parts.push(t.part);
        }
        promised = t.next;
        const sure = t.confidence >= 0.55 && !t.fake;
        // (always the same lie if it can, so there's a new one left for the Critic)
        const same = t.part !== 'critic' && t.guess !== 'up' && t.closed !== 'up' ? 'up' : null;
        const usedUp = t.seen?.length === 3; // then it needs a new habit
        brain.learn(usedUp ? (t.guess === 'down' ? 'right' : 'down') : sure ? (same ?? free(t)) : t.guess, 'early');
      }
      for (const start of [0, 6]) {
        const round = parts.slice(start, start + 6);
        expect([...round].sort()).toEqual([...PARTS].sort());
        expect([round[0], round[4], round[5]]).toEqual(['counter', 'conductor', 'critic']);
        orders.add(round.slice(1, 4).join());
      }
      expect(parts[12]).toBe('counter');
    }
    expect(orders.size).toBe(6);
  });

  it('a mask falls when a lie lands (BETRAYED), and only then', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const fight = createFight(level9, { seed });
      const rng = createRng(seed + 7);
      let turn = fight.startTurn();
      while (true) {
        const open = DIRECTIONS.filter((d) => d !== turn.closed);
        const r = fight.resolve(rng.next() < 0.6 ? turn.guess : rng.pick(open), rng.pick(['early', 'late']));
        if (r.over) break;
        const now = fight.startTurn();
        expect(now.part).toBe(r.outcome === 'betrayal' ? turn.next : turn.part);
        turn = now;
      }
    }
  });
});

describe('The Understudy brain: one memory', () => {
  it('the Doubter knows where you lied to the Counter', () => {
    const brain = make({ next: () => 0, pick: (l) => l[0] }); // (doubts whenever it can)
    for (let i = 0; i < 4; i++) brain.learn('left');
    brain.learn('down'); // the lie
    expect(brain.lies()).toMatchObject({ down: 1 });
    expect(brain.predict()).toMatchObject({ part: 'doubter', doubting: true, guess: 'down', habit: 'left' });
  });

  it('the Actor knows how sure the others were when you ran', () => {
    const t = reach(make(), 'actor');
    expect(t.pin).toBeGreaterThan(0.6);
    expect(t.fake).toBe(false);
  });

  it('the same lie again and again is a song: the Conductor is sure at once', () => {
    const brain = make();
    for (let round = 0; round < 3; round++) for (const m of ['left', 'left', 'left', 'up']) brain.predict().closed !== m && brain.learn(m);
    const t = reach(brain, 'conductor');
    expect(t.confidence).toBeGreaterThan(0.55);
    expect(t.closed).not.toBeNull();
  });

  it('the Critic has already seen the lies you told the others', () => {
    const t = reach(make(), 'critic');
    expect(t.guess).toBe('left');
    expect(t.seen).toContain('up');
    expect(t.seen.length).toBeLessThan(3);
  });

  it('only the Prompter cares when you move: on every other mask a move counts as early', () => {
    const brain = make();
    expect(reach(brain, 'prompter').when).toBe('early');
    expect(brain.memory().late).toBe(0);
    brain.learn('left', 'late');
    expect(brain.memory().late).toBe(1);
  });

  it('memory shows what the mask it wears would show', () => {
    const brain = make();
    const keys = () => Object.keys(brain.memory());
    expect(keys()).toEqual(DIRECTIONS);
    reach(brain, 'prompter');
    expect(keys()).toEqual([...DIRECTIONS, 'early', 'late']);
    const { closed } = reach(brain, 'conductor');
    expect(keys()).toEqual(DIRECTIONS);
    expect(brain.memory()[closed]).toBe(0); // what comes after your last move is never the same spot
  });

  it('the old mask keeps its tallies until the next guess', () => {
    const brain = make();
    let t = brain.predict();
    while (t.next !== 'prompter' || t.confidence < 0.55) {
      brain.learn(t.confidence >= 0.55 ? free(t) : t.guess);
      t = brain.predict();
    }
    brain.learn(free(t)); // this mask falls now, and the Prompter is next
    expect(brain.memory()).not.toHaveProperty('early');
    expect(brain.predict().part).toBe('prompter');
    expect(brain.memory()).toHaveProperty('early');
  });

  it('reset forgets everything; bad moves throw', () => {
    const brain = make();
    reach(brain, 'conductor');
    expect(() => brain.learn(brain.predict().closed)).toThrow();
    expect(() => brain.learn('sideways')).toThrow();
    brain.reset();
    expect(brain.predict()).toMatchObject({ part: 'counter', confidence: 0.25 });
    expect(brain.lies()).toEqual({ left: 0, right: 0, up: 0, down: 0 });
  });
});

describe('the rules of Act IX', () => {
  it("uses Act I's damage and clock, plus 11 for a trick or an old lie, with 220 boss HP", () => {
    expect(level9.rules).toEqual({ ...level1.rules, tricked: 11, seen: 11 });
    expect(level9.timing).toEqual(level1.timing);
    expect(createFight(level9, { seed: 1 }).state).toMatchObject({ bossHp: 220, playerHp: 100 });
  });

  it('knows a name, a face and a reminder for every mask it can wear', () => {
    expect(Object.keys(level9.masks).sort()).toEqual([...PARTS].sort());
    for (const { from, remind } of Object.values(level9.masks)) {
      expect(from.name).toMatch(/^The /);
      expect(from.look).toBeTruthy();
      expect(remind.length).toBeLessThan(28);
    }
  });

  it('no other act wears masks, and every turn here says which one is on', () => {
    for (const level of levels.filter((l) => !l.comingSoon)) {
      const fight = createFight(level, { seed: 5 });
      const rng = createRng(6);
      for (let i = 0; i < 20 && !fight.state.over; i++) {
        const turn = fight.startTurn();
        if (level.id === 9) expect(PARTS).toContain(turn.part);
        else expect([turn.part, turn.next]).toEqual([null, null]);
        fight.resolve(rng.pick(DIRECTIONS.filter((d) => d !== turn.closed)), 'early');
        expect(fight.state.history.at(-1).part).toBe(turn.part);
      }
    }
  });
});

describe('fights against The Understudy', () => {
  const open = (bot) => (t) => {
    const m = [bot(t)].flat()[0];
    return [m === t.closed ? t.guess : m, 'early'];
  };
  it('random moves, and following then breaking, never win', () => {
    for (const bot of [bots.randomOpen, open(bots.followThenBreak), open(bots.runAt70), open(bots.runAtOnce)]) {
      expect(winRate(level9, open(bot), 1000)).toBeLessThan(0.01);
    }
  });
  it.each(['allLikeAct1', 'forgets_critic'])('a careless plan (%s) almost never wins', (bot) => {
    expect(winRate(level9, bots[bot], 1500)).toBeLessThan(0.01);
  });
  it('planning ahead wins over 85%, with little health left', () => {
    expect(winRate(level9, bots.plansAhead, 1500)).toBeGreaterThan(0.85);
    const left = Array.from({ length: 200 }, (_, i) => playFight(level9, bots.plansAhead, i + 1)).filter((s) => s.winner === 'player').map((s) => s.playerHp);
    expect(left.reduce((a, b) => a + b, 0) / left.length).toBeLessThan(25);
  });
  it('knowing the masks but not planning wins less than half the time', () => {
    const rate = winRate(level9, bots.noPlan, 1500);
    expect(rate).toBeGreaterThan(0.2);
    expect(rate).toBeLessThan(0.5);
  });
  it.each(['doubter', 'prompter', 'conductor'])('forgetting the rule of one mask (%s) costs a lot', (p) => {
    expect(winRate(level9, bots[`forgets_${p}`], 1000)).toBeLessThan(0.4);
  });
  it('people with slips win some, and more care wins more', () => {
    const [careful, good, rough] = ['plansCarefully', 'plansWell', 'plansBadly'].map((b) => winRate(level9, bots[b], 1000));
    expect(careful).toBeGreaterThan(good);
    expect(good).toBeGreaterThan(rough);
    expect(careful).toBeGreaterThan(0.2);
    expect(careful).toBeLessThan(0.6);
  });
  it('a winning run learnt by heart usually loses', () => {
    const runs = [];
    for (let seed = 1; runs.length < 60; seed++) {
      const s = playFight(level9, bots.plansAhead, seed);
      if (s.winner === 'player') runs.push(s.history.map((h) => [h.move, h.at ?? 'early']));
    }
    const rates = runs.map((run) => {
      const bot = { make: () => { let i = 0; return (t) => { const [m, at] = run[i++ % run.length]; return [m === t.closed ? null : m, at]; }; } };
      return winRate(level9, bot, 40);
    }).sort((a, b) => a - b);
    expect(rates[30]).toBeLessThan(0.15);
  });
});
