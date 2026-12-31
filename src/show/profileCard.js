// "You play like THE SPIDER": one line on the cards after a fight and on the acts card. Press it and it
// shows what the game saw in your last moves (profile.js). It says nothing until it has seen enough.
//
//   profileLine(app, { before })   the button, or null. before: the kind you were before this fight
//   openProfile(app)

import { openDialog } from '../ui/dialog.js';
import { drawMask } from '../render/mask.js';
import { paletteFor } from '../theme.js';
import { getAct } from './acts.js';
import { analyse, inTen, LIMITS, TYPES, WAYS } from './profile.js';
import { readRun } from './run.js';

export const NAMES = { left: 'LEFT', up: 'UP', right: 'RIGHT', down: 'DOWN' };
const TURN = { up: 0, right: 90, down: 180, left: 270 };
const FACES = {
  shadow: { squint: 0.85, smirk: 0, gazeY: 0.6 },
  spark: { squint: 0, smirk: 1, tilt: 0.12 },
  wind: { squint: 0.1, smirk: 0.3, gazeX: 1, tilt: -0.14 },
  clock: { squint: 0.4, smirk: 0.1 },
  spider: { squint: 0.8, smirk: 0.8, gazeY: 0.2 },
  fox: { squint: 0.5, smirk: 0.9, gazeX: -0.7, tilt: 0.07 },
};

export const arrow = (way) => `<svg class="way" viewBox="0 0 16 16" aria-hidden="true" style="transform:rotate(${TURN[way]}deg)"><path d="M8 1.5 14 8.5H10.3V14.5H5.7V8.5H2Z"/></svg>`;

// When a player lies, in plain words.
export function afterMoves(wait) {
  const n = Math.round(wait);
  return n === 0 ? 'at once' : `after ${n} ${n === 1 ? 'move' : 'moves'}`;
}

// [what, answer (HTML)]: only what it really knows.
export function facts(seen) {
  const { switches, tries, wait, lieWay, early, pattern } = seen;
  const list = [];
  if (switches !== null) list.push(['You change direction', inTen(switches)]);
  if (wait === null) list.push(['You lie', 'never']);
  else {
    list.push(['You lie', tries < LIMITS.shadow ? 'almost never' : afterMoves(wait)]);
    if (lieWay) list.push(['Your lies mostly go', NAMES[lieWay.way]]);
    if (early >= 0.25) list.push(['Lies that came too early', inTen(early)]);
  }
  const words = pattern?.ways.map((w) => NAMES[w].toLowerCase()).join(', ');
  list.push(['Your pattern', pattern ? `<span class="you-pattern" role="img" aria-label="${words}">${pattern.ways.map(arrow).join('')}</span> ${pattern.times}×` : 'none']);
  return list;
}

export function profileLine(app, { before = null } = {}) {
  const { type } = analyse(readRun(app.save.data).diary);
  if (!type) return null;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'you-line';
  button.innerHTML = `<span>${before && before !== type ? 'You changed. Now you play like' : 'You play like'} <b>${TYPES[type].name.toUpperCase()}</b></span><span class="you-more">WHY?</span>`;
  button.addEventListener('click', () => {
    app.audio.play('click');
    openProfile(app);
  });
  return button;
}

export function openProfile(app, { onClose } = {}) {
  const seen = analyse(readRun(app.save.data).diary);
  if (!seen.type) return null;
  const { name, line, tip } = TYPES[seen.type];
  const dlg = openDialog(app.ui, {
    label: `You play like ${name}`,
    className: 'you',
    html: `
      <div class="you-top">
        <canvas width="192" height="192" aria-hidden="true"></canvas>
        <div>
          <p class="sheet-kicker">YOU PLAY LIKE</p>
          <h2 class="sheet-title">${name.toUpperCase()}</h2>
          <p class="you-said">${line}</p>
        </div>
      </div>
      <p class="you-tip">${tip}</p>
      <div class="you-seen">
        <section>
          <h3 class="boss-title">WHERE YOU GO</h3>
          <ul class="you-ways">${WAYS.map((w) => `<li${w === seen.top ? ' class="top"' : ''}>${arrow(w)}<span class="you-way">${NAMES[w]}</span><span class="you-bar" aria-hidden="true"><i style="width:${Math.round(seen.ways[w] * 100)}%"></i></span><b>${Math.round(seen.ways[w] * 100)}%</b></li>`).join('')}</ul>
        </section>
        <section>
          <h3 class="boss-title">HOW YOU PLAY</h3>
          <dl class="you-facts">${facts(seen).map(([what, answer]) => `<div><dt>${what}</dt><dd>${answer}</dd></div>`).join('')}</dl>
        </section>
      </div>
      <button class="btn btn-primary sheet-done" type="button">DONE</button>
      <p class="version">From your last ${seen.moves} moves. It makes no fight harder.</p>`,
    onKey(e, close) {
      if (e.code === 'Escape') {
        e.preventDefault();
        close('esc');
      }
    },
    onClose,
  });
  const canvas = dlg.el.querySelector('canvas');
  drawMask(canvas.getContext('2d'), { cx: canvas.width / 2, cy: canvas.height / 2, r: canvas.width * 0.45 }, { look: 'porcelain-mask', tallies: false, ...FACES[seen.type] }, paletteFor(getAct(1)));
  const done = dlg.el.querySelector('.sheet-done');
  done.addEventListener('click', () => {
    app.audio.play('click');
    dlg.close('done');
  });
  done.focus({ preventScroll: true });
  return dlg;
}
