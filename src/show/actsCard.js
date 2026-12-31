// The three acts on one card: play the next one, or an old one again. Opened by PLAY on the title.
// Once Act I is won, the other bosses of Act I hang under it.

import { openDialog } from '../ui/dialog.js';
import { drawMask } from '../render/mask.js';
import { paletteFor } from '../theme.js';
import { acts } from './acts.js';
import { bosses } from './bosses.js';
import { fightLines } from './reportCard.js';
import { bossesOpen, bossRun, isOpen, LAST_ACT, readRun } from './run.js';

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
  const face = (b) => {
    const beaten = bossRun(run, b.boss).won > 0;
    return `<button class="boss-pick" type="button" data-boss="${b.boss}" aria-label="${b.name}. ${b.line}.${beaten ? ' Beaten.' : ''}">
      <canvas width="132" height="132" aria-hidden="true"></canvas><span class="boss-pick-name">${b.name.replace('The ', '')}</span><span class="boss-pick-state">${beaten ? 'BEATEN' : 'NEW'}</span></button>`;
  };
  const others = bossesOpen(run) ? `<h3 class="boss-title">ACT I · OTHER BOSSES</h3><div class="boss-row">${bosses.map(face).join('')}</div>` : '';
  const dlg = openDialog(app.ui, {
    label: 'Choose an act',
    className: 'acts',
    html: `<h2 class="sheet-title">THREE ACTS</h2>${acts.map(row).join('')}${others}`,
    onClose,
    onKey(e, close) {
      const rows = [...dlg.el.querySelectorAll('.act-row:not(:disabled), .boss-pick, .you-line')];
      const at = rows.indexOf(document.activeElement);
      if (e.code === 'Escape') {
        e.preventDefault();
        close('esc');
      } else if (['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft'].includes(e.code)) {
        e.preventDefault();
        rows[(at + (e.code === 'ArrowDown' || e.code === 'ArrowRight' ? 1 : rows.length - 1)) % rows.length]?.focus();
      }
    },
  });
  const lines = fightLines(app, { last: true });
  if (lines) dlg.el.appendChild(lines);
  for (const b of dlg.el.querySelectorAll('.act-row')) {
    b.addEventListener('click', () => {
      app.audio.play('click');
      app.go('act', { act: Number(b.dataset.act) });
    });
  }
  for (const b of dlg.el.querySelectorAll('.boss-pick')) {
    const boss = bosses.find((x) => x.boss === b.dataset.boss);
    const canvas = b.querySelector('canvas');
    drawMask(canvas.getContext('2d'), { cx: canvas.width / 2, cy: canvas.height / 2, r: canvas.width * 0.46 }, { look: boss.look, tallies: false, squint: 0.35, smirk: 0.3 }, paletteFor(boss));
    b.addEventListener('click', () => {
      app.audio.play('click');
      app.go('act', { act: 1, boss: boss.boss });
    });
  }
  dlg.el.querySelector(`[data-act="${next}"]`).focus({ preventScroll: true });
  return dlg;
}
