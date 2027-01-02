// Settings: sound on/off, volume, music, screen shake, vibration, slower timer, fair difficulty. Saved straight away.
// Every toggle says ON or OFF in words, and its switch moves: never colour alone.
// Vibration is only there on a phone that can do it. Switch it on, and you feel it.
// The last line says which version this is.
//
//   openSettings(app, { onClose })

import { openDialog } from './dialog.js';
import { versionLine } from './version.js';
import { theme } from '../theme.js';

export function openSettings(app, { onClose } = {}) {
  const d = app.save.data;
  const vol = Math.round(d.volume * 100);
  const slow = theme.timing.slowTimer;
  const row = (key, name, note, on) => `
    <div class="setting">
      <span class="setting-name" id="set-${key}">${name}${note ? `<small>${note}</small>` : ''}</span>
      <button class="toggle" type="button" data-key="${key}" aria-labelledby="set-${key}" aria-pressed="${on}">
        <span class="toggle-track" aria-hidden="true"></span><span class="toggle-word">${on ? 'ON' : 'OFF'}</span>
      </button>
    </div>`;

  const dlg = openDialog(app.ui, {
    label: 'Settings',
    className: 'settings',
    html: `
      <h2 class="sheet-title">SETTINGS</h2>
      ${row('sound', 'Sound', '', !d.muted)}
      <div class="setting">
        <label class="setting-name" for="set-volume">Volume</label>
        <span class="slider">
          <input id="set-volume" type="range" min="0" max="100" step="5" value="${vol}">
          <output for="set-volume">${vol}%</output>
        </span>
      </div>
      ${row('music', 'Music', '', d.music)}
      ${row('shake', 'Screen shake', '', d.shake)}
      ${app.buzz.can() ? row('buzz', 'Vibration', '', d.buzz) : ''}
      ${row('slowTimer', 'Slower timer', `${slow}× more time to dodge`, d.slowTimer)}
      ${row('fair', 'Fair difficulty', 'Gets easier or harder to fit you', d.fair)}
      <button class="btn btn-primary sheet-done" type="button">DONE</button>
      <p class="version">${versionLine()}</p>`,
    onKey(e, close) {
      if (e.code === 'Escape') {
        e.preventDefault();
        close('esc');
      }
    },
    onClose,
  });
  const el = dlg.el;

  el.querySelectorAll('.toggle').forEach((b) => {
    b.addEventListener('click', () => {
      const on = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', String(on));
      b.querySelector('.toggle-word').textContent = on ? 'ON' : 'OFF';
      const key = b.dataset.key;
      app.settings.set(key === 'sound' ? { muted: !on } : { [key]: on });
      app.audio.play('click');
      if (key === 'buzz' && on) app.buzz.play('hit');
    });
  });
  const range = el.querySelector('#set-volume');
  const out = el.querySelector('output');
  range.addEventListener('input', () => {
    out.textContent = `${range.value}%`;
    app.settings.set({ volume: Number(range.value) / 100 });
  });
  range.addEventListener('change', () => app.audio.play('click')); // a sample at the new volume
  el.querySelector('.sheet-done').addEventListener('click', () => dlg.close('done'));
  el.querySelector('.toggle').focus({ preventScroll: true });
  return dlg;
}
