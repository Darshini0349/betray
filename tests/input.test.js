import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createInput } from '../src/input/input.js';

// A click must count when you press, not when you let go. A finger may still turn into a swipe.
describe('taps, clicks and swipes', () => {
  let surface, input, seen, before;
  const send = (type, x, y, pointerType = 'mouse', button = 0) => surface.dispatchEvent(Object.assign(new Event(type), { clientX: x, clientY: y, pointerType, button, pointerId: 1 }));

  beforeEach(() => {
    before = globalThis.window;
    globalThis.window = new EventTarget();
    surface = new EventTarget();
    seen = [];
    input = createInput(surface, { tapOrigin: () => ({ x: 100, y: 100, deadZone: 10 }) });
    input.onDirection((dir, by) => seen.push(`${dir} ${by}`));
    input.onAny((by) => seen.push(`any ${by}`));
  });
  afterEach(() => {
    globalThis.window = before;
  });

  it('a mouse counts on the press, once', () => {
    send('pointerdown', 180, 100);
    expect(seen).toEqual(['right tap', 'any tap']);
    send('pointermove', 60, 100);
    send('pointerup', 60, 100);
    expect(seen).toHaveLength(2);
  });
  it('only the main mouse button', () => {
    send('pointerdown', 180, 100, 'mouse', 2);
    send('pointerup', 180, 100, 'mouse', 2);
    expect(seen).toEqual([]);
  });
  it('a click on yourself has no direction', () => {
    send('pointerdown', 103, 100);
    expect(seen).toEqual(['any tap']);
  });
  it('a finger can tap, or swipe the other way from where it landed', () => {
    send('pointerdown', 180, 100, 'touch');
    expect(seen).toEqual([]);
    send('pointerup', 180, 100, 'touch');
    expect(seen).toEqual(['right tap', 'any tap']);
    seen.length = 0;
    send('pointerdown', 180, 100, 'touch');
    send('pointermove', 140, 100, 'touch');
    send('pointerup', 120, 100, 'touch');
    expect(seen).toEqual(['left swipe', 'any swipe']);
  });
  it('a touch that was already used does nothing when the finger lifts', () => {
    send('pointerdown', 180, 100, 'touch');
    input.spend();
    send('pointermove', 100, 100, 'touch');
    send('pointerup', 100, 180, 'touch');
    expect(seen).toEqual([]);
  });
});
