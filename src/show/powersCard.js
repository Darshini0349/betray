// YOUR POWERS: which one you take into the fights. Press the one you have to put it away.

import { openDialog } from '../ui/dialog.js';
import { stepRows } from './bossCard.js';
import { getBoss } from './bosses.js';
import { powerArt } from './powerButton.js';
import { getPower, isUnlocked, powerOf, POWERS, usesOf } from './powers.js';
import { readRun } from './run.js';

export function openPowers(app, { onClose } = {}) {
  const row = ({ id, boss, name, line }) => `<button class="power-row" type="button" data-power="${id}">${powerArt(id)}<span class="power-words"><b>${name}</b><span class="power-line">${line}</span></span><span class="act-row-state"></span></button>`;
  const dlg = openDialog(app.ui, {
    label: 'Your powers',
    className: 'powers-sheet',
    html: `
      <h2 class="sheet-title">YOUR POWERS</h2>
      <p class="sheet-help">Take one into a fight. You choose the moment.</p>
      ${POWERS.map(row).join('')}
      <button class="btn btn-primary sheet-done" type="button">DONE</button>`,
    onKey: (e, close) => stepRows(e, dlg.el, close),
    onClose,
  });
  const show = () => {
    const run = readRun(app.save.data);
    const mine = powerOf(run);
    for (const b of dlg.el.querySelectorAll('.power-row')) {
      const power = getPower(b.dataset.power);
      const open = isUnlocked(run, power.id);
      b.disabled = !open;
      b.setAttribute('aria-pressed', String(power.id === mine));
      b.querySelector('.act-row-state').textContent = power.id === mine ? 'TAKEN' : open ? 'TAKE' : 'LOCKED';
      b.querySelector('.power-line').textContent = open ? `${power.line}${usesOf(run, power.id) > 1 ? ' Twice.' : ''}` : `Beat ${getBoss(power.boss).name.replace('The', 'the')} to get it.`;
    }
  };
  for (const b of dlg.el.querySelectorAll('.power-row')) {
    b.addEventListener('click', () => {
      app.audio.play('click');
      const run = readRun(app.save.data);
      app.save.set({ show: { ...run, power: powerOf(run) === b.dataset.power ? 'none' : b.dataset.power } });
      show();
    });
  }
  show();
  const done = dlg.el.querySelector('.sheet-done');
  done.addEventListener('click', () => {
    app.audio.play('click');
    dlg.close('done');
  });
  done.focus({ preventScroll: true });
  return dlg;
}
