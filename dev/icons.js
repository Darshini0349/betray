// Dev-only: draws the app icons, and the picture people see when the link is sent in a chat,
// with the game's own mask and curtains.
//   const { icons, linkPicture } = await import('/dev/icons.js'); await icons(); await linkPicture();
// They land in docs/screens/icons/. Copy the icons to public/icons/ and share.jpg to public/.

import { drawMask } from '../src/render/mask.js';
import { createTheatre } from '../src/render/theatre.js';
import { drawTitleCard } from '../src/render/hud.js';
import { paletteFor, theme } from '../src/theme.js';
import { getLevel } from '../src/levels/index.js';

// size, how big the mask is (half its height), and the corner rounding (0 = a full square)
const ICONS = {
  'icon-192': { size: 192, r: 0.4, corner: 0.2 },
  'icon-512': { size: 512, r: 0.4, corner: 0.2 },
  'maskable-512': { size: 512, r: 0.33, corner: 0 }, // Android cuts this one into its own shape
  'apple-180': { size: 180, r: 0.38, corner: 0 }, // iPhone rounds the corners itself
};

export function drawIcon(size, { r, corner }) {
  const P = paletteFor(getLevel(1));
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.beginPath();
  ctx.roundRect(0, 0, size, size, size * corner);
  ctx.clip();
  const back = ctx.createRadialGradient(size / 2, size * 0.42, size * 0.1, size / 2, size / 2, size * 0.75);
  back.addColorStop(0, '#a3203a');
  back.addColorStop(0.55, P.velvet);
  back.addColorStop(1, P.night);
  ctx.fillStyle = back;
  ctx.fillRect(0, 0, size, size);
  drawMask(ctx, { cx: size / 2, cy: size / 2, r: size * r }, { gazeX: 0.75, gazeY: 0, squint: 0.35, smirk: 1, tilt: 0.05, tallies: false }, P);
  return canvas;
}

export async function icons() {
  for (const [name, o] of Object.entries(ICONS)) {
    const blob = await new Promise((done) => drawIcon(o.size, o).toBlob(done, 'image/png'));
    await fetch(`/__shot?name=icons/${name}`, { method: 'POST', body: blob });
  }
  return Object.keys(ICONS);
}

// 1200 x 630 is the size chat apps want. Everything important sits in the middle square,
// because some of them cut the sides off.
export async function linkPicture() {
  const [w, h] = [1200, 630];
  await Promise.all(['900 32px Cinzel', '700 32px Cinzel', '700 16px Inter'].map((f) => document.fonts.load(f)));
  const P = paletteFor(getLevel(1));
  const theatre = createTheatre(P, { reducedMotion: () => true });
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const r = 180;
  const L = { w, h, tall: false, mask: { cx: w / 2, cy: 46 + r, r }, arena: { cx: w / 2, cy: 640, step: 64 }, beamHalf: r * 1.6 };
  theatre.drawBack(ctx, L, 1);
  theatre.drawMaskShadow(ctx, L, 1);
  drawMask(ctx, L.mask, { gazeX: 0.75, gazeY: 0, squint: 0.35, smirk: 1, tilt: 0.05, tallies: false }, P);
  theatre.drawFront(ctx, L, 1);
  drawTitleCard(ctx, { x: w / 2, y: 468, kicker: 'IT LEARNS YOU · LIE TO IT', title: 'BETRAY', size: 122, kickerSize: 23, color: P.bone, maxWidth: 640 }, P, theme.font);
  const blob = await new Promise((done) => canvas.toBlob(done, 'image/jpeg', 0.88));
  await fetch('/__shot?name=icons/share', { method: 'POST', body: blob, headers: { 'content-type': 'image/jpeg' } });
  return blob.size;
}
