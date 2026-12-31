// The card of a boss you have beaten: fights I, II and III, and the power it gives you. Also for the acts of
// the story that have harder fights (run.js, HARDER). The first time you just press it and the fight starts.

import { openDialog } from '../ui/dialog.js';
import { foeOf } from './acts.js';
import { getBoss } from './bosses.js';
import { drawFace } from './face.js';
import { powerArt } from './powerButton.js';
import { powerFrom } from './powers.js';
import { bossRun, HARDER, isRankOpen, readRun } from './run.js';
import { LAST_RANK, TWISTS, twistNames, twistsOf } from './twists.js';

const FIGHT = ['', 'I', 'II', 'III'];

// Three small diamonds: how many of the three fights you have won.
export const pips = (rank) => `<i class="pips">${[1, 2, 3].map((n) => `<i class="${n <= rank ? 'won' : ''}"></i>`).join('')}</i>`;

export function openBoss(app, id, { onClose } = {}) {
  const boss = foeOf(id);
  const run = readRun(app.save.data);
  const { rank: won } = bossRun(run, id);
  const next = Math.min(LAST_RANK, won + 1);
  const power = powerFrom(id);
  const row = (rank) => {
    const twists = twistsOf(id, rank);
    const added = twists.length > 1 ? `+ ${TWISTS[twists.at(-1)].name}` : twistNames(twists); // III: the rule of II, and one more
    const state = rank <= won ? 'WON' : isRankOpen(run, id, rank) ? 'NEXT' : 'LOCKED';
    return `<button class="act-row fight-row" type="button" data-rank="${rank}" ${state === 'LOCKED' ? 'disabled' : ''}>
      <b aria-hidden="true">${FIGHT[rank]}</b><span class="act-row-name">${twists.length ? added : boss.line}<small>${twists.length ? TWISTS[twists.at(-1)].line(boss.they) : 'The first fight.'}</small></span><span class="act-row-state">${state}</span></button>`;
  };
  const dlg = openDialog(app.ui, {
    label: boss.name,
    className: 'boss-sheet',
    html: `
      <canvas class="boss-face" width="176" height="176" aria-hidden="true"></canvas>
      <h2 class="sheet-title">${boss.name.toUpperCase()}</h2>
      ${[1, 2, 3].map(row).join('')}
      ${power ? `<p class="power-note">${powerArt(power.id)}<span><b>${power.name}</b>${power.line} ${won >= 2 ? 'You can use it twice in a fight.' : 'Win fight II to use it twice.'}</span></p>` : ''}
      <button class="btn btn-secondary sheet-done" type="button">BACK</button>`,
    onKey: (e, close) => stepRows(e, dlg.el, close),
    onClose,
  });
  drawFace(dlg.el.querySelector('canvas'), getBoss(id));
  for (const b of dlg.el.querySelectorAll('.fight-row')) {
    b.addEventListener('click', () => {
      app.audio.play('click');
      dlg.close('go'); // this card lies on top of the acts: only that one goes with its screen
      app.go('act', { act: HARDER[id] ?? 1, boss: HARDER[id] ? null : id, rank: Number(b.dataset.rank) });
    });
  }
  dlg.el.querySelector('.sheet-done').addEventListener('click', () => {
    app.audio.play('click');
    dlg.close('done');
  });
  dlg.el.querySelector(`[data-rank="${next}"]`).focus({ preventScroll: true });
  return dlg;
}

// Arrow keys walk through the buttons of a card, Escape closes it.
export function stepRows(e, el, close) {
  if (e.code === 'Escape') {
    e.preventDefault();
    close('esc');
    return;
  }
  const by = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.code];
  if (!by) return;
  e.preventDefault();
  const rows = [...el.querySelectorAll('button:not(:disabled)')];
  rows[(rows.indexOf(document.activeElement) + by + rows.length) % rows.length]?.focus();
}
