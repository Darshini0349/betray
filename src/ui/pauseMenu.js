// The pause menu: Resume (focused), Restart, Settings, Map. Esc or P resumes.
//
//   openPauseMenu(app, { level, onResume, onRestart, onMap, mapLabel = 'MAP', restartLabel = 'RESTART', help })

import { openDialog } from './dialog.js';
import { openSettings } from './settings.js';
import { touchFirst } from '../input/input.js';
import { applyLevelColors } from '../theme.js';

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

export function openPauseMenu(app, { level, onResume, onRestart, onMap, mapLabel = 'MAP', restartLabel = 'RESTART', help }) {
  let settings = null;
  let choice = 'resume';
  const dlg = openDialog(app.ui, {
    label: 'Paused',
    className: 'pause',
    closeOnBackdrop: false,
    html: `
      <p class="sheet-kicker">${level.kicker ?? `ACT ${ROMAN[level.id] ?? level.id}`} · ${level.name.toUpperCase()}</p>
      <h2 class="sheet-title">PAUSED</h2>
      <button class="btn btn-primary pause-resume" type="button">RESUME <kbd>Esc</kbd></button>
      <div class="pause-row">
        <button class="btn btn-secondary" type="button" data-go="restart">${restartLabel}</button>
        <button class="btn btn-secondary" type="button" data-go="settings">SETTINGS</button>
        <button class="btn btn-secondary" type="button" data-go="map">${mapLabel}</button>
      </div>
      <p class="sheet-help">${help ?? (touchFirst(innerHeight > innerWidth * 1.15) ? 'Swipe anywhere to dodge.' : 'Dodge with the arrow keys or WASD.')}</p>`,
    onKey(e, close) {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        close('resume');
      }
    },
    onClose() {
      settings?.close();
      if (choice === 'restart') onRestart();
      else if (choice === 'map') onMap();
      else onResume();
    },
  });
  const el = dlg.el;
  applyLevelColors(el, level);
  const pick = (c) => {
    choice = c;
    app.audio.play('click');
    dlg.close(c);
  };
  el.querySelector('.pause-resume').addEventListener('click', () => pick('resume'));
  el.querySelector('[data-go="restart"]').addEventListener('click', () => pick('restart'));
  el.querySelector('[data-go="map"]').addEventListener('click', () => pick('map'));
  el.querySelector('[data-go="settings"]').addEventListener('click', () => {
    app.audio.play('click');
    settings = openSettings(app, { onClose: () => (settings = null) });
  });
  el.querySelector('.pause-resume').focus({ preventScroll: true });
  return dlg;
}
