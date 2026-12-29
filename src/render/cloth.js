// A mask that isn't ready yet: a velvet cloth draped over it, hanging from a hook.
// You can just make out the shape of the face underneath.
//
// drawCoveredMask(ctx, x, y, r, palette, { sway })  sway: radians, swings from the hook

import { alpha } from '../theme.js';

export function drawCoveredMask(ctx, x, y, r, P, { sway = 0 } = {}) {
  const hookY = y - 1.32 * r;
  ctx.save();
  ctx.translate(x, hookY);
  ctx.rotate(sway); // swing about the hook...
  ctx.translate(0, y - hookY); // ...then draw around the mask centre

  // the cloth
  ctx.beginPath();
  ctx.moveTo(0, -1.32 * r);
  ctx.quadraticCurveTo(0.62 * r, -1.25 * r, 0.8 * r, -0.72 * r);
  ctx.bezierCurveTo(0.94 * r, -0.2 * r, 0.92 * r, 0.6 * r, 1.04 * r, 1.22 * r);
  const waves = 5;
  for (let i = 1; i <= waves; i++) {
    const fx = 1.04 - (2.08 * i) / waves;
    const midX = fx + 1.04 / waves;
    ctx.quadraticCurveTo(midX * r, (1.22 + (i % 2 ? 0.1 : -0.04)) * r, fx * r, 1.22 * r);
  }
  ctx.bezierCurveTo(-0.92 * r, 0.6 * r, -0.94 * r, -0.2 * r, -0.8 * r, -0.72 * r);
  ctx.quadraticCurveTo(-0.62 * r, -1.25 * r, 0, -1.32 * r);
  ctx.closePath();

  const folds = ctx.createLinearGradient(-1.05 * r, 0, 1.05 * r, 0);
  folds.addColorStop(0, P.velvetDark);
  folds.addColorStop(0.18, P.velvet);
  folds.addColorStop(0.3, P.velvetDark);
  folds.addColorStop(0.46, P.velvetLight);
  folds.addColorStop(0.6, P.velvet);
  folds.addColorStop(0.74, P.velvetDark);
  folds.addColorStop(0.86, P.velvet);
  folds.addColorStop(1, P.velvetDark);
  ctx.fillStyle = folds;
  ctx.fill();
  // a faint rim of stage light along the top, so it reads against the back curtain
  ctx.strokeStyle = alpha(P.light, 0.16);
  ctx.lineWidth = Math.max(1, r * 0.03);
  ctx.stroke();

  ctx.save();
  ctx.clip();
  // the face shape pushing up under the cloth
  const bump = ctx.createRadialGradient(-0.15 * r, -0.45 * r, 0, 0, -0.2 * r, 0.9 * r);
  bump.addColorStop(0, alpha(P.velvetLight, 0.55));
  bump.addColorStop(1, alpha(P.velvetLight, 0));
  ctx.fillStyle = bump;
  ctx.fillRect(-1.1 * r, -1.4 * r, 2.2 * r, 2.8 * r);
  // hanging folds
  ctx.strokeStyle = alpha(P.night, 0.45);
  ctx.lineWidth = Math.max(1, r * 0.035);
  for (const f of [-0.55, -0.2, 0.25, 0.6]) {
    ctx.beginPath();
    ctx.moveTo(f * 0.5 * r, -0.35 * r);
    ctx.quadraticCurveTo(f * 1.05 * r, 0.4 * r, f * 1.15 * r, 1.3 * r);
    ctx.stroke();
  }
  // darker toward the hem, out of the light
  const shade = ctx.createLinearGradient(0, -1.3 * r, 0, 1.3 * r);
  shade.addColorStop(0, alpha(P.night, 0.05));
  shade.addColorStop(1, alpha(P.night, 0.5));
  ctx.fillStyle = shade;
  ctx.fillRect(-1.1 * r, -1.4 * r, 2.2 * r, 2.8 * r);
  ctx.restore();

  ctx.restore();

  // the hook
  ctx.fillStyle = P.boneDim;
  ctx.beginPath();
  ctx.arc(x, hookY - 0.02 * r, Math.max(1.5, r * 0.05), 0, Math.PI * 2);
  ctx.fill();
}
