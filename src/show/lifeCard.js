// The two cards of ONE LIFE (oneLife.js): the one you start from, and the one when it's over.

import { openDialog } from '../ui/dialog.js';
import { applyLevelColors } from '../theme.js';
import { stepRows } from './bossCard.js';
import { boutOf, lifeBest, newLife } from './oneLife.js';
import { readRun } from './run.js';

const bosses = (n) => `${n} ${n === 1 ? 'boss' : 'bosses'}`;

export function openLife(app, { onClose } = {}) {
  const run = readRun(app.save.data);
  const best = lifeBest(run);
  const dlg = openDialog(app.ui, {
    label: 'One Life',
    className: 'boss-sheet life-sheet',
    html: `
      <h2 class="sheet-title">ONE LIFE</h2>
      <p class="life-lead">One health bar. Boss after boss. <br>How many can you fool?</p>
      <ul class="life-rules">
        <li>Your health stays as it is when the next one comes.</li>
        <li>The fights are short, but every one is a little faster.</li>
        <li>From fight 3 on they bring special rules.</li>
      </ul>
      <p class="daily-result">${best ? `Your record: ${bosses(best)}.` : 'No record yet.'}</p>
      <button class="btn btn-primary daily-play" type="button">PLAY</button>
      <div class="daily-more"><button class="btn-ghost in-card sheet-done" type="button">BACK</button></div>
      <p class="daily-next">If you leave, the run is over. Your record stays.</p>`,
    onKey: (e, close) => stepRows(e, dlg.el, close),
    onClose,
  });
  const play = dlg.el.querySelector('.daily-play');
  play.addEventListener('click', () => {
    app.audio.play('click');
    dlg.close('go');
    const life = newLife(readRun(app.save.data));
    app.go('act', { act: boutOf(life).act, life });
  });
  dlg.el.querySelector('.sheet-done').addEventListener('click', () => {
    app.audio.play('click');
    dlg.close('done');
  });
  play.focus({ preventScroll: true });
  return dlg;
}

// The run is over. life.record: what it was when the run began.
export function createLifeEnd(app, { life, act, fooled, why, onAgain }) {
  const card = document.createElement('section');
  const better = fooled > life.record;
  card.className = 'poster lost-card won-card life-card';
  card.innerHTML = `
    <h2 class="poster-title"><span class="poster-title-top">${better ? 'NEW RECORD' : `${act.they ? 'THEY' : 'IT'} READ YOU`}</span></h2>
    <p class="poster-verdict">${fooled ? `You fooled ${bosses(fooled)}. Then ${act.name.replace('The', 'the')} got you.` : `${act.name} got you in the first fight.`}</p>
    <hr class="poster-rule">
    <div class="final-stats">
      <p><b>${fooled}</b><span>${fooled === 1 ? 'boss' : 'bosses'} fooled</span></p>
      ${life.record ? `<p><b>${life.record}</b><span>${better ? 'your old record' : 'your record'}</span></p>` : ''}
    </div>
    <p class="poster-line">${why ?? 'Teach it a habit first. Then break it.'}</p>
    <div class="poster-actions">
      <button class="btn btn-primary" type="button" data-go="again">TRY AGAIN</button>
      <button class="btn btn-secondary" type="button" data-go="title">TITLE</button>
    </div>`;
  applyLevelColors(card, act);
  card.querySelector('[data-go="again"]').addEventListener('click', () => {
    app.audio.play('click');
    onAgain();
  });
  card.querySelector('[data-go="title"]').addEventListener('click', () => {
    app.audio.play('click');
    app.go('title');
  });
  return card;
}
