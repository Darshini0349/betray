// The theatre around the fight: a velvet back curtain, stage boards, ONE spotlight from
// above that lights the mask and pools on the floor, the mask's deep shadow, dust drifting
// in the beam, and the front curtains + top drape that frame it all.
//
//   const theatre = createTheatre(palette, { reducedMotion });
//   theatre.update(dt);
//   theatre.drawBack(ctx, layout, dpr);   // before the actors
//   theatre.drawMaskShadow(ctx, layout, opacity)
//   theatre.drawDust(ctx, layout, time);  // after the actors (dust floats in front)
//   theatre.drawFront(ctx, layout, dpr);  // curtains, last before the HUD
//
// The still parts are painted once per screen size into offscreen canvases.
// The layout needs { w, h, tall, mask: {cx, cy, r}, arena: {cx, cy, step} }; the beam lights the
// mask and pools on the floor under arena.cx. Optional: beamX (top of the beam, default the
// middle of the screen) and beamHalf (half-width at the floor, px).

import { theme, alpha } from '../theme.js';

const S = theme.stage;

export function createTheatre(P, { reducedMotion = () => false } = {}) {
  let key = '';
  let back = null;
  let front = null;
  let geo = null;
  let dust = [];

  function ensure(L, dpr) {
    const k = `${L.w}x${L.h}@${dpr}`;
    if (k === key) return;
    key = k;
    geo = geometry(L);
    back = paint(L, dpr, (ctx) => paintBack(ctx, L, geo, P));
    front = paint(L, dpr, (ctx) => paintFront(ctx, L, geo, P));
    dust = makeDust(Math.round(S.dust * (L.tall ? 0.6 : 1)));
  }

  return {
    update(dt) {
      if (reducedMotion()) return;
      for (const d of dust) {
        d.v -= d.speed * dt; // drift up through the light
        d.drift += dt;
        if (d.v < 0.02) d.v = 1;
      }
    },
    drawBack(ctx, L, dpr = 1) {
      ensure(L, dpr);
      ctx.drawImage(back, 0, 0, L.w, L.h);
    },
    drawDust(ctx, L, time = 0) {
      if (!geo) return;
      const calm = reducedMotion();
      const g = geo;
      ctx.fillStyle = P.light;
      for (const d of dust) {
        const y = g.dustTop + d.v * (g.dustBottom - g.dustTop);
        const half = beamHalf(g, y);
        const sway = calm ? 0 : Math.sin(d.drift * d.swayRate + d.phase) * d.sway;
        const x = beamX(g, y) + (d.u + sway) * half * 0.92;
        const edge = 1 - Math.min(1, (d.u + sway) ** 2);
        const twinkle = calm ? 0.8 : 0.55 + 0.45 * Math.sin(time * d.rate + d.phase);
        const fade = Math.min(1, d.v * 8, (1 - d.v) * 6);
        ctx.globalAlpha = d.a * edge * twinkle * fade;
        ctx.beginPath();
        ctx.arc(x, y, d.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    },
    // the mask's deep shadow on the back curtain (light from above: it falls low).
    // Drawn every frame so it can fade when the mask breaks.
    drawMaskShadow(ctx, L, opacity = 1) {
      if (opacity <= 0.01) return;
      const m = L.mask;
      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.translate(m.cx + m.r * 0.06, m.cy + m.r * 0.3);
      ctx.scale(1, 1.25);
      const sh = ctx.createRadialGradient(0, 0, m.r * 0.2, 0, 0, m.r * 1.25);
      sh.addColorStop(0, alpha(P.night, 0.85));
      sh.addColorStop(0.55, alpha(P.night, 0.55));
      sh.addColorStop(1, alpha(P.night, 0));
      ctx.fillStyle = sh;
      ctx.fillRect(-m.r * 1.3, -m.r * 1.3, m.r * 2.6, m.r * 2.6);
      ctx.restore();
    },
    drawFront(ctx, L, dpr = 1) {
      ensure(L, dpr);
      ctx.drawImage(front, 0, 0, L.w, L.h);
    },
    // where the curtains end (so text can avoid them)
    innerWidth: (L) => L.w - 2 * curtainWidth(L),
  };
}

// --- geometry ------------------------------------------------------------------

function curtainWidth(L) {
  return L.w * (L.tall ? S.curtainTall : L.h < 460 ? S.curtainShort : S.curtain);
}

function geometry(L) {
  const { w, h } = L;
  const step = L.arena.step;
  const cx = w / 2;
  const topX = L.beamX ?? cx;
  const bottomX = L.arena.cx;
  const apexY = -h * 0.08;
  const poolY = L.arena.cy + step * 0.25;
  const floorY = L.arena.cy - step * 1.55;
  const bottomHalf = L.beamHalf ?? Math.min(step * S.beam, w * 0.46);
  // wide enough at the mask's height to light all of it
  const f = (L.mask.cy - apexY) / (poolY - apexY);
  const topHalf = Math.max(L.mask.r * 0.35, ((L.edge ?? L.mask.r * 1.15) - bottomHalf * f) / (1 - f)); // (L.edge: two masks, Act VIII)
  return {
    cx,
    topX,
    bottomX,
    apexY,
    poolY,
    floorY,
    topHalf,
    bottomHalf,
    dustTop: Math.max(h * 0.03, L.mask.cy - L.mask.r * 1.3),
    dustBottom: floorY + step * 0.6,
  };
}

function beamHalf(g, y) {
  const f = (y - g.apexY) / (g.poolY - g.apexY);
  return g.topHalf + (g.bottomHalf - g.topHalf) * f;
}

function beamX(g, y) {
  const f = (y - g.apexY) / (g.poolY - g.apexY);
  return g.topX + (g.bottomX - g.topX) * f;
}

function makeDust(n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    out.push({
      u: Math.random() * 2 - 1,
      v: Math.random(),
      size: 0.6 + Math.random() * Math.random() * 1.6,
      a: 0.25 + Math.random() * 0.5,
      speed: 0.008 + Math.random() * 0.02,
      rate: 0.6 + Math.random() * 1.8,
      phase: Math.random() * Math.PI * 2,
      sway: 0.03 + Math.random() * 0.06,
      swayRate: 0.3 + Math.random() * 0.5,
      drift: 0,
    });
  }
  return out;
}

// a deterministic wobble so folds aren't perfectly even
const wobble = (i, salt) => {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

function paint(L, dpr, fn) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(L.w * dpr));
  c.height = Math.max(1, Math.round(L.h * dpr));
  const ctx = c.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  fn(ctx);
  return c;
}

