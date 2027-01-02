// The phone buzzes when something touches you, and when your lie lands. Android only: an iPhone's browser can't.
//   const buzz = createBuzz({ on });
//   buzz.can()                       // is this a phone that can do it? (Settings only shows the switch then)
//   buzz.play('lie', { k: 0.6 })     // at once, in the same moment as the press
//   buzz.feel(event)                 // something happened in a fight (src/show): buzz if you would feel it
//
// A browser can't make a buzz stronger, only longer. So you tell them apart by their shape:
//   graze: a tick (it learns you). hit: one buzz. lie: tap, then a buzz that grows with your lie.

import { touchFirst } from './input.js';

const ms = (from, to, k) => Math.round(from + (to - from) * Math.max(0, Math.min(1, k)));

// force: a weaker one never cuts off a stronger one. feel: buzz, pause, buzz ... in milliseconds.
const TOUCH = {
  graze: { force: 1, feel: () => [35] },
  hit: { force: 2, feel: (k) => [ms(110, 200, k)] },
  lie: { force: 3, feel: (k) => [35, 45, ms(80, 260, k)] },
  lost: { force: 4, feel: () => [130, 70, 330] },
  last: { force: 5, feel: () => [60, 40, 90, 40, 420] },
};

// What a fight's event feels like: [name, k], or null. A hit your power took for you costs nothing: you don't feel it.
export function touchOf(e) {
  switch (e.type) {
    case 'grab':
      return e.amount > 0 ? ['graze', 0] : null;
    case 'hurt':
      if (!(e.amount > 0)) return null;
      return e.amount <= 5 ? ['graze', 0] : ['hit', (e.amount - 6) / 14];
    case 'wound':
      return ['lie', (e.pot - 1) / 4];
    case 'final':
      return ['last', 1];
    case 'lost':
      return ['lost', 1];
    default:
      return null;
  }
}

export function createBuzz({ on = true, now = () => performance.now() } = {}) {
  let isOn = on;
  let force = 0; // of the buzz that is running
  let until = 0;

  const vibrate = (pattern) => globalThis.navigator.vibrate(pattern);
  const can = () => typeof globalThis.navigator?.vibrate === 'function' && touchFirst();

  function play(name, { k = 0 } = {}) {
    if (!isOn || !can()) return;
    const touch = TOUCH[name];
    const t = now();
    if (t < until && touch.force < force) return;
    const feel = touch.feel(k);
    if (!vibrate(feel)) return; // the browser said no (nobody has touched the page yet)
    force = touch.force;
    until = t + feel.reduce((sum, n) => sum + n, 0);
  }

  return {
    can,
    play,
    feel(e) {
      const touch = touchOf(e);
      if (touch) play(touch[0], { k: touch[1] });
    },
    setOn(value) {
      if (isOn && !value && until > now() && can()) vibrate(0); // off means now
      isOn = value;
      if (!value) until = 0;
    },
  };
}
