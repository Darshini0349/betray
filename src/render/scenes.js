// Act X: the two scenes, in words and on stage. The claw goes from its side to your hand and back, the
// figure on the floor turns over (white: you, black: your reflection), and from round 3 on the whole
// stage turns like a page, because left and right change places.
//
//   sceneWords(level, turn) -> { title, card, name, line }     (pure text, easy to test)
//   turning(v) -> 0..1     how far the figure (and the page) has turned: 1 outside a change of scene
//   drawMirror(ctx, L, k, P, broken)     the round mirror behind your reflection (broken 0..1: you won)
//   drawFeet(ctx, x, y, step, P) "it goes here": two footprints

import { theme, alpha } from '../theme.js';

const S = theme.fight;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeInOut = (t) => t * t * (3 - 2 * t);
const BREAKS = [[-2.5, 0.12], [-1.7, -0.14], [-0.8, 0.13], [0.1, -0.12], [0.9, 0.15], [1.9, -0.12], [2.8, 0.11]]; // the mirror's cracks: angle, bend
const TURNED = 0.56; // of the change: from here on the new scene stands still

export function sceneWords(level, turn) {
  const words = level.scenes?.[turn?.mirrored ? 'mirrored' : turn?.role];
  if (!words) return null;
  const { of: n, told } = turn;
  const fill = (text) =>
    text
      .replace('{lies}', n === 1 ? 'ONE LIE' : `${['', '', 'TWO', 'THREE'][n] ?? n} LIES`)
      .replace('lie {k} of {n}', n === 1 ? 'lie' : `lie ${told + 1} of ${n}`);
  return Object.fromEntries(Object.entries(words).map(([k, text]) => [k, fill(text)]));
}

export const turning = (v) => (v.phase === 'swap' ? easeInOut(clamp01(v.phaseTime / v.phaseDur / TURNED)) : 1);

// A round mirror with a double edge and three glints, and a line down the middle where left becomes right.
export function drawMirror(ctx, L, k, P, broken = 0) {
  if (k <= 0.01) return;
  const { cx, cy, step } = L.arena;
  const w = step * S.mirror;
  const h = step * S.mirror * 0.94;
  const y = cy - step * 0.02;
  ctx.save();
  ctx.globalAlpha = k;
  ctx.beginPath();
  ctx.ellipse(cx, y, w, h, 0, 0, Math.PI * 2);
  ctx.fillStyle = alpha(P.bone, 0.055);
  ctx.fill();
  ctx.strokeStyle = alpha(P.bone, 0.7);
  ctx.lineWidth = Math.max(2, step * 0.035);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx, y, w * 0.955, h * 0.95, 0, 0, Math.PI * 2);
  ctx.strokeStyle = alpha(P.bone, 0.3);
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.setLineDash([step * 0.07, step * 0.09]);
  ctx.beginPath();
  ctx.moveTo(cx, y - h * 0.95);
  ctx.lineTo(cx, y + h * 0.95);
  ctx.strokeStyle = alpha(P.bone, 0.22);
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineCap = 'round';
  ctx.strokeStyle = alpha(P.bone, 0.5);
  ctx.lineWidth = Math.max(2, step * 0.03);
  for (const [x, dy, len] of [[-0.66, -0.5, 0.3], [-0.56, -0.5, 0.17], [0.62, 0.62, 0.2]]) {
    ctx.beginPath();
    ctx.moveTo(cx + x * w, y + dy * h);
    ctx.lineTo(cx + (x + len * 0.62) * w, y + (dy - len) * h);
    ctx.stroke();
  }
  if (broken > 0) {
    // cracks run from the middle to the edge, each with one bend
    ctx.strokeStyle = P.bone;
    ctx.lineJoin = 'miter';
    ctx.lineWidth = Math.max(1.5, step * 0.022);
    BREAKS.forEach(([a0, bend], i) => {
      const at = (f, a) => [cx + Math.cos(a) * w * f, y + Math.sin(a) * h * f];
      ctx.beginPath();
      ctx.moveTo(...at(0.06, a0));
      ctx.lineTo(...at(0.06 + 0.42 * Math.min(1, broken * 2), a0 + bend));
      if (broken > 0.5) ctx.lineTo(...at(0.48 + 0.5 * (broken * 2 - 1), a0 - bend * 0.4));
      if (broken > 0.8 && i % 2) {
        ctx.moveTo(...at(0.48, a0 + bend));
        ctx.lineTo(...at(0.7, a0 + bend * 3));
      }
      ctx.stroke();
    });
  }
  ctx.restore();
}

export function drawFeet(ctx, x, y, step, P) {
  ctx.fillStyle = P.bone;
  for (const side of [-1, 1]) {
    const fx = x + side * step * 0.085;
    const fy = y - side * step * 0.018;
    ctx.beginPath();
    ctx.ellipse(fx, fy - step * 0.022, step * 0.05, step * 0.036, 0, 0, Math.PI * 2);
    ctx.ellipse(fx, fy + step * 0.036, step * 0.034, step * 0.02, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}