// --- the back: curtain, floor, light, shadow -------------------------------------

function paintBack(ctx, L, g, P) {
  const { w, h } = L;

  // back curtain: oxblood with soft, uneven vertical folds
  ctx.fillStyle = P.bg;
  ctx.fillRect(0, 0, w, g.floorY);
  const n = L.tall ? 6 : 11;
  const folds = ctx.createLinearGradient(0, 0, w, 0);
  for (let i = 0; i < n; i++) {
    const a = i / n;
    const b = (i + 0.35 + wobble(i, 1) * 0.3) / n;
    folds.addColorStop(a, alpha(P.velvetDark, 0.5 + wobble(i, 2) * 0.2));
    folds.addColorStop(b, alpha(P.velvetLight, 0.08 + wobble(i, 3) * 0.08));
  }
  folds.addColorStop(1, alpha(P.velvetDark, 0.55));
  ctx.fillStyle = folds;
  ctx.fillRect(0, 0, w, g.floorY);

  // the flies above are dark
  const top = ctx.createLinearGradient(0, 0, 0, h * 0.5);
  top.addColorStop(0, alpha(P.night, 0.7));
  top.addColorStop(1, alpha(P.night, 0));
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, w, h * 0.5);

  // stage floor: boards running toward you
  const fl = ctx.createLinearGradient(0, g.floorY, 0, h);
  fl.addColorStop(0, P.floor);
  fl.addColorStop(1, P.night);
  ctx.fillStyle = fl;
  ctx.fillRect(0, g.floorY, w, h - g.floorY);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, g.floorY, w, h - g.floorY);
  ctx.clip();
  const vpY = g.floorY - h * 1.2;
  ctx.strokeStyle = alpha(P.night, 0.55);
  ctx.lineWidth = 1;
  const boards = L.tall ? 9 : 17;
  for (let i = -boards; i <= boards; i++) {
    const bx = g.cx + (i / boards) * w * 1.6;
    ctx.beginPath();
    ctx.moveTo(g.cx + (bx - g.cx) * ((g.floorY - vpY) / (h - vpY)), g.floorY);
    ctx.lineTo(bx, h);
    ctx.stroke();
  }
  ctx.restore();
  // where the curtain meets the floor
  const lip = ctx.createLinearGradient(0, g.floorY - h * 0.05, 0, g.floorY + 2);
  lip.addColorStop(0, alpha(P.night, 0));
  lip.addColorStop(1, alpha(P.night, 0.65));
  ctx.fillStyle = lip;
  ctx.fillRect(0, g.floorY - h * 0.05, w, h * 0.05 + 2);
  ctx.fillStyle = alpha(P.light, 0.05);
  ctx.fillRect(0, g.floorY + 1, w, 1);

  // the one spotlight: a soft cone (several passes = soft edges) and a pool on the floor
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  // many faint passes, each narrower: the beam is brightest in the middle and has no hard edge
  const floorAt = (g.floorY - g.apexY) / (g.poolY - g.apexY);
  const passes = 12;
  for (let i = 0; i < passes; i++) {
    const s = 1 - (i / passes) * 0.62;
    const cone = ctx.createLinearGradient(0, g.apexY, 0, g.poolY);
    cone.addColorStop(0, alpha(P.light, 0.026));
    cone.addColorStop(Math.min(0.95, floorAt), alpha(P.light, 0.013));
    cone.addColorStop(1, alpha(P.light, 0));
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(g.topX - g.topHalf * s, g.apexY);
    ctx.lineTo(g.topX + g.topHalf * s, g.apexY);
    ctx.lineTo(g.bottomX + g.bottomHalf * s, g.poolY);
    ctx.lineTo(g.bottomX - g.bottomHalf * s, g.poolY);
    ctx.closePath();
    ctx.fill();
  }
  ctx.translate(g.bottomX, g.poolY - L.arena.step * 0.3);
  ctx.scale(1, 0.36);
  const rx = g.bottomHalf * 1.15;
  const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  pool.addColorStop(0, alpha(P.light, 0.24));
  pool.addColorStop(0.5, alpha(P.light, 0.13));
  pool.addColorStop(1, alpha(P.light, 0));
  ctx.fillStyle = pool;
  ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
  ctx.restore();

  // vignette: the house is dark
  const v = ctx.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.25, w / 2, h * 0.5, Math.max(w, h) * 0.78);
  v.addColorStop(0, alpha(P.bgDeep, 0));
  v.addColorStop(1, alpha(P.bgDeep, 0.85));
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
}

