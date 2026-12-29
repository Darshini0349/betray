// Level map: ten masks hanging on the theatre wall. Playable ones are lit and watch you;
// the rest are covered with cloth. Laptop: one row of 10. Phone: two rows of 5.
// Arrows / WASD / swipe move between masks, Enter or a click plays, Esc goes back.
// Each mask is a real <button> laid over the canvas, so keyboard focus and screen readers work.

import { createTheatre } from '../render/theatre.js';
import { drawMask, makeCrack } from '../render/mask.js';
import { drawCoveredMask } from '../render/cloth.js';
import { createPictures } from '../render/pictures.js';
import { drawTitleCard } from '../render/hud.js';
import { theme, paletteFor, maskColors, alpha } from '../theme.js';
import { levels, getLevel } from '../levels/index.js';
import { onlyWonWithHelp } from '../engine/help.js';
import { openSettings } from './settings.js';
import { touchFirst } from '../input/input.js';

const SP = theme.space;
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = (cur, target, dt, speed) => cur + (target - cur) * (1 - Math.exp(-dt * speed));

export function mapLayout(w, h, count) {
  const tall = h > w * 1.15;
  const curtain = w * (tall ? theme.stage.curtainTall : theme.stage.curtain);
  const inner = w - 2 * curtain - 2 * SP.m;
  const word = clamp(Math.min(w, h) * 0.052, 24, 46);
  const valance = tall ? Math.min(48, h * theme.stage.valance) : Math.max(44, h * theme.stage.valance);
  const header = Math.max(valance + word * 1.25 + 8, h * (tall ? 0.125 : 0.16));
  // under the header: the rows, then the caption (3 lines) and the key hint
  const below = word * 2.5 + word * 0.9 + 60;
  const sizeFor = (cols) => {
    const rows = Math.ceil(count / cols);
    const slotW = inner / cols;
    const fitR = (h - header - word * 0.6 - below - (rows - 1) * 48) / (rows * 3.3 + 0.5);
    return { cols, rows, slotW, r: Math.max(14, Math.min(slotW * 0.4, h * (tall ? 0.06 : 0.085), fitR)) };
  };
  // One row of ten on wide screens. Two rows of five on phones, or when the masks get too narrow,
  // unless the screen is so short (a phone held sideways) that one row still makes bigger masks.
  const one = sizeFor(count);
  const two = sizeFor(Math.ceil(count / 2));
  const { cols, rows, slotW, r } = tall ? two : one.slotW >= 72 || (one.slotW >= 48 && one.r > two.r) ? one : two;
  const rowGap = r * (tall ? 3.3 : 2.9) + 48;
  const preferredY = h * (tall ? 0.33 : 0.42);
  const minY = header + word * 0.6 + r * 1.6; // under the header, with room for the hooks
  const fits = preferredY + (rows - 1) * rowGap + r * 2.2 + below <= h;
  const firstY = fits ? Math.max(preferredY, minY) : minY;
  const slots = [];
  for (let i = 0; i < count; i++) {
    const c = i % cols;
    const row = Math.floor(i / cols);
    slots.push({ x: curtain + SP.m + slotW * (c + 0.5), y: firstY + row * rowGap, w: slotW });
  }
  const lastY = firstY + (rows - 1) * rowGap;
  const captionY = lastY + r * 2.2 + word * 2.5;
  const floorY = Math.min(h - 40, captionY + word * 2.6);
  const step = Math.max(30, r);
  return {
    w,
    h,
    tall,
    cols,
    r,
    slots,
    word,
    header: { y: header },
    caption: { y: captionY },
    // the one spotlight falls straight down on the first mask
    theatre: {
      w,
      h,
      tall,
      mask: { cx: slots[0].x, cy: slots[0].y, r: r * 1.1 },
      arena: { cx: slots[0].x, cy: floorY + step * 1.55, step },
      beamX: slots[0].x,
      beamHalf: r * 1.6,
    },
  };
}

