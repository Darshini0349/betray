// The three acts on one card: play the next one, or an old one again. Opened by PLAY on the title.
// Once Act I is won, the other bosses of Act I hang under it, with the daily challenge and your power.

import { openDialog } from '../ui/dialog.js';
import { acts } from './acts.js';
import { openBoss, pips, stepRows } from './bossCard.js';
import { bosses } from './bosses.js';
import { challengeOf, dailyRun, dayOf } from './daily.js';
import { nameOfDay, openDaily } from './dailyCard.js';
import { openLife } from './lifeCard.js';
import { lifeBest } from './oneLife.js';
import { drawFace } from './face.js';
import { getPower, powerOf, POWERS, isUnlocked } from './powers.js';
import { openPowers } from './powersCard.js';
import { TYPES, typeOf } from './profile.js';
import { openProfile } from './profileCard.js';
import { fightLines, openReport } from './reportCard.js';
import { bossesOpen, bossRun, HARDER, isOpen, LAST_ACT, readRun } from './run.js';
import { LAST_RANK } from './twists.js';

const ROMAN = ['', 'I', 'II', 'III'];

export function openActs(app, { onClose } = {}) {
  const run = readRun(app.save.data);
  const next = Math.min(run.act, LAST_ACT);
  const row = (act) => {
    const open = isOpen(run, act.id);
    const { rank } = bossRun(run, act.key); // won, and there are harder fights: they have their own card
    const more = HARDER[act.key] && rank > 0;
    const state = more ? pips(rank) : !open ? 'LOCKED' : act.id < run.act ? 'WON' : 'NEXT';
    return `<button class="act-row" type="button" data-act="${act.id}" ${more ? `data-more="${act.key}" aria-label="${act.name}. ${rank} of ${LAST_RANK} fights won."` : ''} ${open ? '' : 'disabled'}>
      <b aria-hidden="true">${ROMAN[act.id]}</b><span class="act-row-name">${act.name}</span><span class="act-row-state">${state}</span></button>`;
  };
  const face = (b) => {
    const { rank } = bossRun(run, b.boss);
    return `<button class="boss-pick" type="button" data-boss="${b.boss}" aria-label="${b.name}. ${b.line}. ${rank ? `${rank} of ${LAST_RANK} fights won.` : 'New.'}">
      <canvas width="132" height="132" aria-hidden="true"></canvas><span class="boss-pick-name">${b.name.replace('The ', '')}</span><span class="boss-pick-state">${rank ? pips(rank) : 'NEW'}</span></button>`;
  };
  const others = bossesOpen(run) ? `<h3 class="boss-title">ACT I · OTHER BOSSES</h3><div class="boss-row">${bosses.map(face).join('')}</div><div class="tiles"></div>` : '';
  const dlg = openDialog(app.ui, {
    label: 'Choose an act',
    className: 'acts',
    html: `<h2 class="sheet-title">THREE ACTS</h2>${acts.map(row).join('')}${others}`,
    onClose,
    onKey: (e, close) => stepRows(e, dlg.el, close),
  });
  const lines = bossesOpen(run) ? null : fightLines(app, { last: true });
  if (lines) dlg.el.appendChild(lines);
  for (const b of dlg.el.querySelectorAll('.act-row')) {
    b.addEventListener('click', () => {
      app.audio.play('click');
      if (b.dataset.more) openBoss(app, b.dataset.more);
      else app.go('act', { act: Number(b.dataset.act) });
    });
  }
  for (const b of dlg.el.querySelectorAll('.boss-pick')) {
    const boss = bosses.find((x) => x.boss === b.dataset.boss);
    drawFace(b.querySelector('canvas'), boss);
    b.addEventListener('click', () => {
      app.audio.play('click');
      if (bossRun(run, boss.boss).rank) openBoss(app, boss.boss);
      else app.go('act', { act: 1, boss: boss.boss });
    });
  }

  // Small tiles: ONE LIFE, the daily challenge, your power, your last fight, and what kind of player you are.
  const tiles = dlg.el.querySelector('.tiles');
  const tile = (small, big, open) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tile';
    b.innerHTML = `<span>${small}</span><b>${big}</b>`;
    b.addEventListener('click', () => {
      app.audio.play('click');
      open(b);
    });
    tiles.append(b);
  };
  if (tiles) {
    const today = challengeOf(dayOf());
    const { best } = dailyRun(run, today.day);
    tile(lifeBest(run) ? `Your record: ${lifeBest(run)}` : 'New: how far can you get?', 'ONE LIFE', () => openLife(app));
    tile(best ? 'Daily challenge · WON' : 'Daily challenge', `${nameOfDay(today)}`, () => openDaily(app));
    if (POWERS.some((p) => isUnlocked(run, p.id))) {
      const mine = () => getPower(powerOf(readRun(app.save.data)))?.name ?? 'NONE';
      tile('Your power', mine(), (b) => openPowers(app, { onClose: () => (b.querySelector('b').textContent = mine()) }));
    }
    if (app.lastFight) tile('Last fight', 'REPORT', () => openReport(app));
    const kind = typeOf(run);
    if (kind) tile('You play like', TYPES[kind].name, () => openProfile(app));
  }
  dlg.el.querySelector(`[data-act="${next}"]`).focus({ preventScroll: true });
  return dlg;
}
