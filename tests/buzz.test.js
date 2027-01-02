// The phone's vibration (src/input/buzz.js): what you feel, and when it stays still.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBuzz, touchOf } from '../src/input/buzz.js';
import { createCore } from '../src/show/shared.js';

const long = (pattern) => pattern.reduce((sum, n) => sum + n, 0);
let felt; // every pattern the phone got
let time;

// A phone: a finger, no mouse, and a motor.
function phone({ finger = true, motor = true, says = true } = {}) {
  vi.stubGlobal('matchMedia', (q) => ({ matches: finger && q.includes('coarse') }));
  vi.stubGlobal('navigator', motor ? { vibrate: (p) => (felt.push(p), says) } : {});
}
const make = (opts = {}) => createBuzz({ now: () => time, ...opts });

beforeEach(() => {
  felt = [];
  time = 0;
  phone();
});
afterEach(() => vi.unstubAllGlobals());

describe('what you feel', () => {
  it('a small price is a tick, a real hit is one longer buzz', () => {
    expect(touchOf({ type: 'grab', amount: 4 })[0]).toBe('graze');
    expect(touchOf({ type: 'hurt', amount: 5 })[0]).toBe('graze');
    expect(touchOf({ type: 'hurt', amount: 6 })[0]).toBe('hit');
    const buzz = make();
    buzz.feel({ type: 'grab', amount: 4 });
    time = 1000;
    buzz.feel({ type: 'hurt', amount: 9 });
    time = 2000;
    buzz.feel({ type: 'hurt', amount: 20 });
    expect(felt.map((p) => p.length)).toEqual([1, 1, 1]);
    expect(felt[1][0]).toBeGreaterThan(felt[0][0] * 2);
    expect(felt[2][0]).toBeGreaterThan(felt[1][0]);
  });

  it('your lie has its own shape, and every step of it lasts longer', () => {
    const buzz = make();
    for (let pot = 1; pot <= 5; pot++) {
      time += 1000;
      buzz.feel({ type: 'wound', pot });
    }
    expect(felt.every((p) => p.length === 3)).toBe(true); // tap, pause, buzz: never like a hit on you
    for (let i = 1; i < 5; i++) expect(long(felt[i])).toBeGreaterThan(long(felt[i - 1]));
  });

  it('the last blow is the longest of all', () => {
    const buzz = make();
    for (const e of [{ type: 'hurt', amount: 99 }, { type: 'wound', pot: 5 }, { type: 'lost' }, { type: 'final' }]) {
      time += 2000;
      buzz.feel(e);
    }
    expect(Math.max(...felt.map(long))).toBe(long(felt[3]));
    expect(felt.map(long).filter((n) => n === long(felt[3]))).toHaveLength(1);
  });

  it('nothing that lasts: no buzz is longer than 0.7 seconds, and none too short for a motor', () => {
    const buzz = make();
    for (const e of [{ type: 'grab', amount: 3 }, { type: 'hurt', amount: 500 }, { type: 'wound', pot: 99 }, { type: 'lost' }, { type: 'final' }]) {
      time += 2000;
      buzz.feel(e);
    }
    expect(felt).toHaveLength(5);
    for (const p of felt) {
      expect(long(p)).toBeLessThanOrEqual(700);
      expect(p.every((n) => Number.isInteger(n) && n >= 30)).toBe(true);
    }
  });

  it('only touches: everything else in a fight stays still', () => {
    const buzz = make();
    for (const type of ['turn', 'chimney', 'close', 'safe', 'warn', 'grow', 'hold', 'aim', 'swap', 'blocked', 'weak', 'power', 'heal', 'angry', 'last', 'recover', 'won']) buzz.feel({ type, pot: 3, amount: 9, sure: 0.8 });
    expect(felt).toEqual([]);
  });

  it('a hit your power takes for you isn’t felt', () => {
    const core = createCore();
    core.state.standin = 2;
    core.grab(4);
    core.hurt(15, { why: 'tricked' });
    const events = core.events();
    expect(events.map((e) => e.type)).toEqual(['grab', 'hurt']);
    const buzz = make();
    events.forEach((e) => buzz.feel(e));
    expect(felt).toEqual([]);
  });
});

describe('one at a time', () => {
  it('a weaker one never cuts off a stronger one, but comes again after it', () => {
    const buzz = make();
    buzz.play('lie', { k: 1 });
    time = long(felt[0]) - 1;
    buzz.play('hit');
    buzz.play('graze');
    expect(felt).toHaveLength(1);
    time += 1;
    buzz.play('graze');
    expect(felt).toHaveLength(2);
  });

  it('a stronger one, or the same one again, starts at once', () => {
    const buzz = make();
    ['graze', 'graze', 'hit', 'hit', 'lie', 'lost', 'last'].forEach((name) => buzz.play(name));
    expect(felt).toHaveLength(7);
  });

  it('the hit that ends the fight is felt as the end', () => {
    const core = createCore({ you: 10 });
    core.hurt(15, { why: 'slow' });
    const buzz = make();
    core.events().forEach((e) => buzz.feel(e));
    const alone = make();
    alone.play('lost');
    expect(felt.at(-2)).toEqual(felt.at(-1));
  });
});

describe('when it stays still', () => {
  it('switched off, and on again', () => {
    const buzz = make({ on: false });
    buzz.play('last');
    expect(felt).toEqual([]);
    buzz.setOn(true);
    buzz.play('hit');
    expect(felt).toHaveLength(1);
  });

  it('switching it off stops the buzz that is running', () => {
    const buzz = make();
    buzz.play('last');
    buzz.setOn(false);
    expect(felt.at(-1)).toBe(0);
    buzz.setOn(true);
    buzz.play('graze'); // nothing runs any more, so nothing is in its way
    expect(felt).toHaveLength(3);
  });

  it('switching it off when nothing runs asks the phone for nothing', () => {
    const buzz = make();
    buzz.setOn(false);
    buzz.setOn(true);
    expect(felt).toEqual([]);
  });

  it('an iPhone (no motor for browsers) and a computer (no finger): no switch, no buzz, no error', () => {
    for (const kind of [{ motor: false }, { finger: false }]) {
      phone(kind);
      const buzz = make();
      expect(buzz.can()).toBe(false);
      buzz.play('hit');
      buzz.feel({ type: 'final' });
      buzz.setOn(false);
    }
    expect(felt).toEqual([]);
    phone();
    expect(make().can()).toBe(true);
  });

  it('a buzz the browser refused doesn’t block the next one', () => {
    phone({ says: false });
    const buzz = make();
    buzz.play('last');
    buzz.play('graze');
    expect(felt).toHaveLength(2);
  });
});
