// Dev-only: draws the app icons with the game's own mask.
//   const { icons } = await import('/dev/icons.js'); await icons();
// They land in docs/screens/icons/. Copy them to public/icons/ to use them.

import { drawMask } from '../src/render/mask.js';
import { paletteFor } from '../src/theme.js';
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
