// Velvet curtains that close and open between screens (0.38s in all, from theme.timing).
// They are a DOM layer above everything, so they also cover the HTML cards.
// The game loop drives them (update(dt)), not CSS timers, so they pause and step with the game.
// With reduced motion they fade instead of sliding.

import { theme } from '../theme.js';

const ease = (t) => t * t * (3 - 2 * t);

export function createCurtain(root, { reducedMotion = () => false } = {}) {
  const T = theme.timing;
  const el = document.createElement('div');
  el.className = 'curtain';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<div class="curtain-half left"></div><div class="curtain-half right"></div>';
  root.appendChild(el);
  const [left, right] = el.children;

  let state = 'open'; // 'open' | 'closing' | 'opening'
  let shut = 0; // 0 = open .. 1 = closed
  let onClosed = null;

  function render() {
    el.classList.toggle('active', shut > 0.001);
    const p = ease(shut);
    if (reducedMotion()) {
      left.style.transform = right.style.transform = 'none';
      el.style.opacity = String(p);
    } else {
      el.style.opacity = '1';
      left.style.transform = `translateX(${(p - 1) * 100}%)`;
      right.style.transform = `translateX(${(1 - p) * 100}%)`;
    }
  }

  return {
    get state() {
      return state;
    },
    // Close, call `done` (swap the screen), then open again.
    close(done) {
      onClosed = done;
      state = 'closing';
    },
    // Start fully closed and open (the first screen of a page load).
    startClosed() {
      shut = 1;
      state = 'opening';
      render();
    },
    snapOpen() {
      shut = 0;
      state = 'open';
      onClosed = null;
      render();
    },
    update(dt) {
      if (state === 'closing') {
        shut = Math.min(1, shut + dt / T.curtainClose);
        if (shut >= 1) {
          state = 'opening';
          const done = onClosed;
          onClosed = null;
          done?.();
        }
      } else if (state === 'opening') {
        shut = Math.max(0, shut - dt / T.curtainOpen);
        if (shut <= 0) state = 'open';
      } else return;
      render();
    },
  };
}
