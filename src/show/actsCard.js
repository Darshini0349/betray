// The three acts on one card: play the next one, or an old one again. Opened by PLAY on the title.

import { openDialog } from '../ui/dialog.js';
import { acts } from './acts.js';
import { isOpen, LAST_ACT, readRun } from './run.js';

const ROMAN = ['', 'I', 'II', 'III'];

export function openActs(app, { onClose } = {}) {
  const run = readRun(app.save.data);
  const next = Math.min(run.act, LAST_ACT);
  const row = (act) => {
    const open = isOpen(run, act.id);
    const state = !open ? 'LOCKED' : act.id < run.act ? 'WON' : 'NEXT';
    return `<button class="act-row" type="button" data-act="${act.id}" ${open ? '' : 'disabled'}>
      <b aria-hidden="true">${ROMAN[act.id]}</b><span class="act-row-name">${act.name}</span><span class="act-row-state">${state}</span></button>`;
  };
  const dlg = openDialog(app.ui, {
    label: 'Choose an act',
    className: 'acts',
    html: `<h2 class="sheet-title">THREE ACTS</h2>${acts.map(row).join('')}`,
    onClose,
    onKey(e, close) {
      const rows = [...dlg.el.querySelectorAll('.act-row:not(:disabled)')];
      const at = rows.indexOf(document.activeElement);
      if (e.code === 'Escape') {
        e.preventDefault();
        close('esc');
      } else if (e.code === 'ArrowDown' || e.code === 'ArrowUp') {
        e.preventDefault();
        rows[(at + (e.code === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length]?.focus();
      }
    },
  });
  for (const b of dlg.el.querySelectorAll('.act-row')) {
    b.addEventListener('click', () => {
      app.audio.play('click');
      app.go('act', { act: Number(b.dataset.act) });
    });
  }
  dlg.el.querySelector(`[data-act="${next}"]`).focus({ preventScroll: true });
  return dlg;
}
