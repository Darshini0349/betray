// Act X: does a winning run work again if you learn it by heart? (In its own file: it's slow.)
import { describe, expect, it } from 'vitest';
import level from '../src/levels/level-10.js';
import { bots, playFight } from './bots.js';

describe('You: by heart', () => {
  it("a winning run learnt by heart doesn't work", () => {
    const runs = [];
    for (let s = 1; runs.length < 40; s++) {
      const f = playFight(level, bots.knowsItself, s);
      if (f.winner === 'player') runs.push(f.history.map((h) => h.move));
    }
    const rate = (moves) => {
      const bot = { make: () => ((i) => () => moves[i++ % moves.length])(0) };
      let w = 0;
      for (let s = 1; s <= 60; s++) w += playFight(level, bot, 9000 + s).winner === 'player';
      return w / 60;
    };
    const all = runs.map(rate).sort((a, b) => a - b);
    expect(all[20]).toBeLessThan(0.05);
    expect(all.at(-1)).toBeLessThan(0.15);
  });
});
