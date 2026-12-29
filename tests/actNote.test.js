import { describe, it, expect } from 'vitest';
import { levels, getLevel } from '../src/levels/index.js';
import { noteLines } from '../src/ui/actNote.js';
import { meterWords } from '../src/render/hud.js';
import { fightLayout, introLayout } from '../src/render/layout.js';

const acts = levels.map((l) => getLevel(l.id)).filter(Boolean);

describe('the note before every act', () => {
  it.each(acts.map((l) => [l.name, l]))('%s has three short steps', (_, level) => {
    expect(level.note).toHaveLength(3);
    for (const line of level.note) {
      expect(line.length, line).toBeLessThanOrEqual(70);
      expect(line, line).toMatch(/[.!]$/);
      for (const word of line.match(/[A-Za-z']+/g)) expect(word.length, word).toBeLessThanOrEqual(9); // simple words ("remembers" is the longest)
    }
  });

  it('names the keys on a computer and the swipe on a phone', () => {
    expect(noteLines(acts[0], false)[0]).toBe("Press an arrow key to dodge. It guesses where you'll go.");
    expect(noteLines(acts[0], true)[0]).toBe("Swipe to dodge. It guesses where you'll go.");
    for (const level of acts) for (const touch of [false, true]) expect(noteLines(level, touch).join(' ')).not.toMatch(/[{}]/);
  });

  it('quotes the words that really show on the meter', () => {
    const base = { shown: 0.85, threshold: 0.55 };
    const said = [meterWords(base), meterWords({ ...base, doubting: true }), meterWords({ ...base, twins: 'agree' })].join(' | ');
    const quotes = { 1: 'READY TO BETRAY', 2: 'EXPECTS A LIE', 6: 'READY TO BETRAY', 8: 'STEP AWAY' };
    for (const [id, words] of Object.entries(quotes)) {
      expect(getLevel(Number(id)).note.join(' ')).toContain(words);
      expect(said).toContain(words);
    }
  });

  it.each([[1440, 900], [1024, 600], [844, 390], [667, 375], [390, 844], [360, 640], [320, 568]])('%ix%i leaves room for it', (w, h) => {
    const I = introLayout(fightLayout(w, h));
    expect(I.bottom - I.top).toBeGreaterThan(h < 460 ? 85 : 165);
    expect(I.width).toBeGreaterThan(260);
  });
});
