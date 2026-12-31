// The scenes between the acts: a few seconds each, and any key or tap skips them.
//   after Act I     its mask is cracked. It tears itself off the stage and runs: Act II
//   after Act II    you both fall through a glass roof. Its mask comes off: Act III
//   after Act III   you put on the mask. THE END
// FIGHT REPORT in the corner opens the report of the fight you just won. The scene waits for it.

import { createTheatre } from '../render/theatre.js';
import { drawMask, makeCrack, drawYourFace } from '../render/mask.js';
import { drawPlayer } from '../render/player.js';
import { drawTitleCard } from '../render/hud.js';
import { createEffects } from '../render/effects.js';
import { endingLayout } from '../ui/endingScreen.js';
import { paletteFor, theme, alpha } from '../theme.js';
import { getAct } from './acts.js';
import { openReport } from './reportCard.js';
import { clamp01, crackSeed } from './shared.js';

const easeIO = (t) => t * t * (3 - 2 * t);
const part = (t, a, b) => clamp01((t - a) / (b - a));

const SCENES = {
  1: { act: 1, dur: 5.2, lines: [[0.2, '“You… lied to me.”'], [2.5, 'It runs. Out of the theatre, over the roofs.'], [3.9, 'Follow it.']], next: ['act', { act: 2 }] },
  2: { act: 3, dur: 6, lines: [[0.2, 'You leap. You both fall.'], [2.1, 'Its mask comes off.'], [3.7, 'It has your face.']], next: ['act', { act: 3 }] },
  3: { act: 1, dur: 7.4, lines: [[1.3, 'The mirrors are empty now.'], [3.4, 'Somebody has to wear it.']], next: ['final', {}] },
};

