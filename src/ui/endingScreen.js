// The ending, after you beat Act X: about five seconds, and any key or tap skips it.
//   OUT .. ON       the light goes out, and comes back: only your small figure is left
//   DOWN .. WORN    the Counter's mask, from Act I, comes down to you, and you put it on
//   TITLE           it looks at you. THE END.
//   DONE            the poster of the fight you just won
// (With reduced motion the mask fades in where it lands.)

import { createTheatre } from '../render/theatre.js';
import { drawMask } from '../render/mask.js';
import { drawPlayer } from '../render/player.js';
import { drawTitleCard } from '../render/hud.js';
import { getLevel } from '../levels/index.js';
import { paletteFor, theme } from '../theme.js';

export const ENDING = { out: 0.35, on: 1.05, down: 1.7, worn: 2.9, title: 3.5, done: 5.8 };

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeInOut = (t) => t * t * (3 - 2 * t);
const between = (t, a, b) => clamp01((t - a) / (b - a));

export function endingLayout(w, h) {
  const tall = h > w * 1.15;
  const size = Math.min(h * 0.24, w * 0.36); // the figure
  const feet = h * (tall ? 0.7 : 0.8);
  const body = { x: w / 2, y: feet - size * 0.55 };
  const head = { cx: w / 2, cy: feet - size * 0.96, r: size * 0.33 };
  const word = Math.min(tall ? w * 0.15 : h * 0.12, 84);
  const drape = Math.max(44, h * theme.stage.valance);
  const title = drape + (head.cy - head.r - drape) * 0.48;
  return { w, h, tall, body, size, head, word, title, mask: head, arena: { cx: w / 2, cy: feet - 14, step: size * 0.55 }, beamHalf: size * 1.05 };
}

export function createEndingScreen(app, params) {
  const P = paletteFor(params.level);
  const F = theme.font;
  const theatre = createTheatre(P, { reducedMotion: app.reducedMotion });
  const first = getLevel(1);
  let time = 0;
  let left = false;
  const played = new Set();

  const said = document.createElement('p');
  said.className = 'sr-only';
  said.setAttribute('role', 'status');
  app.ui.appendChild(said);

  function leave() {
    if (left) return;
    left = true;
    app.go('result', params);
  }
  const skip = () => {
    if (time > 0.4) leave(); // (not the last key of the fight)
  };
  const offAny = app.input.onAny(skip); // taps and swipes
  const onKey = (e) => {
    if (!e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey) skip();
  };
  window.addEventListener('keydown', onKey);

  // each sound once, as its moment passes
  const at = (when, name, opts) => {
    if (time < when || played.has(when)) return;
    played.add(when);
    app.audio.play(name, opts);
  };

  return {
    update(dt) {
      time += dt;
      theatre.update(dt);
      at(ENDING.out, 'light');
      at(ENDING.on, 'light', { on: true });
      at(ENDING.worn, 'clack');
      if (time >= ENDING.title && !said.textContent) said.textContent = 'You put on the mask from Act One. The end.';
      if (time >= ENDING.done) leave();
    },
    draw(ctx) {
      const L = endingLayout(app.stage.width, app.stage.height);
      const calm = app.reducedMotion();
      theatre.drawBack(ctx, L, app.stage.dpr);

      const down = easeInOut(between(time, ENDING.down, ENDING.worn));
      const worn = time - ENDING.worn;
      const nod = calm || worn < 0 ? 0 : 0.07 * Math.exp(-worn * 6) * Math.sin(worn * 26);
      drawPlayer(ctx, L.body.x, L.body.y, L.size, P, { sy: 1 - Math.max(0, nod) * 0.6, sx: 1 + Math.max(0, nod) * 0.4 });

      if (down > 0) {
        const from = -L.head.r * 1.3; // above the stage
        const wake = easeInOut(between(time, ENDING.worn + 0.15, ENDING.title)); // it opens its eyes to you
        ctx.save();
        if (calm) ctx.globalAlpha = down;
        drawMask(
          ctx,
          { cx: L.head.cx, cy: calm ? L.head.cy : from + (L.head.cy - from) * down, r: L.head.r },
          { look: first.look, tallies: false, squint: 1 - 0.55 * wake, smirk: wake * 0.9, tilt: (calm ? 0 : 0.16 * Math.sin(down * Math.PI * 3) * (1 - down)) + nod + 0.05 * wake, gazeY: 0.4 * (1 - wake) },
          P,
        );
        ctx.restore();
      }
      theatre.drawDust(ctx, L, time);

      // the dark: down to nothing, then the light is back
      const dark = time < ENDING.on ? between(time, ENDING.out, ENDING.out + 0.12) : 1 - between(time, ENDING.on, ENDING.on + 0.35);
      if (dark > 0) {
        ctx.fillStyle = P.night;
        ctx.globalAlpha = dark;
        ctx.fillRect(0, 0, L.w, L.h);
        ctx.globalAlpha = 1;
      }
      theatre.drawFront(ctx, L, app.stage.dpr);

      const title = easeInOut(between(time, ENDING.title, ENDING.title + 0.5));
      if (title > 0) {
        ctx.globalAlpha = title;
        drawTitleCard(ctx, { x: L.w / 2, y: L.title, kicker: 'BETRAY', title: 'THE END', size: L.word, kickerSize: Math.max(12, L.word * 0.2), color: P.bone, maxWidth: theatre.innerWidth(L) - 24 }, P, F);
        ctx.globalAlpha = 1;
      }
    },
    debug: () => ({ phase: 'ending', time }),
    exit() {
      offAny();
      window.removeEventListener('keydown', onKey);
      said.remove();
    },
  };
}
