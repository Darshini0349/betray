// The button for your power in a fight, bottom left. Space does the same. It answers the touch itself,
// not the end of a tap, so nothing waits. What the powers do: powers.js.

import { getPower } from './powers.js';

// An hourglass, a second you, a diamond that counts twice.
const ART = {
  slow: '<path d="M7 4h18v3L18 16l7 9v3H7v-3l7-9-7-9z"/>',
  standin: '<circle cx="11" cy="9" r="4.5"/><path d="M4 27c0-8 3-12 7-12s7 4 7 12z"/><g opacity=".55"><circle cx="22" cy="9" r="4.5"/><path d="M20 15.3c.6-.2 1.3-.3 2-.3 4 0 7 4 7 12h-9c0-5-.8-9-3-11z"/></g>',
  double: '<path d="M11 5l8 11-8 11-8-11z"/><path d="M20 5l8 11-8 11-3-4 5-7-5-7z"/>',
};
export const powerArt = (id) => `<svg class="power-art" viewBox="0 0 32 32" aria-hidden="true">${ART[id]}</svg>`;

// onUse() uses it and returns true if it worked.
export function createPowerButton(app, power, { onUse, keys }) {
  const { name, line } = getPower(power.id);
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'power-btn';
  el.tabIndex = -1; // Space already does it, and the focus never leaves the fight
  el.setAttribute('aria-label', `${name}. ${line}`);
  el.innerHTML = `<span class="power-ring">${powerArt(power.id)}</span><span class="power-name">${name}${keys ? '<small>SPACE</small>' : ''}</span>`;
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    onUse();
  });
  el.addEventListener('click', (e) => e.detail === 0 && onUse()); // a screen reader presses it like this
  app.ui.appendChild(el);

  let seen = '';
  return {
    // Every frame: only touches the page when something changed.
    show(visible) {
      const now = !visible ? 'hidden' : power.on() ? 'on' : power.left > 0 ? `ready${power.left > 1 ? ' twice' : ''}` : 'used';
      if (now === seen) return;
      seen = now;
      el.hidden = now === 'hidden';
      el.className = `power-btn ${now}`;
      el.disabled = now === 'used';
    },
    remove: () => el.remove(),
  };
}
