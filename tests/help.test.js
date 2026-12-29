import { describe, it, expect } from 'vitest';
import { HELP, weakerHealth, lostInRow, needsHelp, onlyWonWithHelp } from '../src/engine/help.js';
import { createFight } from '../src/engine/fight.js';
import { DIRECTIONS } from '../src/engine/directions.js';
import { createRng } from '../src/engine/rng.js';
import { createSave } from '../src/ui/save.js';
import { posterText } from '../src/ui/resultScreen.js';
import { getLevel } from '../src/levels/index.js';

const memory = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
};
const stats = { lies: 5, believed: 3, reads: 6, timeouts: 0, bestLie: { confidence: 0.87, guess: 'left', move: 'up', turn: 9 } };
const acts = Array.from({ length: 10 }, (_, i) => getLevel(i + 1));
const act6 = acts[5];

describe('the weaker boss', () => {
  it('starts with 65% health, and nothing else changes', () => {
    for (const level of acts) {
      const full = createFight(level, { seed: 7 });
      const weak = createFight(level, { seed: 7, helped: true });
      expect(full.state.bossHp).toBe(level.hp.boss);
      expect(weak.state.bossHp).toBe(Math.round(level.hp.boss * 0.65));
      expect(weak.state.playerHp).toBe(full.state.playerHp);
      expect(weak.startTurn()).toEqual(full.startTurn()); // same guess, same clock
      const at = full.startTurn().when;
      const move = full.startTurn().guess;
      const [a, b] = [full.resolve(move, at), weak.resolve(move, at)];
      expect([b.outcome, b.playerDamage, b.bossDamage]).toEqual([a.outcome, a.playerDamage, a.bossDamage]);
    }
  });

  // Careless plans, made legal: a closed spot becomes an open one, and Act VII gets a random time.
  const careless = {
    random: ({ rng }) => rng.pick(DIRECTIONS),
    alwaysLeft: () => 'left',
    alternating: ({ turn }) => (turn % 2 ? 'left' : 'right'),
    alwaysObeys: ({ guess }) => guess,
    neverObeys: ({ guess, rng }) => rng.pick(DIRECTIONS.filter((d) => d !== guess)),
  };
  function wins(level, plan, fights = 400) {
    let n = 0;
    for (let seed = 1; seed <= fights; seed++) {
      const fight = createFight(level, { seed, helped: true });
      const rng = createRng(seed ^ 0x9e3779b9);
      while (!fight.state.over) {
        const turn = fight.startTurn();
        let move = plan({ ...turn, rng });
        if (move === turn.closed) move = rng.pick(DIRECTIONS.filter((d) => d !== turn.closed));
        fight.resolve(move, turn.when ? rng.pick(['early', 'late']) : null);
      }
      if (fight.state.winner === 'player') n++;
    }
    return n / fights;
  }
  it.each(acts.map((l) => [l.name, l]))('%s: careless play still loses nearly always', (_, level) => {
    for (const [name, plan] of Object.entries(careless)) expect(wins(level, plan), name).toBeLessThan(0.15);
  });
});

describe('counting losses', () => {
  const lose = (s, id = 6, helped = false) => s.recordFight(id, { won: false, stats, helped });
  const win = (s, id = 6, helped = false) => s.recordFight(id, { won: true, stats, helped });

  it('needs three in a row, in the same act', () => {
    const s = createSave(memory());
    expect(needsHelp(lose(s))).toBe(false);
    expect(needsHelp(lose(s))).toBe(false);
    expect(needsHelp(lose(s, 7))).toBe(false); // another act counts for itself
    expect(needsHelp(lose(s))).toBe(true);
    expect(needsHelp(s.levelRecord(1))).toBe(false); // never played
  });

  it('a win starts the count again', () => {
    const s = createSave(memory());
    lose(s);
    lose(s);
    expect(lostInRow(win(s))).toBe(0);
    expect(needsHelp(lose(s))).toBe(false);
  });

  it('losing to the weaker boss keeps the count', () => {
    const s = createSave(memory());
    for (let i = 0; i < 3; i++) lose(s);
    expect(lostInRow(lose(s, 6, true))).toBe(4);
  });

  it('reads saves from before this was counted', () => {
    expect(lostInRow({ plays: 4, wins: 0 })).toBe(4);
    expect(lostInRow({ plays: 9, wins: 2 })).toBe(0);
    expect(lostInRow(undefined)).toBe(0);
  });

  it('a win with help opens the next act, and stays marked until you win without it', () => {
    const store = memory();
    const s = createSave(store);
    expect(s.isUnlocked(7)).toBe(false);
    expect(onlyWonWithHelp(win(s, 6, true))).toBe(true);
    expect(s.isUnlocked(7)).toBe(true);
    expect(onlyWonWithHelp(createSave(store).levelRecord(6))).toBe(true); // it's remembered
    expect(onlyWonWithHelp(win(s))).toBe(false);
    expect(onlyWonWithHelp(s.levelRecord(8))).toBe(false); // not won at all
  });
});

describe('the offer on the poster', () => {
  const text = (over) => posterText({ level: act6, won: false, stats, record: { plays: 3, wins: 0, lostInRow: 3 }, ...over });

  it('comes after three losses in a row, and RETRY is still the main button', () => {
    expect(text({ record: { plays: 2, wins: 0, lostInRow: 2 } }).offer).toBeNull();
    const t = text();
    expect(t.retry).toBe('RETRY');
    expect(t.offer).toEqual({ line: '3 losses in a row. Start the boss at 65% health?', button: 'WEAKER BOSS', helped: true });
    expect(t.offer.line).toContain(`${HELP.after} losses`);
  });

  it('after losing to the weaker boss, it offers the full one back', () => {
    expect(text({ helped: true }).offer).toEqual({ line: 'The boss started at 65% health.', button: 'FULL BOSS', helped: false });
  });

  it('a win with help says so, and the next fight is the full boss', () => {
    const t = text({ won: true, helped: true });
    expect(t.verdict).toBe('You win, with help.');
    expect(t.retry).toBe('FULL BOSS');
    expect(t.offer).toBeNull();
    expect(text({ won: true }).verdict).toBe('You win.');
  });

  it('rounds the health the same way everywhere', () => {
    expect(weakerHealth(act6)).toBe(Math.round(act6.hp.boss * HELP.health));
  });
});