export function createMapScreen(app, { focus: startId } = {}) {
  const P = paletteFor(getLevel(1));
  const F = theme.font;
  const theatre = createTheatre(P, { reducedMotion: app.reducedMotion });
  const reduced = app.reducedMotion;

  // what each slot is
  const acts = levels.map((lv) => {
    const real = getLevel(lv.id);
    const open = Boolean(real) && app.save.isUnlocked(lv.id);
    return {
      id: lv.id,
      level: real,
      name: real ? real.name : 'Coming soon',
      tagline: real?.intro?.[0] ?? real?.tagline ?? '',
      status: !real ? 'soon' : open ? 'open' : 'locked',
      record: real ? app.save.levelRecord(lv.id) : null,
      sway: 0,
      swayV: 0,
      lift: 0,
    };
  });
  const firstOpen = Math.max(0, acts.findIndex((a) => a.status === 'open'));
  let focus = Math.max(0, acts.findIndex((a) => a.id === startId));
  if (acts[focus]?.status !== 'open') focus = firstOpen;

  // DOM: a back button and one button per mask
  const el = document.createElement('div');
  el.className = 'map-ui';
  el.innerHTML = `<button class="btn-ghost map-back" type="button" aria-label="Back to the title">‹ BACK</button>
    <button class="btn-ghost corner-btn" type="button" data-go="settings">SETTINGS</button>`;
  const buttons = acts.map((a, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'map-slot';
    b.setAttribute('aria-label', label(a));
    if (a.status !== 'open') b.setAttribute('aria-disabled', 'true');
    b.addEventListener('focus', () => (focus = i));
    b.addEventListener('pointerenter', () => b.focus({ preventScroll: true }));
    b.addEventListener('click', () => choose(i));
    el.appendChild(b);
    return b;
  });
  el.querySelector('.map-back').addEventListener('click', back);
  el.querySelector('[data-go="settings"]').addEventListener('click', () => {
    app.audio.play('click');
    openSettings(app);
  });
  app.ui.appendChild(el);
  buttons[focus].focus({ preventScroll: true });

  const pointer = { x: null, y: null };
  const onMove = (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
  };
  const onKey = (e) => {
    if (e.code === 'Escape') {
      e.preventDefault();
      back();
    } else if ((e.code === 'Enter' || e.code === 'Space') && !(e.target instanceof Element && e.target.closest('button, input'))) {
      e.preventDefault();
      choose(focus);
    }
  };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('keydown', onKey);
  const offDir = app.input.onDirection((dir) => {
    const L = layout();
    const delta = { left: -1, right: 1, up: -L.cols, down: L.cols }[dir];
    const next = focus + delta;
    if (next >= 0 && next < acts.length) {
      focus = next; // don't wait for the focus event: it doesn't fire while the window is in the background
      buttons[next].focus({ preventScroll: true });
      app.audio.play('scratch');
    }
  });

  function label(a) {
    const act = `Act ${ROMAN[a.id] ?? a.id}`;
    if (a.status === 'soon') return `${act}: coming soon`;
    if (a.status === 'locked') return `${act}: ${a.name}, locked`;
    return `${act}: ${a.name}${onlyWonWithHelp(a.record) ? ', won with help' : ''}. Play`;
  }

  function choose(i) {
    const a = acts[i];
    if (a.status === 'open') {
      app.audio.play('click');
      app.go('fight', { level: a.level });
    } else {
      a.swayV += reduced() ? 0 : 1.2; // the cloth swings: nothing under there yet
      app.audio.play('scratch');
    }
  }

  function back() {
    app.audio.play('click');
    app.go('title');
  }

  const layout = () => mapLayout(app.stage.width, app.stage.height, acts.length);
  let placed = '';
  function place(L) {
    const key = `${L.w}x${L.h}`;
    if (key === placed) return;
    placed = key;
    buttons.forEach((b, i) => {
      const s = L.slots[i];
      Object.assign(b.style, {
        left: `${s.x - s.w / 2}px`,
        top: `${s.y - L.r * 1.45}px`,
        width: `${s.w}px`,
        height: `${L.r * 3.3 + 24}px`,
      });
    });
  }

  // cracks on masks you've beaten
  const crackCache = new Map();
  const cracksFor = (a) => {
    if (!a.record?.wins) return [];
    if (!crackCache.has(a.id)) {
      const n = Math.min(3, a.record.wins);
      crackCache.set(
        a.id,
        Array.from({ length: n }, (_, k) => ({ geom: makeCrack(a.id * 101 + k * 37, 0.5), grow: 1 })),
      );
    }
    return crackCache.get(a.id);
  };

  const gaze = { x: 0, y: 0 };
  let time = 0;
  // Each mask, cloth and pool of light is painted once and reused. The eyes follow your pointer in
  // small steps, and only a new step needs a new picture.
  const pics = createPictures();
  const GAZE_STEPS = 20;
  const stepped = (v) => Math.round(v * GAZE_STEPS) / GAZE_STEPS;

  return {
    update(dt) {
      time += dt;
      theatre.update(dt);
      const L = layout();
      acts.forEach((a, i) => {
        // spring for the cloth swing
        a.swayV += (-a.sway * 60 - a.swayV * 5) * dt;
        a.sway += a.swayV * dt;
        a.lift = smooth(a.lift, i === focus ? 1 : 0, dt, 14);
      });
      const s = L.slots[0];
      const gx = pointer.x === null ? 0 : clamp((pointer.x - s.x) / (L.w * 0.3), -1, 1);
      const gy = pointer.y === null ? 0.3 : clamp((pointer.y - s.y) / (L.h * 0.3), -1, 1);
      gaze.x = smooth(gaze.x, gx, dt, 8);
      gaze.y = smooth(gaze.y, gy, dt, 8);
    },
    draw(ctx) {
      const L = layout();
      place(L);
      pics.frame();
      const dpr = app.stage.dpr;
      const T = L.theatre;
      theatre.drawBack(ctx, T, dpr);

      // the rails the masks hang from
      const rows = [...new Set(L.slots.map((s) => s.y))];
      for (const y of rows) {
        const ry = y - L.r * 1.42;
        const xs = L.slots.filter((s) => s.y === y).map((s) => s.x);
        ctx.fillStyle = alpha(P.night, 0.7);
        ctx.fillRect(xs[0] - L.r * 1.3, ry - 1, xs[xs.length - 1] - xs[0] + L.r * 2.6, 3);
        ctx.fillStyle = alpha(P.boneDim, 0.35);
        ctx.fillRect(xs[0] - L.r * 1.3, ry - 1, xs[xs.length - 1] - xs[0] + L.r * 2.6, 1);
      }

      acts.forEach((a, i) => {
        const s = L.slots[i];
        const lift = a.lift * L.r * 0.08;
        const y = s.y - lift;
        if (a.status === 'open') {
          // lit: a pool of warm light on the wall behind it
          pics.draw(ctx, 'halo', '', { x: s.x, y: s.y, half: L.r * 2.4 }, (c) => {
            const halo = c.createRadialGradient(0, 0, L.r * 0.4, 0, 0, L.r * 2.4);
            halo.addColorStop(0, alpha(P.light, 0.22));
            halo.addColorStop(1, alpha(P.light, 0));
            c.fillStyle = halo;
            c.fillRect(-L.r * 2.4, -L.r * 2.4, L.r * 4.8, L.r * 4.8);
          });
          pics.draw(ctx, 'shadow', '', { x: s.x, y, half: L.r * 2 }, (c) => theatre.drawMaskShadow(c, { mask: { cx: 0, cy: 0, r: L.r } }, 0.9));
          const on = i === focus;
          const [gx, gy] = [stepped(gaze.x), stepped(gaze.y)];
          pics.draw(ctx, `act-${a.id}`, `${gx},${gy},${on}`, { x: s.x, y, half: L.r * 1.35 }, (c) =>
            drawMask(
              c,
              { cx: 0, cy: 0, r: L.r },
              {
                gazeX: gx,
                gazeY: gy,
                tilt: gx * 0.06,
                squint: on ? 0.55 : 0.3,
                smirk: on ? 0.8 : 0,
                tallies: false,
                cracks: cracksFor(a),
                look: a.level.look,
                doubt: on ? 1 : 0,
              },
              { ...P, ...maskColors(a.level) }, // its own paint, on this room's colours
            ),
          );
        } else {
          const still = Math.abs(a.sway) < 0.002;
          const cloth = (c, x, cy) => drawCoveredMask(c, x, cy, L.r, P, { sway: still ? 0 : a.sway });
          if (still) pics.draw(ctx, 'cloth', '', { x: s.x, y, half: L.r * 1.7 }, (c) => cloth(c, 0, 0));
          else cloth(ctx, s.x, y); // (it's swinging)
        }
        // the plate: a numeral, plus a word so it never relies on colour
        const ny = s.y + L.r * 1.62;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `700 ${Math.round(Math.max(13, L.r * 0.42))}px ${F.display}`;
        ctx.fillStyle = a.status === 'open' ? (i === focus ? P.brass : P.bone) : P.muted;
        ctx.fillText(ROMAN[a.id] ?? String(a.id), s.x, ny);
        const word = a.status === 'soon' ? 'SOON' : a.status === 'locked' ? 'LOCKED' : i !== focus && onlyWonWithHelp(a.record) ? 'HELPED' : null;
        if (word) {
          ctx.font = `700 ${Math.round(Math.max(9, L.r * 0.24))}px ${F.body}`;
          spacing(ctx, '0.2em');
          ctx.fillText(word, s.x + 1, ny + Math.max(13, L.r * 0.42));
          spacing(ctx, '0px');
        } else if (i === focus) {
          ctx.fillStyle = P.brass;
          ctx.fillRect(s.x - L.r * 0.5, ny + Math.max(11, L.r * 0.34), L.r, 2);
        }
      });

      theatre.drawDust(ctx, T, time);
      theatre.drawFront(ctx, T, dpr);

      // header
      drawTitleCard(
        ctx,
        { x: L.w / 2, y: L.header.y, kicker: 'BETRAY', title: 'CHOOSE A MASK', size: L.word, kickerSize: 12, color: P.bone, maxWidth: theatre.innerWidth(T) - 24, kickerAbove: true },
        P,
        F,
      );

      // what the focused mask is
      const a = acts[focus];
      const cap = L.caption.y;
      drawTitleCard(
        ctx,
        {
          x: L.w / 2,
          y: cap,
          kicker: `ACT ${ROMAN[a.id] ?? a.id}`,
          title: a.status === 'soon' ? 'COMING SOON' : a.name.toUpperCase(),
          size: L.word * 0.9,
          kickerSize: 12,
          color: a.status === 'open' ? P.bone : P.boneShade,
          maxWidth: theatre.innerWidth(T) - 24,
          kickerAbove: true,
        },
        P,
        F,
      );
      const lineSize = clamp(L.word * 0.42, 14, 18);
      ctx.font = `600 13px ${F.body}`;
      ctx.fillStyle = P.muted;
      ctx.textAlign = 'center';
      spacing(ctx, '0.14em');
      const hintY = L.h - Math.max(28, L.h * 0.05);
      const lastLineY = cap + L.word * 0.95 + lineSize * 1.6;
      if (hintY - lastLineY >= lineSize * 1.5) {
        ctx.fillText(touchFirst(L.tall) ? 'TAP A MASK TO PLAY' : '← →  CHOOSE      ENTER  PLAY      ESC  BACK', L.w / 2, hintY);
      }
      spacing(ctx, '0px');
      ctx.font = `400 ${Math.round(lineSize)}px ${F.body}`;
      ctx.fillStyle = P.boneShade;
      ctx.textAlign = 'center';
      const line1 = a.status === 'soon' ? 'This mask is still being carved.' : a.status === 'locked' ? 'Beat the act before it to uncover this one.' : a.tagline;
      ctx.fillText(line1, L.w / 2, cap + L.word * 0.95);
      if (a.status === 'open') {
        const rec = a.record;
        const text = !rec?.plays ? 'Not played yet' : `Won ${rec.wins} of ${rec.plays}${onlyWonWithHelp(rec) ? ' with help' : ''}${rec.bestLie >= a.level.rules.betrayalThreshold ? ` · best lie ${Math.round(rec.bestLie * 100)}%` : ''}`;
        ctx.font = `600 ${Math.round(lineSize * 0.85)}px ${F.body}`;
        ctx.fillStyle = P.muted;
        spacing(ctx, '0.08em');
        ctx.fillText(text.toUpperCase(), L.w / 2, cap + L.word * 0.95 + lineSize * 1.6);
        spacing(ctx, '0px');
      }
    },
    debug: () => ({ focus, acts: acts.map((a) => a.status), painted: pics.painted }),
    exit() {
      offDir();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('keydown', onKey);
      el.remove();
    },
  };
}

function spacing(ctx, v) {
  if ('letterSpacing' in ctx) ctx.letterSpacing = v;
}
