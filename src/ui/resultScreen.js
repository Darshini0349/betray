// Result: a playbill poster pinned in the spotlight, with the boss on the stage behind it:
// laughing if it beat you, broken in two if you beat it.
//   The card: who you fought, the verdict, "You lied X times. It believed you Y times.",
//   a strip with one mark per turn, your best lie (on a win), one tip from this fight,
//   RETRY / MAP and your record for this act.
//   After a win, SHARE YOUR WIN (share.js): under the card on a big screen, else in the top corner.
//   After three losses in a row, one more button: the same boss with less health (engine/help.js).
// RETRY is the main button and has focus, so Enter (or Space) fights again at once:
// curtains (0.38s) and straight into the first guess, no intro. M or Esc goes to the map.

import { createTheatre } from '../render/theatre.js';
import { drawMask, drawMaskHalf, crackFor } from '../render/mask.js';
import { directionLabel } from '../engine/directions.js';
import { HELP, lostInRow, needsHelp } from '../engine/help.js';
import { paletteFor, maskColors, applyLevelColors, theme } from '../theme.js';
import { fightTip, MARKS, markWord, stripSummary, times } from './coach.js';
import { createShareButton } from './share.js';

export { times };

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOut = (t) => 1 - (1 - t) * (1 - t);

// The words on the poster (kept apart from the DOM so they're easy to read and test).
export function posterText({ level, won, stats, record, history = [], helped = false }) {
  const th = level.rules.betrayalThreshold;
  const best = won && stats.bestLie && stats.bestLie.confidence >= th ? stats.bestLie : null;
  const it = level.twins ? 'THEY' : 'IT';
  const verb = level.scenes ? (won ? level.winLine : level.loseLine).replace(/ YOU$/, '') : `${it} ${won ? 'BELIEVED' : 'KNEW'}`; // Act X: YOU KNEW, YOU FOOLED
  return {
    kicker: `Act ${ROMAN[level.id] ?? level.id} · ${level.name}`,
    title: `${verb} YOU`,
    titleTop: verb, // stacked over a giant YOU
    titleBig: 'YOU',
    verdict: won ? (helped ? 'You win, with help.' : 'You win.') : 'You lose.',
    lies: level.twins
      ? stats.splits
        ? `You split them ${times(stats.splits)}. They ${stats.believed ? `crashed ${times(stats.believed)}` : 'never crashed'}.`
        : 'You never split them.'
      : level.masks
      ? maskCount(stats)
      : level.scenes
      ? toldBack(stats)
      : (stats.lies === 0 ? 'You never lied to it.' : `You lied ${times(stats.lies)}. It believed you ${stats.believed === 0 ? 'never' : times(stats.believed)}.`) +
      (stats.caught ? ` You caught its act ${times(stats.caught)}.` : ''), // Act III: fakes you walked into
    best: best
      ? {
          big: `${Math.round(best.confidence * 100)}%`,
          line: bestLine(best),
          label: level.twins ? 'Best crash' : 'Best lie',
        }
      : null,
    tip: fightTip({ level, won, stats, history }),
    strip: history.map((h) => h.outcome),
    stripLabel: history.length ? stripSummary(history, level) : '',
    record: record ? `Won ${record.wins} of ${record.plays}` : '',
    retry: won && helped ? 'FULL BOSS' : 'RETRY', // you beat the weaker one: next is the real one
    offer: won ? null : offerText(record, helped),
  };
}

// The other boss: the weaker one after three losses in a row, or back to the full one.
function offerText(record, helped) {
  const health = `${Math.round(HELP.health * 100)}% health`;
  if (helped) return { line: `The boss started at ${health}.`, button: 'FULL BOSS', helped: false };
  if (!needsHelp(record)) return null;
  return { line: `${lostInRow(record)} losses in a row. Start the boss at ${health}?`, button: 'WEAKER BOSS', helped: true };
}

// Act IX: every lie that lands, and every fake you walk into, makes a mask fall.
function maskCount({ lies, believed, caught = 0 }) {
  const fell = believed + caught;
  const first = lies === 0 ? 'You never lied to it.' : `You lied ${times(lies)}.`;
  return `${first} ${fell === 0 ? 'No mask fell.' : fell === 1 ? 'One mask fell.' : `${fell} masks fell.`}`;
}

