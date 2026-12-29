import { describe, it, expect } from 'vitest';
import { fightLayout } from '../src/render/layout.js';
import { theme } from '../src/theme.js';

const SIZES = [
  [1440, 900],
  [1920, 1080],
  [1024, 600],
  [844, 390],
  [667, 375],
  [568, 320],
  [390, 844],
  [360, 640],
  [320, 568],
];

// The canvas text isn't on the page, so dev/audit.js can't see it. These sums can.
describe('fight layout: nothing on the canvas touches the meter', () => {
  it.each(SIZES)('%ix%i: the hint clears the marks (or the guess line) under it', (w, h) => {
    const L = fightLayout(w, h);
    const m = L.meter;
    const barTop = m.y - m.height / 2;
    const marksTop = barTop - m.height * theme.fight.meterMark;
    const hintBottom = L.hint.y + L.hint.size / 2;
    if (m.stacked) {
      const lineY = barTop - m.word * m.lift; // "◀ LEFT 73%", capitals are ~0.7 of the size
      expect(lineY - m.word * 0.35).toBeGreaterThan(hintBottom);
      expect(marksTop).toBeGreaterThan(lineY + m.word * 0.35);
    } else {
      expect(marksTop).toBeGreaterThan(hintBottom);
    }
  });

  it.each(SIZES)('%ix%i: the mask ends above the hint', (w, h) => {
    const L = fightLayout(w, h);
    expect(L.mask.r).toBeGreaterThan(20);
    expect(L.mask.cy + L.mask.r).toBeLessThan(L.hint.y);
  });

  it.each(SIZES)('%ix%i: two masks (Act VIII) fit between the curtains, apart, and change nothing else', (w, h) => {
    const one = fightLayout(w, h);
    const { pair, edge, ...rest } = fightLayout(w, h, { twins: true });
    expect(one.next).toBeNull();
    expect(one.pair).toBeNull();
    expect(rest).toEqual((({ pair: _, edge: __, ...o }) => o)(one));
    const [a, b] = pair;
    const curtain = w * (one.tall ? theme.stage.curtainTall : theme.stage.curtain);
    expect(a.r).toBeGreaterThan(18);
    expect(a.cx - 0.86 * a.r).toBeGreaterThan(curtain);
    expect(b.cx + 0.86 * b.r).toBeLessThan(w - curtain);
    expect(b.cx - a.cx).toBeGreaterThan(2 * 0.86 * a.r);
    expect(a.cy + a.r).toBeLessThan(one.hint.y);
  });

  it.each(SIZES)('%ix%i: the next mask (Act IX) waits between the curtain and the big mask, and changes nothing else', (w, h) => {
    const one = fightLayout(w, h);
    const { next, ...rest } = fightLayout(w, h, { wings: true });
    expect(rest).toEqual((({ next: _, ...o }) => o)(one));
    const S = theme.stage;
    const curtain = w * (one.tall ? S.curtainTall : h < 460 ? S.curtainShort : S.curtain);
    expect(next.r).toBeGreaterThanOrEqual(15);
    expect(next.cx - 0.86 * next.r).toBeGreaterThan(curtain);
    expect(next.cx + 0.86 * next.r).toBeLessThan(one.mask.cx - 0.86 * one.mask.r);
    // its name stays above the hint, or clear of it on the left; NEXT stays under the top curtain
    expect(next.cy + next.r + next.label * 1.5).toBeLessThan(one.hint.y - one.hint.size / 2);
    expect(next.cy - next.r - next.label * 1.4).toBeGreaterThan(h * S.valance);
  });
});
