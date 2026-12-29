// The note before every act: how to play it, in three short steps and simple words (level.note).
// It's a paper card under the act's name, and it goes away when the fight starts. A retry skips it.
// Taps go through it, so "tap to begin" works anywhere.

import { introLayout } from '../render/layout.js';
import { touchFirst } from '../input/input.js';

// "{move}" is how you dodge on this device.
export const noteLines = (level, touch) => level.note.map((line) => line.replace('{move}', touch ? 'Swipe' : 'Press an arrow key'));

export function createActNote(app, level, layout) {
  const el = document.createElement('section');
  el.className = 'act-note';
  el.setAttribute('role', 'status'); // screen readers say it when it appears
  const lines = noteLines(level, touchFirst(layout().tall));
  el.innerHTML = `
    <p class="act-note-lead">${level.intro.join(' ')}</p>
    <h2 class="act-note-title">How to play</h2>
    <ol>${lines.map((line, i) => `<li><b aria-hidden="true">${i + 1}</b><span>${line}</span></li>`).join('')}</ol>`;
  app.ui.appendChild(el);

  // In the middle of the free space between the act's name and "press any key".
  function place() {
    const L = layout();
    const { top, bottom, width } = introLayout(L);
    el.style.maxWidth = `${Math.round(width)}px`;
    el.classList.remove('short', 'tight');
    if (el.offsetHeight > bottom - top) el.classList.add('short'); // a small phone: no line about the boss
    if (el.offsetHeight > bottom - top) el.classList.add('tight'); // a tiny one: only the steps, smaller
    el.style.top = `${Math.round(top + Math.max(0, (bottom - top - el.offsetHeight) / 2))}px`;
  }
  place();
  document.fonts?.ready.then(place);
  window.addEventListener('resize', place);

  return {
    remove() {
      window.removeEventListener('resize', place);
      el.remove();
    },
  };
}
