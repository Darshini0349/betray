import { describe, it, expect } from 'vitest';
import { theme, paletteFor } from '../src/theme.js';
import { levels } from '../src/levels/index.js';
import { createSave } from '../src/ui/save.js';

// WCAG 2 contrast ratio between two #rrggbb colours.
function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const C = theme.color;

describe('readable contrast (WCAG AA, 4.5:1 for text)', () => {
  // the stage behind text is the level's back curtain or darker (oxblood, midnight blue...)
  for (const level of levels.filter((l) => !l.comingSoon)) {
    const L = paletteFor(level);
    for (const text of ['bone', 'boneShade', 'muted', 'brass']) {
      it(`Act ${level.id}: ${text} text on the stage`, () => {
        expect(contrast(L[text], L.bg)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(L[text], L.velvet)).toBeGreaterThanOrEqual(4.5);
      });
    }
    it(`Act ${level.id}: headline and button colour on bone paper`, () => {
      expect(contrast(L.bg, L.bone)).toBeGreaterThanOrEqual(4.5);
    });
  }
  it('ink text on bone paper (poster, settings)', () => {
    expect(contrast(C.ink, C.bone)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(C.ink, C.boneShade)).toBeGreaterThanOrEqual(4.5);
  });
  it('oxblood headline and button on bone paper', () => {
    expect(contrast(C.bg, C.bone)).toBeGreaterThanOrEqual(4.5);
  });
  it('focused PLAY button: ink on brass', () => {
    expect(contrast(C.ink, C.brass)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('settings are saved', () => {
  const memory = () => {
    const m = new Map();
    return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
  };

  it('starts with sound on, shake on, normal timer', () => {
    const s = createSave(memory());
    expect(s.data).toMatchObject({ muted: false, volume: 0.8, music: true, shake: true, buzz: true, slowTimer: false });
  });

  it('remembers the tutorial per level; an old save keeps Level 1 done', () => {
    const store = memory();
    store.setItem('betray.save.v1', JSON.stringify({ tutorialDone: true, levels: {} }));
    const s = createSave(store);
    expect(s.tutorialDone(1)).toBe(true);
    expect(s.tutorialDone(2)).toBe(false);
    s.markTutorialDone(2);
    expect(createSave(store).tutorialDone(2)).toBe(true);
  });

  it('keeps settings across loads, and old saves get the defaults', () => {
    const store = memory();
    store.setItem('betray.save.v1', JSON.stringify({ tutorialDone: true, muted: true, levels: {} }));
    const a = createSave(store);
    expect(a.data).toMatchObject({ tutorialDone: true, muted: true, music: true, shake: true, buzz: true, slowTimer: false });
    a.set({ slowTimer: true, volume: 0.35, music: false, buzz: false });
    const b = createSave(store);
    expect(b.data).toMatchObject({ slowTimer: true, volume: 0.35, music: false, buzz: false, muted: true });
  });
});