// Act X: how many of your lies came back, and how many you caught.
function toldBack({ lies, catches = 0, fooled = 0 }) {
  const back = catches + fooled;
  if (lies === 0) return 'You never lied to it.';
  const first = `You lied ${times(lies)}.`;
  if (back === 0) return `${first} It told none back.`;
  if (back === 1) return `${first} It told one back, and you ${catches ? 'caught' : 'missed'} it.`;
  return `${first} It told ${back} back. You caught ${catches === back ? 'them all' : catches === 0 ? 'none' : catches}.`;
}

// "sure you'd go LEFT. You went UP." In Act VII the time matters too: it names what you changed.
// In Act VIII it names both guesses.
function bestLine({ guess, move, when, at, second }) {
  const [g, m] = [directionLabel(guess), directionLabel(move)];
  if (second) return `Tragedy said ${g}, Comedy said ${directionLabel(second.guess)}. You went ${m}.`;
  if (!when) return `sure you'd go ${g}. You went ${m}.`;
  const did = at === when ? m : move === guess ? at.toUpperCase() : `${m}, ${at.toUpperCase()}`;
  return `sure you'd go ${g}, ${when.toUpperCase()}. You went ${did}.`;
}

export function createResultScreen(app, { level, won, stats, record, history = [], memory = null, lies = null, helped = false }) {
  const P = paletteFor(level);
  const theatre = createTheatre(P, { reducedMotion: app.reducedMotion });
  const t = posterText({ level, won, stats, record, history, helped });
  const kinds = Object.keys(MARKS).filter((o) => t.strip.includes(o));

  const el = document.createElement('section');
  el.className = `poster ${won ? 'won' : 'lost'}`;
  applyLevelColors(el, level);
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-labelledby', 'poster-title');
  // two blocks: stacked on most screens, side by side on a phone held sideways
  el.innerHTML = `
    <div class="poster-main">
    <p class="poster-kicker">${t.kicker}</p>
    <h1 class="poster-title" id="poster-title" aria-label="${t.title}"><span class="poster-title-top">${t.titleTop}</span><span class="poster-title-big">${t.titleBig}</span></h1>
    <p class="poster-verdict">${t.verdict}</p>
    <hr class="poster-rule">
    <p class="poster-lies">${sentences(t.lies)}</p>
    ${
      t.strip.length
        ? `<div class="poster-strip" role="img" aria-label="${t.stripLabel}">${t.strip.map((o) => mark(o)).join('')}</div>
    <p class="poster-legend${kinds.length > 6 ? ' many' : ''}" aria-hidden="true">${kinds.map((o) => `<span>${mark(o)}${markWord(o, level)}</span>`).join('')}</p>`
        : ''
    }
    </div>
    <div class="poster-side">
    ${t.best ? `<p class="poster-best"><span class="poster-label">${t.best.label}</span><span class="poster-big">${t.best.big}</span><span class="poster-line">${t.best.line}</span></p>` : ''}
    <p class="poster-tip"><strong>Tip:</strong> ${t.tip}</p>
    <div class="poster-actions">
      <button class="btn btn-primary" type="button" data-go="retry">${t.retry}${t.retry === 'RETRY' ? ' <kbd>Enter</kbd>' : ''}</button>
      <button class="btn btn-secondary" type="button" data-go="map">MAP</button>
      ${t.record ? `<p class="poster-record">${t.record}</p>` : ''}
    </div>
    ${t.offer ? `<div class="poster-offer"><p>${t.offer.line}</p><button class="btn btn-secondary" type="button" data-go="offer">${t.offer.button}</button></div>` : ''}
    </div>`;

  const fight = (weaker) => {
    app.audio.unlock();
    app.audio.play('click');
    app.go('fight', { level, retry: true, helped: weaker });
  };
  const retry = () => fight(helped && !won);
  const toMap = () => {
    app.audio.play('click');
    app.go('map', { focus: level.id });
  };
  el.querySelector('[data-go="retry"]').addEventListener('click', retry);
  el.querySelector('[data-go="map"]').addEventListener('click', toMap);
  el.querySelector('[data-go="offer"]')?.addEventListener('click', () => fight(t.offer.helped));
  const onKey = (e) => {
    if (e.code === 'Escape' || e.code === 'KeyM') {
      e.preventDefault();
      toMap();
    } else if ((e.code === 'Enter' || e.code === 'Space') && !(e.target instanceof Element && e.target.closest('button, input'))) {
      e.preventDefault(); // focus was lost (clicked the background): Enter still retries
      retry();
    }
  };
  window.addEventListener('keydown', onKey);
  app.ui.appendChild(el);
  const share = won ? createShareButton(app, { level, turns: history.length, helped }) : null;
  el.querySelector('[data-go="retry"]').focus({ preventScroll: true });

  let time = 0;
  const layout = () => {
    const w = app.stage.width;
    const h = app.stage.height;
    const r = Math.min(w, h) * 0.3;
    return {
      w,
      h,
      tall: h > w * 1.15,
      mask: { cx: w / 2, cy: h * 0.45, r },
      arena: { cx: w / 2, cy: h * 0.9, step: 60 },
      beamHalf: Math.min(w * 0.46, r * 1.6),
    };
  };

  // On a tall phone there's no room beside the card, so the card sits a little below the
  // middle and the mask peeks over its top edge. (#ui centres the card; a top margin of
  // 2x moves it down by x.)
  const PEEK = 90;
  const TILT = 3; // the card hangs a little crooked: its high corner is this much higher
  function fit() {
    fitCard();
    if (!share) return;
    // a big screen: the share button hangs under the card, where you're looking
    const L = layout();
    const under = el.offsetTop + el.offsetHeight + theme.space.s + TILT;
    const big = (theatre.innerWidth(L) - el.offsetWidth) / 2 - theme.space.m >= 150;
    const fits = big && L.h - under >= 44 + theme.space.s;
    share.el.classList.toggle('under', fits);
    share.el.style.top = fits ? `${Math.round(under)}px` : '';
  }
  function fitCard() {
    el.style.marginTop = '';
    const L = layout();
    const drape = Math.max(44, L.h * theme.stage.valance);
    const centred = (L.h - el.offsetHeight) / 2;
    if ((theatre.innerWidth(L) - el.offsetWidth) / 2 - theme.space.m >= 150) {
      // room beside it: it stays in the middle, or just under the top curtain if it's very tall
      const down = drape + TILT - centred;
      if (down > 0) el.style.marginTop = `${Math.round(2 * down)}px`;
      return;
    }
    const room = L.h - el.offsetHeight - drape - theme.space.m;
    const shift = drape + Math.max(TILT, Math.min(PEEK, room)) - centred;
    // (a very tall card also slides down if it would cover the top curtain)
    if ((room > 40 || centred < drape + TILT) && shift > 0) el.style.marginTop = `${Math.round(2 * shift)}px`;
  }
  fit();
  document.fonts?.ready.then(fit);
  window.addEventListener('resize', fit);

  // The mask as the fight left it: same cracks, same tallies.
  const th = level.rules.betrayalThreshold;
  // Act IX: the mask it wore last, with its own paint and only its own cracks.
  const part = level.masks ? history.at(-1)?.part : null;
  const worn = part ? level.masks[part].from : level;
  const MP = part ? { ...P, ...maskColors(worn) } : P;
  const cracks = history.filter((h) => (h.outcome === 'betrayal' || h.outcome === 'caught') && (!part || h.part === part)).map((h) => ({ geom: crackFor(h.turn, h.confidence, th), grow: 1 }));
  const pose = { look: worn.look, memory: memory ?? undefined, lies: lies ?? undefined, cracks, tallies: Boolean(memory) };

  // Act VIII: Comedy has its own cracks, and your last move on its forehead.
  const comedy = level.twins && {
    look: 'comedy',
    last: history.findLast?.((h) => h.move)?.move ?? null,
    cracks: history.filter((h) => h.outcome === 'betrayal' && h.second).map((h) => ({ geom: crackFor(h.turn + 500, h.second.confidence, th), grow: 1 })),
  };

  // Where the boss goes: beside the card if there's room, else peeking over its top edge.
  // The card's box comes from layout (offset*), not the screen, so its drop-in animation
  // doesn't drag the mask around.
  function stageSpot(L) {
    const card = { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight };
    const inner = theatre.innerWidth(L);
    const side = (inner - card.w) / 2 - theme.space.m; // free width on each side of the card
    const drape = Math.max(44, L.h * theme.stage.valance);
    if (side >= 150) {
      const r = Math.min(side * 0.5, L.h * 0.24);
      return { kind: 'side', r, card, leftX: card.x - theme.space.m - side / 2, rightX: card.x + card.w + theme.space.m + side / 2 };
    }
    const band = card.y - drape;
    if (band >= 56) {
      const r = Math.min((band + 4) / 0.37, card.w * 0.45, L.h * 0.2);
      return { kind: 'peek', r, card, cy: card.y - 6 - 0.12 * r };
    }
    return null; // no room: the card fills the stage
  }

  function drawBoss(ctx, L) {
    const s = stageSpot(L);
    if (!s) return;
    const calm = app.reducedMotion();
    const { r, card } = s;
    if (comedy) {
      // one Twin on each side of the card, or both peeking over it: broken, or laughing
      const f = calm ? 1 : easeOut(clamp01(time / 0.7));
      const mood = won ? { shock: 1, split: 0.32 * f } : { laugh: 1 };
      const pr = s.kind === 'side' ? r : Math.min(r, theatre.innerWidth(L) / 4);
      [{ ...pose, look: 'tragedy' }, comedy].forEach((face, i) => {
        const side = i ? 1 : -1;
        const m = s.kind === 'side' ? { cx: i ? s.rightX : s.leftX, cy: card.y + card.h * 0.42, r } : { cx: L.w / 2 + side * pr * 0.98, cy: card.y - 6 - 0.12 * pr, r: pr };
        const bob = calm || won ? 0 : Math.sin(time * 9 + i * 1.6);
        theatre.drawMaskShadow(ctx, { mask: m }, won ? 0.4 : 0.9);
        drawMask(ctx, m, { ...face, ...mood, tilt: -side * 0.08 + bob * 0.05, nod: -Math.abs(bob) * 0.03 }, P);
      });
      return;
    }
    if (won) {
      // broken in two: the halves fall apart, one each side of the card
      const f = calm ? 1 : easeOut(clamp01(time / 0.7));
      const shocked = { ...pose, shock: 1 };
      if (s.kind === 'side') {
        const y = card.y + card.h * 0.55;
        drawMaskHalf(ctx, { cx: s.leftX + 0.42 * r, cy: y - r * 0.25 * (1 - f), r }, -1, -0.35 * f, shocked, MP);
        drawMaskHalf(ctx, { cx: s.rightX - 0.42 * r, cy: y - r * 0.25 * (1 - f), r }, 1, 0.35 * f, shocked, MP);
      } else {
        const gap = r * 0.18 * f;
        drawMaskHalf(ctx, { cx: L.w / 2 - gap, cy: s.cy + r * 0.05 * f, r }, -1, -0.12 * f, shocked, MP);
        drawMaskHalf(ctx, { cx: L.w / 2 + gap, cy: s.cy + r * 0.05 * f, r }, 1, 0.12 * f, shocked, MP);
      }
      return;
    }
    // it beat you: it laughs, head bobbing
    const bob = calm ? 0 : Math.sin(time * 9);
    const at = s.kind === 'side' ? { cx: s.leftX, cy: card.y + card.h * 0.42, r } : { cx: L.w / 2, cy: s.cy, r };
    theatre.drawMaskShadow(ctx, { mask: at }, 0.9);
    drawMask(ctx, at, { ...pose, laugh: 1, tilt: (s.kind === 'side' ? 0.1 : 0) + bob * 0.05, nod: -Math.abs(bob) * 0.03 }, MP);
  }

  return {
    update(dt) {
      time += dt;
      theatre.update(dt);
    },
    draw(ctx) {
      const L = layout();
      theatre.drawBack(ctx, L, app.stage.dpr);
      drawBoss(ctx, L);
      theatre.drawDust(ctx, L, time);
      theatre.drawFront(ctx, L, app.stage.dpr);
    },
    debug: () => ({ text: t, spot: stageSpot(layout())?.kind ?? 'none' }),
    exit() {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', fit);
      el.remove();
      share?.remove();
    },
  };
}

// One mark of the strip: a shape per outcome (dot, ring, diamond, bar, triangle, cross, two bars), so it never relies on colour.
function mark(outcome) {
  return `<i class="mark mark-${MARKS[outcome]?.shape ?? 'dot'}" aria-hidden="true"></i>`;
}

// Short sentences stay on one line, so a narrow poster breaks between sentences
// ("You lied once." / "It believed you never.") instead of leaving one word alone.
// Long ones may still wrap, or they'd run off the poster.
function sentences(text) {
  return text
    .split(/(?<=\.)\s+/)
    .map((part) => (part.length <= 28 ? `<span class="sentence">${part}</span>` : part))
    .join(' ');
}
