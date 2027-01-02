// What every act shows on top of its stage: both bars, the strength of your next lie, the live
// help, and the big words when something changes.

import { theme, alpha } from '../theme.js';
import { drawBar, drawTitleCard } from '../render/hud.js';
import { POT_MAX } from './shared.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));

// Where the pot goes: under the stage on a phone, bottom right on a computer.
export function potSpot(L) {
  if (L.tall) return { x: L.w / 2, y: L.h * 0.905, size: Math.min(34, L.w * 0.085) };
  const size = Math.max(20, Math.min(34, L.h * 0.042));
  return { x: Math.min(L.w - size * 4.2, L.playerBar.x + L.playerBar.width / 2 + size * 4.6), y: L.playerBar.y - size * 0.35, size };
}

export function drawBars(ctx, L, s, shown, P, beat = 1) {
  drawBar(ctx, L.bossBar, s.boss / 100, shown.boss / 100, P.bone, P, 'mask');
  drawBar(ctx, L.playerBar, s.you / 100, shown.you / 100, s.you < 30 ? P.blood : P.boneShade, P, 'you', beat);
}

// "LIE ×3" over five diamonds. twice: the DOUBLE LIE is on.
export function drawPot(ctx, L, pot, pulse, P, twice = false) {
  const { x, y, size } = potSpot(L);
  const F = theme.font;
  const k = 1 + 0.45 * pulse;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.font = `900 ${Math.round(size * k)}px ${F.display}`;
  const text = twice ? `LIE ×${pot} ×2` : `LIE ×${pot}`;
  ctx.strokeStyle = P.night;
  ctx.lineWidth = size * 0.22;
  ctx.strokeText(text, x, y - size * 0.35);
  ctx.fillStyle = pot > 1 || twice ? P.brass : P.boneShade;
  ctx.fillText(text, x, y - size * 0.35);
  const gap = size * 0.55;
  const d = size * 0.17;
  for (let i = 0; i < POT_MAX; i++) {
    const px = x + (i - (POT_MAX - 1) / 2) * gap;
    const py = y + size * 0.5;
    ctx.beginPath();
    ctx.moveTo(px, py - d);
    ctx.lineTo(px + d, py);
    ctx.lineTo(px, py + d);
    ctx.lineTo(px - d, py);
    ctx.closePath();
    ctx.fillStyle = i < pot ? (pot > 1 ? P.brass : P.boneShade) : P.night;
    ctx.fill();
    ctx.strokeStyle = i < pot ? P.night : alpha(P.bone, 0.45);
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }
  ctx.restore();
}

// The live help: dark strip, bone letters, so it reads on any stage. Wraps to two lines if needed.
export function drawHelp(ctx, L, text, loud, P, y = L.hint.y) {
  if (!text) return;
  const F = theme.font;
  let size = Math.max(16, L.hint.size) * (loud ? 1.12 : 1);
  const max = L.w - 36;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const set = () => (ctx.font = `700 ${Math.round(size)}px ${F.body}`);
  set();
  let lines = [text];
  while (ctx.measureText(text).width > max && size > 14) {
    size -= 1; // one line is easier to read than two
    set();
  }
  if (ctx.measureText(text).width > max) lines = halves(ctx, text);
  const wide = () => Math.max(...lines.map((l) => ctx.measureText(l).width));
  while (wide() > max && size > 12) {
    size -= 1;
    set();
  }
  const w = wide() + size * 1.4;
  const lh = size * 1.28;
  const h = lines.length * lh + size * 0.6;
  ctx.fillStyle = loud ? P.brass : alpha(P.night, 0.82);
  ctx.fillRect(L.w / 2 - w / 2, y - h / 2, w, h);
  ctx.fillStyle = loud ? P.ink : P.bone;
  lines.forEach((l, i) => ctx.fillText(l, L.w / 2, y + (i - (lines.length - 1) / 2) * lh + 1));
  ctx.restore();
}

function halves(ctx, text) {
  const words = text.split(' ');
  let best = [text];
  let least = Infinity;
  for (let i = 1; i < words.length; i++) {
    const pair = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
    const w = Math.max(...pair.map((l) => ctx.measureText(l).width));
    if (w < least) {
      least = w;
      best = pair;
    }
  }
  return best;
}

// Big words over the whole stage, while time stands still. kicker: small words above them.
export function drawBanner(ctx, L, banner, P) {
  if (!banner) return;
  const k = clamp01(banner.t / 0.14) * clamp01((banner.dur - banner.t) / 0.18);
  const tall = L.tall;
  const size = tall ? L.w * 0.105 : Math.min(L.h * 0.115, L.w * 0.075);
  const y = L.h * (tall ? 0.52 : 0.55);
  ctx.save();
  ctx.globalAlpha = k;
  // the words under it: smaller if they're too wide, and on two lines if they'd get too small to read
  let lines = banner.sub ? [banner.sub] : [];
  let s = Math.max(15, size * 0.36);
  const font = () => (ctx.font = `600 ${Math.round(s)}px ${theme.font.body}`);
  font();
  const fit = () => (s * (L.w - 32)) / Math.max(...lines.map((l) => ctx.measureText(l).width));
  if (lines.length && fit() < 14) lines = halves(ctx, banner.sub);
  if (lines.length) s = Math.min(s, Math.floor(fit()));
  const top = y - size * (banner.sub ? 1.65 : 1.1);
  const band = size * (banner.sub ? 3.3 : 2.2) + Math.max(0, lines.length - 1) * s * 1.3;
  ctx.fillStyle = alpha(P.night, 0.86);
  ctx.fillRect(0, top, L.w, band);
  ctx.fillStyle = P.brass;
  ctx.fillRect(0, top, L.w, 2);
  ctx.fillRect(0, top + band - 2, L.w, 2);
  drawTitleCard(ctx, { x: L.w / 2, y: y - (banner.sub ? size * 0.4 : 0), kicker: banner.kicker ?? '', kickerAbove: Boolean(banner.kicker), title: banner.title, size: size * (1.25 - 0.25 * clamp01(banner.t / 0.14)), kickerSize: banner.kicker ? Math.max(12, size * 0.3) : 1, color: P.bone, maxWidth: L.w - 40 }, P, theme.font);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = P.bone;
  font();
  lines.forEach((l, i) => ctx.fillText(l, L.w / 2, y + size * 0.72 + i * s * 1.3));
  ctx.restore();
}

// The edges go dark (or red): more when it's angry, more when you're nearly dead.
export function drawEdges(ctx, L, color, strength) {
  if (strength <= 0.01) return;
  const r = Math.hypot(L.w, L.h) / 2;
  const g = ctx.createRadialGradient(L.w / 2, L.h / 2, r * 0.45, L.w / 2, L.h / 2, r);
  g.addColorStop(0, alpha(color, 0));
  g.addColorStop(1, alpha(color, clamp01(strength)));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, L.w, L.h);
}

// The closing ring: gold in the last moment. The sign of Act II.
export function drawClosingRing(ctx, x, y, base, frac, golden, P) {
  const r = base * (1 + 1.5 * clamp01(frac));
  ctx.save();
  ctx.lineWidth = Math.max(2, base * 0.07);
  ctx.strokeStyle = alpha(P.bone, 0.4);
  ctx.beginPath();
  ctx.arc(x, y, base, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = golden ? P.brass : alpha(P.bone, 0.85);
  ctx.lineWidth = Math.max(3, base * (golden ? 0.2 : 0.1));
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}
