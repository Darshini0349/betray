// After THE END: what you did in the three acts, and the button to tell a friend.

import { createTheatre } from '../render/theatre.js';
import { drawMask } from '../render/mask.js';
import { paletteFor } from '../theme.js';
import { titleLayout } from '../ui/titleScreen.js';
import { createShareButton, LABEL } from '../ui/share.js';
import { getAct } from './acts.js';
import { createInviteButton, winText } from './invite.js';
import { fightLines } from './reportCard.js';
import { readRun } from './run.js';

export function createFinalScreen(app) {
  const P = paletteFor(getAct(1));
  const theatre = createTheatre(P, { reducedMotion: app.reducedMotion });
  const run = readRun(app.save.data);
  const tries = Object.values(run.tries).reduce((a, b) => a + b, 0);
  let time = 0;

  const card = document.createElement('section');
  card.className = 'poster final-card';
  card.innerHTML = `
    <h2 class="poster-title"><span class="poster-title-top">YOU BEAT IT</span></h2>
    <p class="poster-verdict">Now the mask is yours.</p>
    <hr class="poster-rule">
    <div class="final-stats">
      <p><b>${run.best}</b><span>hardest lie</span></p>
      <p><b>${run.close}</b><span>close calls</span></p>
      <p><b>${tries}</b><span>${tries === 1 ? 'try' : 'tries'}</span></p>
    </div>
    <div class="poster-actions final-share"></div>
    <div class="poster-actions">
      <button class="btn btn-primary" type="button" data-go="act">PLAY AGAIN</button>
      <button class="btn btn-secondary" type="button" data-go="title">TITLE</button>
    </div>`;
  const lines = fightLines(app, { last: true });
  if (lines) card.querySelector('.final-stats').after(lines);
  app.ui.appendChild(card);
  const row = card.querySelector('.final-share');
  const shareBtn = createShareButton(app, null, { label: LABEL, text: winText(run), className: 'in-card', root: row });
  const invite = createInviteButton(app, { className: 'in-card', root: row });
  const go = (name, params) => () => {
    app.audio.play('click');
    app.go(name, params);
  };
  const again = card.querySelector('[data-go="act"]');
  again.addEventListener('click', go('act', { act: 1 }));
  card.querySelector('[data-go="title"]').addEventListener('click', go('title'));
  again.focus({ preventScroll: true });

  return {
    update(dt) {
      time += dt;
      theatre.update(dt);
    },
    draw(ctx) {
      const L = titleLayout(app.stage.width, app.stage.height);
      theatre.drawBack(ctx, L, app.stage.dpr);
      const calm = app.reducedMotion();
      drawMask(ctx, L.mask, { look: 'porcelain-mask', tallies: false, squint: 0.5, smirk: 0.9, gazeX: calm ? 0 : Math.sin(time * 0.5) * 0.4, tilt: 0.04 }, P);
      theatre.drawDust(ctx, L, time);
      theatre.drawFront(ctx, L, app.stage.dpr);
    },
    debug: () => ({ phase: 'final', run }),
    exit() {
      shareBtn.remove();
      invite.remove();
      card.remove();
    },
  };
}
