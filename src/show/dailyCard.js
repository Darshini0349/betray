// The card of the daily challenge: who, which rule, which power, and how you did today.

import { openDialog } from '../ui/dialog.js';
import { createShareButton } from '../ui/share.js';
import { stepRows } from './bossCard.js';
import { foeOf } from './acts.js';
import { getBoss } from './bosses.js';
import { challengeOf, dailyRun, dailyText, dayOf, dayWords, untilNext } from './daily.js';
import { drawFace } from './face.js';
import { powerArt } from './powerButton.js';
import { getPower } from './powers.js';
import { readRun } from './run.js';
import { TWISTS, twistNames } from './twists.js';

export const nameOfDay = ({ boss }) => foeOf(boss)?.name ?? 'The Claw';

export function openDaily(app, { onClose } = {}) {
  const day = dayOf();
  const c = challengeOf(day);
  const boss = getBoss(c.boss);
  const run = readRun(app.save.data);
  const { tries, best, streak } = dailyRun(run, day);
  const power = getPower(c.power);
  const rule = TWISTS[c.twists[0]];
  const result = best ? `Won today with ${best} health left.` : tries ? `Not won yet. ${tries} ${tries === 1 ? 'try' : 'tries'}.` : c.act > 1 && !run.taught[c.act] ? 'New to you? Help comes first.' : 'The same fight for everyone today.';
  const dlg = openDialog(app.ui, {
    label: 'Daily challenge',
    className: 'boss-sheet daily-sheet',
    html: `
      <p class="sheet-kicker">${dayWords(day).toUpperCase()}</p>
      <h2 class="sheet-title">DAILY CHALLENGE</h2>
      <canvas class="boss-face" width="176" height="176" aria-hidden="true"></canvas>
      <p class="daily-name">${nameOfDay(c)}</p>
      <p class="daily-rule"><b>${rule.name}</b>${rule.line(boss?.they)}</p>
      <p class="power-note">${powerArt(power.id)}<span><b>Your power today: ${power.name}</b>${power.line}</span></p>
      <p class="daily-result">${result}${streak > 1 ? ` ${streak} days in a row!` : ''}</p>
      <button class="btn btn-primary daily-play" type="button">${best ? 'PLAY AGAIN' : 'PLAY'}</button>
      <div class="daily-more"><button class="btn-ghost in-card sheet-done" type="button">BACK</button></div>
      <p class="daily-next">Next one in ${untilNext()}.</p>`,
    onKey: (e, close) => stepRows(e, dlg.el, close),
    onClose,
  });
  drawFace(dlg.el.querySelector('canvas'), boss);
  if (best) createShareButton(app, null, { label: 'SHARE RESULT', text: dailyText(day, nameOfDay(c).replace('The', 'the'), twistNames(c.twists), best), title: 'Share your result', className: 'in-card', root: dlg.el.querySelector('.daily-more') });
  const play = dlg.el.querySelector('.daily-play');
  play.addEventListener('click', () => {
    app.audio.play('click');
    dlg.close('go');
    app.go('act', { act: c.act, daily: day });
  });
  dlg.el.querySelector('.sheet-done').addEventListener('click', () => {
    app.audio.play('click');
    dlg.close('done');
  });
  play.focus({ preventScroll: true });
  return dlg;
}