export function createStoryScreen(app, { after }) {
  const scene = SCENES[after];
  const P = paletteFor(getAct(scene.act));
  const F = theme.font;
  const theatre = createTheatre(P, { reducedMotion: app.reducedMotion });
  const fx = createEffects({ reducedMotion: app.reducedMotion, shakeOn: () => app.save.data.shake });
  const cracks = [1, 2, 3, 4].map((n) => ({ geom: makeCrack(crackSeed(n), 0.75), grow: 1 }));
  let time = 0;
  let left = false;
  const done = new Set();

  const said = document.createElement('p');
  said.className = 'sr-only';
  said.setAttribute('role', 'status');
  app.ui.appendChild(said);

  function leave() {
    if (left) return;
    left = true;
    app.go(...scene.next);
  }
  const skip = () => time > 0.5 && !card && document.activeElement !== report && leave(); // (not the last key of the act)

  let card = null;
  const report = document.createElement('button');
  report.type = 'button';
  report.className = 'btn-ghost corner-btn story-report';
  report.textContent = 'FIGHT REPORT';
  report.hidden = !app.lastFight;
  report.addEventListener('click', () => {
    if (left) return;
    app.audio.play('click');
    card = openReport(app, {
      onClose() {
        card = null;
        report.blur(); // the next key goes on with the story
      },
    });
  });
  app.ui.appendChild(report);
  const offAny = app.input.onAny(skip);
  const onKey = (e) => {
    if (!e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey && e.code !== 'Tab') skip();
  };
  window.addEventListener('keydown', onKey);

  const once = (when, fn) => {
    if (time < when || done.has(when)) return;
    done.add(when);
    fn();
  };

  const L = () => endingLayout(app.stage.width, app.stage.height);
  const big = (l) => ({ cx: l.w / 2, cy: l.h * 0.4, r: Math.min(l.h * 0.22, l.w * 0.34) });

  function escape(ctx, l) {
    theatre.drawBack(ctx, l, app.stage.dpr);
    const m = big(l);
    const shake = app.reducedMotion() ? 0 : Math.sin(time * 48) * 0.014 * m.r * (time < 2.2 ? 1 : 0);
    const go = easeIO(part(time, 2.2, 3.1));
    const calm = app.reducedMotion();
    if (go < 1) {
      ctx.save();
      if (calm) ctx.globalAlpha = 1 - go;
      const x = m.cx + shake + (calm ? 0 : go * go * l.w * 0.75);
      const y = m.cy - (calm ? 0 : Math.sin(go * Math.PI * 0.6) * l.h * 0.35);
      drawMask(ctx, { cx: x, cy: y, r: m.r * (1 - 0.45 * go) }, { look: 'porcelain-mask', tallies: false, cracks, shock: time < 2 ? 0.8 : 0.3, squint: 0, gazeY: 0.5, gazeX: go > 0 ? 0.9 : 0, tilt: go * 0.6 }, P);
      ctx.restore();
    }
    drawPlayer(ctx, l.w / 2 + (calm ? 0 : easeIO(part(time, 4.1, 5.2)) * l.w * 0.5), l.body.y + l.size * 0.2, l.size * 0.62, P, { lean: part(time, 4, 4.3) * 0.2 });
    theatre.drawDust(ctx, l, time);
    theatre.drawFront(ctx, l, app.stage.dpr);
  }

  function fall(ctx, l) {
    const calm = app.reducedMotion();
    const g = ctx.createLinearGradient(0, 0, 0, l.h);
    g.addColorStop(0, '#0a1530');
    g.addColorStop(0.5, P.bg);
    g.addColorStop(1, P.night);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, l.w, l.h);
    const m = big(l);
    // broken glass rushes up past you
    ctx.fillStyle = alpha(P.light, 0.5);
    for (let i = 0; i < 46; i++) {
      const speed = 0.35 + ((i * 7) % 10) / 9;
      const y = l.h * (1.1 - ((i * 0.618 + (calm ? 0 : time * speed)) % 1.2));
      const x = ((i * 0.4142) % 1) * l.w;
      const r = 4 + ((i * 13) % 10);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + r, y + r * 0.4);
      ctx.lineTo(x + r * 0.3, y + r * 1.5);
      ctx.fill();
    }
    const off = easeIO(part(time, 2.1, 3.3));
    drawYourFace(ctx, { cx: m.cx, cy: m.cy, r: m.r }, P, part(time, 2.2, 3));
    if (off < 1) {
      if (time < 2.1) drawMask(ctx, { cx: m.cx, cy: m.cy + (calm ? 0 : Math.sin(time * 3) * m.r * 0.08), r: m.r }, { look: 'porcelain-mask', tallies: false, cracks, shock: 0.8, squint: 0, tilt: calm ? 0 : time * 0.16 }, P);
      else drawMask(ctx, m, { look: 'porcelain-mask', tallies: false, cracks, shock: 1, squint: 0, tilt: 0.3, split: off }, P);
    }
    if (time > 3.7) {
      // the eyes turn red
      const k = part(time, 3.7, 4.2);
      ctx.fillStyle = alpha(P.blood, k);
      ctx.beginPath();
      const cy = m.cy - 0.21 * m.r;
      ctx.ellipse(m.cx - 0.21 * m.r, cy, 0.09 * m.r, 0.13 * m.r, 0, 0, Math.PI * 2);
      ctx.ellipse(m.cx + 0.21 * m.r, cy, 0.09 * m.r, 0.13 * m.r, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function ending(ctx, l) {
    const calm = app.reducedMotion();
    theatre.drawBack(ctx, l, app.stage.dpr);
    const down = easeIO(part(time, 2.6, 4));
    const worn = time - 4;
    const nod = calm || worn < 0 ? 0 : 0.07 * Math.exp(-worn * 6) * Math.sin(worn * 26);
    drawPlayer(ctx, l.body.x, l.body.y, l.size, P, { sy: 1 - Math.max(0, nod) * 0.6, sx: 1 + Math.max(0, nod) * 0.4 });
    if (down > 0) {
      const from = -l.head.r * 1.3;
      const wake = easeIO(part(time, 4.15, 4.7));
      ctx.save();
      if (calm) ctx.globalAlpha = down;
      drawMask(ctx, { cx: l.head.cx, cy: calm ? l.head.cy : from + (l.head.cy - from) * down, r: l.head.r }, { look: 'porcelain-mask', tallies: false, cracks, squint: 1 - 0.55 * wake, smirk: wake * 0.9, tilt: (calm ? 0 : 0.16 * Math.sin(down * Math.PI * 3) * (1 - down)) + nod + 0.05 * wake, gazeY: 0.4 * (1 - wake) }, P);
      ctx.restore();
    }
    theatre.drawDust(ctx, l, time);
    const dark = 1 - part(time, 0.5, 1.2);
    if (dark > 0) {
      ctx.fillStyle = alpha(P.night, dark);
      ctx.fillRect(0, 0, l.w, l.h);
    }
    theatre.drawFront(ctx, l, app.stage.dpr);
    const title = easeIO(part(time, 4.9, 5.4));
    if (title > 0) {
      ctx.globalAlpha = title;
      drawTitleCard(ctx, { x: l.w / 2, y: l.title, kicker: 'BETRAY', title: 'THE END', size: l.word, kickerSize: Math.max(12, l.word * 0.2), color: P.bone, maxWidth: theatre.innerWidth(l) - 24 }, P, F);
      ctx.globalAlpha = 1;
    }
  }

  return {
    update(dt) {
      if (card) return;
      time += dt;
      theatre.update(dt);
      fx.update(dt);
      const l = L();
      const m = big(l);
      if (after === 1) {
        once(0.15, () => {
          app.audio.play('crackle');
          fx.shake(0.4);
        });
        once(2.2, () => {
          app.audio.play('angry');
          fx.shards(m.cx, m.cy, { count: 24, color: P.bone, speed: 340, size: 8 });
        });
        once(2.9, () => {
          app.audio.play('glass', { k: 0.6 });
          fx.shake(0.6);
        });
        once(4.1, () => app.audio.play('whoosh'));
      } else if (after === 2) {
        once(0.15, () => {
          app.audio.play('glass', { k: 1 });
          fx.shake(0.9);
        });
        once(2.1, () => {
          app.audio.play('shed');
          fx.shards(m.cx, m.cy, { count: 40, color: P.bone, speed: 420, size: 9 });
        });
        once(3.7, () => app.audio.play('heartbeat'));
        once(4.7, () => app.audio.play('heartbeat'));
      } else {
        once(0.55, () => app.audio.play('light', { on: true }));
        once(4, () => app.audio.play('clack'));
        once(4.9, () => app.audio.play('win'));
      }
      const line = scene.lines.filter(([t]) => time >= t).at(-1)?.[1] ?? '';
      if (said.textContent !== line) said.textContent = line;
      if (time >= scene.dur) leave();
    },
    draw(ctx) {
      const l = L();
      ctx.save();
      ctx.translate(fx.offset.x, fx.offset.y);
      if (after === 1) escape(ctx, l);
      else if (after === 2) fall(ctx, l);
      else ending(ctx, l);
      fx.drawWorld(ctx, l.w);
      ctx.restore();
      fx.drawScreen(ctx, l.w, l.h);
      // the words, on a dark band so they read on every picture
      const now = scene.lines.filter(([t]) => time >= t).at(-1);
      if (now && !(after === 3 && time > 4.9)) {
        const size = Math.max(17, Math.min(l.h * 0.042, l.w * 0.05));
        ctx.font = `600 ${Math.round(size)}px ${F.body}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const w = Math.min(l.w, ctx.measureText(now[1]).width + size * 2);
        const y = l.h * (after === 3 ? 0.2 : after === 1 ? 0.92 : 0.84); // clear of the figure
        ctx.globalAlpha = part(time, now[0], now[0] + 0.25);
        ctx.fillStyle = alpha(P.night, 0.82);
        ctx.fillRect(l.w / 2 - w / 2, y - size, w, size * 2);
        ctx.fillStyle = P.bone;
        ctx.fillText(now[1], l.w / 2, y + 1, l.w - 24);
        ctx.globalAlpha = 1;
      }
    },
    debug: () => ({ phase: 'story', after, time }),
    exit() {
      offAny();
      window.removeEventListener('keydown', onKey);
      said.remove();
      card?.close();
      report.remove();
    },
  };
}
