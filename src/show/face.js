// A boss's mask on a small canvas in a card. boss: from bosses.js, or null for the first one.

import { drawMask } from '../render/mask.js';
import { paletteFor } from '../theme.js';

export function drawFace(canvas, boss) {
  const size = canvas.width;
  drawMask(canvas.getContext('2d'), { cx: size / 2, cy: size / 2, r: size * 0.46 }, { look: boss?.look ?? 'porcelain-mask', tallies: false, squint: 0.35, smirk: 0.3 }, paletteFor(boss ?? {}));
}
