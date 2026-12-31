// THE FIGHT REPORT, on screen: three numbers, the fight move by move, where the boss expected you, and
// what cost you the most health. The counting is in report.js.
//
//   keepFight(app, fight)     remembers the fight that just ended (not in the save: only until you close the game)
//   openReport(app, { onClose })
//   fightLines(app, { before, last })   the lines on the cards: the report, and what kind of player you are

import { openDialog } from '../ui/dialog.js';
import { arrow, NAMES, profileLine } from './profileCard.js';
import { costWords, fightReport, highlight, kindOfTurn, PLACES, shortLine, sumUp, tellTurn } from './report.js';

const LINE_AT = 55; // % sure: from here on a lie works (LINE in shared.js)

export function keepFight(app, { s, act, id }) {
  app.lastFight = { report: fightReport(s, { act: id }), act: id, name: act.full ?? act.name, they: Boolean(act.they), names: { ...NAMES, ...act.ways } };
}

function reportLine(app, last) {
  const f = app.lastFight;
  if (!f) return null;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'you-line';
  button.innerHTML = `<span>${last ? 'Last fight: ' : ''}${last ? shortLine(f.report, f).replace(/^./, (c) => c.toLowerCase()) : shortLine(f.report, f)}</span><span class="you-more">REPORT</span>`;
  button.addEventListener('click', () => {
    app.audio.play('click');
    openReport(app);
  });
  return button;
}

export function fightLines(app, { before = null, last = false } = {}) {
  const lines = [reportLine(app, last), profileLine(app, { before })].filter(Boolean);
  if (!lines.length) return null;
  const el = document.createElement('div');
  el.className = 'card-lines';
  el.append(...lines);
  return el;
}

const stat = (value, words) => `<p><b>${value}</b><span>${words}</span></p>`;

export function openReport(app, { onClose } = {}) {
  const f = app.lastFight;
  if (!f) return null;
  const r = f.report;
  const { turns, hunt } = r;
  const { right, of } = r.guesses;
  const rate = of ? `${Math.round((right / of) * 100)}%` : '–';
  const it = f.they ? 'they' : 'it';
  const lies = r.lies.of > r.lies.worked ? `${r.lies.worked}<small> of ${r.lies.of}</small>` : r.lies.worked;
  const stats = hunt
    ? stat(rate, 'strikes hit') + stat(r.close, 'close calls') + stat(r.best, 'hardest strike')
    : stat(rate, `${it} guessed you`) + stat(lies, 'lies worked') + stat(r.best, 'hardest lie');
  const most = Math.max(1, ...Object.values(r.places));
  const shown = PLACES.filter((p) => r.places[p] || !hunt || p !== 'down').filter((p) => f.act === 1 || p !== 'down');
  const worst = r.cost[0];
  const bar = (t) => {
    const kind = kindOfTurn(t);
    return `<span class="turn ${kind}">${kind === 'calm' ? '' : '<i class="mark"></i>'}<i class="stick" style="height:${Math.max(4, Math.round(t.sure * 100))}%"></i></span>`;
  };
  const dlg = openDialog(app.ui, {
    label: 'Fight report',
    className: 'you report',
    html: `
      <p class="sheet-kicker">${f.name.toUpperCase()}</p>
      <h2 class="sheet-title">FIGHT REPORT</h2>
      <p class="you-said">${sumUp(r, f)}</p>
      <div class="final-stats">${stats}</div>
      <div class="you-seen">
        ${turns.length ? `<section>
          <h3 class="boss-title">MOVE BY MOVE</h3>
          <div class="turns" role="slider" tabindex="0" aria-label="The fight, move by move" aria-valuemin="1" aria-valuemax="${turns.length}">
            <div class="turns-plot">${hunt ? '' : `<span class="turns-line" style="bottom:${LINE_AT}%"><em>sure</em></span>`}${turns.map(bar).join('')}</div>
          </div>
          <p class="turn-said"></p>
          <p class="turns-key"><span class="turn lie"><i class="mark"></i></span>${hunt ? 'a hit' : 'a lie that worked'} <span class="turn miss"><i class="mark"></i></span>a mistake <small>${hunt ? 'Higher: your claw was stronger' : `Higher: ${it} ${f.they ? 'were' : 'was'} surer`}</small></p>
        </section>` : ''}
        <section>
          <h3 class="boss-title">${hunt ? 'WHERE IT HID' : `WHERE ${it.toUpperCase()} EXPECTED YOU`}</h3>
          <ul class="you-ways">${shown.map((p) => `<li${r.top.includes(p) ? ' class="top"' : ''}>${arrow(p)}<span class="you-way">${f.names[p]}</span><span class="you-bar" aria-hidden="true"><i style="width:${Math.round((r.places[p] / most) * 100)}%"></i></span><b>${r.places[p]}×</b></li>`).join('')}</ul>
          ${worst ? `<p class="turn-cost">What cost you most: <b>${costWords(worst.why)}, −${worst.amount}</b></p>` : '<p class="turn-cost">You didn’t lose any health.</p>'}
        </section>
      </div>
      <button class="btn btn-primary sheet-done" type="button">DONE</button>`,
    onKey(e, close) {
      if (e.code === 'Escape') {
        e.preventDefault();
        close('esc');
      }
    },
    onClose,
  });

  // Touch, point at or step through the moves: the words under them say what happened.
  const chart = dlg.el.querySelector('.turns');
  if (chart) {
    const bars = [...chart.querySelectorAll('.turn')];
    const said = dlg.el.querySelector('.turn-said');
    let at = -1;
    const show = (i) => {
      const next = Math.max(0, Math.min(bars.length - 1, i));
      if (next === at) return;
      bars[at]?.classList.remove('on');
      at = next;
      bars[at].classList.add('on');
      said.textContent = tellTurn(turns[at], at + 1, f.names, { hunt, they: f.they });
      chart.setAttribute('aria-valuenow', String(at + 1));
      chart.setAttribute('aria-valuetext', said.textContent);
    };
    const point = (e) => {
      // the nearest move, so a finger doesn't have to hit a thin bar
      const first = bars[0].getBoundingClientRect();
      const step = bars.length > 1 ? bars[1].getBoundingClientRect().left - first.left : first.width;
      show(Math.floor((e.clientX - first.left) / step));
    };
    chart.addEventListener('pointerdown', point);
    chart.addEventListener('pointermove', point);
    chart.addEventListener('keydown', (e) => {
      const to = { ArrowLeft: at - 1, ArrowDown: at - 1, ArrowRight: at + 1, ArrowUp: at + 1, Home: 0, End: bars.length - 1 }[e.code];
      if (to === undefined) return;
      e.preventDefault();
      show(to);
    });
    show(highlight(turns));
  }

  const done = dlg.el.querySelector('.sheet-done');
  done.addEventListener('click', () => {
    app.audio.play('click');
    dlg.close('done');
  });
  done.focus({ preventScroll: true });
  return dlg;
}