// --- the front: side curtains and the top drape ------------------------------------

function paintFront(ctx, L, g, P) {
  const { w, h } = L;
  const cw = curtainWidth(L);
  for (const side of [-1, 1]) {
    ctx.save();
    if (side === 1) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    sideCurtain(ctx, cw, h, L.tall ? 3 : S.folds, P);
    ctx.restore();
  }
  valance(ctx, w, L.tall ? Math.min(h * S.valance, 48) : Math.max(44, h * S.valance), L.tall ? 3 : 5, P);
}

function sideCurtain(ctx, cw, h, folds, P) {
  // a soft shadow the curtain throws onto the stage
  const sh = ctx.createLinearGradient(cw * 0.8, 0, cw * 1.6, 0);
  sh.addColorStop(0, alpha(P.night, 0.55));
  sh.addColorStop(1, alpha(P.night, 0));
  ctx.fillStyle = sh;
  ctx.fillRect(cw * 0.8, 0, cw * 0.8, h);

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(cw * 1.02, 0);
  ctx.bezierCurveTo(cw * 0.86, h * 0.35, cw * 0.84, h * 0.7, cw * 1.12, h);
  ctx.lineTo(0, h);
  ctx.closePath();

  const gr = ctx.createLinearGradient(0, 0, cw * 1.12, 0);
  for (let i = 0; i < folds; i++) {
    const a = i / folds;
    const span = 1 / folds;
    gr.addColorStop(a, P.velvetDark);
    gr.addColorStop(a + span * (0.38 + wobble(i, 7) * 0.12), P.velvetLight);
    gr.addColorStop(a + span * 0.72, P.velvet);
  }
  gr.addColorStop(1, P.velvetDark);
  ctx.fillStyle = gr;
  ctx.fill();

  // darker at the top and bottom, out of the light
  ctx.save();
  ctx.clip();
  const v = ctx.createLinearGradient(0, 0, 0, h);
  v.addColorStop(0, alpha(P.night, 0.55));
  v.addColorStop(0.3, alpha(P.night, 0.1));
  v.addColorStop(0.75, alpha(P.night, 0.15));
  v.addColorStop(1, alpha(P.night, 0.6));
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, cw * 1.2, h);
  ctx.restore();
}

function valance(ctx, w, depth, swags, P) {
  const band = depth * 0.55;
  // shadow under the drape
  const sh = ctx.createLinearGradient(0, depth * 0.8, 0, depth * 1.6);
  sh.addColorStop(0, alpha(P.night, 0.5));
  sh.addColorStop(1, alpha(P.night, 0));
  ctx.fillStyle = sh;
  ctx.fillRect(0, depth * 0.8, w, depth * 0.8);

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w, 0);
  ctx.lineTo(w, band);
  const sw = w / swags;
  for (let i = swags - 1; i >= 0; i--) {
    const x1 = i * sw;
    const x2 = (i + 1) * sw;
    ctx.quadraticCurveTo((x1 + x2) / 2, depth * 1.28, x1, band);
  }
  ctx.closePath();
  const gr = ctx.createLinearGradient(0, 0, 0, depth);
  gr.addColorStop(0, P.velvetDark);
  gr.addColorStop(0.55, P.velvet);
  gr.addColorStop(0.85, P.velvetLight);
  gr.addColorStop(1, P.velvetDark);
  ctx.fillStyle = gr;
  ctx.fill();

  // pleats across each swag
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = alpha(P.velvetDark, 0.7);
  ctx.lineWidth = 1.5;
  for (let i = 0; i < swags; i++) {
    const x1 = i * sw;
    for (const f of [0.25, 0.5, 0.75]) {
      ctx.beginPath();
      ctx.moveTo(x1 + sw * (0.15 + f * 0.7), band * 0.2);
      ctx.quadraticCurveTo(x1 + sw * f, depth * 0.9, x1 + sw * (0.5 + (f - 0.5) * 0.4), depth * 1.05);
      ctx.stroke();
    }
  }
  ctx.restore();
}
