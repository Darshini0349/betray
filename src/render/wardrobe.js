// Act IX: the masks the Understudy wears. Draws whatever is on its face, the next mask waiting at the
// side of the stage, and the change between two masks. Every mask keeps its own cracks.
//
//   const wear = createWardrobe(level, P);
//   wear.shed(part, memory, lies);          // this mask falls now, with the tallies it had
//   wear.drawFace(ctx, v, L, pose);         // instead of drawMask(ctx, L.mask, pose, P)
//   wear.drawNext(ctx, v, L, F);            // the mask in the wings, with its name
//
// The change ('swap' in fightScreen.js), as shares of its time:
//   0 .. SHED      the old mask breaks and falls, and its own paper face shows
//   FLY .. LAND    the next mask comes over from the side
//   LAND           it's on: a wooden clack, and its name is on stage already

import { drawMask, drawYourFace } from './mask.js';
import { createPictures } from './pictures.js';
import { alpha, maskColors } from '../theme.js';

const SHED = 0.34;
const FLY = 0.3;
export const LAND = 0.56;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeInOut = (t) => t * t * (3 - 2 * t);

export function createWardrobe(level, P) {
  const parts = Object.keys(level.masks);
  const colours = Object.fromEntries(parts.map((p) => [p, { ...P, ...maskColors(level.masks[p].from) }]));
  const cracks = Object.fromEntries(parts.map((p) => [p, []]));
  const pics = createPictures();
  const look = (part) => level.masks[part].from.look;
  let fallen = null;

  // the mask on its face (the first one goes on before the first guess), and the one after it
  const worn = (v) => v.turn?.part ?? parts[0];
  const upcoming = (v) => (v.phase === 'intro' ? parts[0] : (v.turn?.next ?? null));

  const put = (ctx, m, part, pose) => drawMask(ctx, m, { ...pose, look: look(part), cracks: cracks[part] }, colours[part]);
  const paper = (ctx, m, pose) => drawMask(ctx, m, { gazeX: pose.gazeX, gazeY: pose.gazeY, tilt: pose.tilt, nod: pose.nod, look: level.look }, P);

  function drawSwap(ctx, v, L, pose) {
    const p = clamp01(v.phaseTime / v.phaseDur);
    const calm = v.reducedMotion;
    if (p < LAND) paper(ctx, L.mask, pose);
    if (fallen && p < SHED) {
      drawMask(ctx, L.mask, { ...pose, ...fallen.marks, look: look(fallen.part), cracks: cracks[fallen.part], shock: 1, split: easeInOut(clamp01(p / SHED)) }, colours[fallen.part]);
    }
    const q = easeInOut(clamp01((p - FLY) / (LAND - FLY)));
    const { next: from, mask: to } = L;
    ctx.save();
    let at = { cx: from.cx + (to.cx - from.cx) * q, cy: from.cy + (to.cy - from.cy) * q - Math.sin(Math.PI * q) * to.r * 0.25, r: from.r + (to.r - from.r) * q };
    if (calm) {
      at = to;
      ctx.globalAlpha = q;
    }
    // it lands with a small shake
    const t = Math.max(0, v.phaseTime - LAND * v.phaseDur);
    const shake = calm || p < LAND ? 0 : 0.07 * Math.exp(-t * 11) * Math.sin(t * 38);
    put(ctx, at, worn(v), { ...pose, tilt: pose.tilt + shake + (calm ? 0 : 0.35 * Math.sin(Math.PI * q)), shock: 0, smirk: 0 });
    ctx.restore();
  }

  return {
    cracks,
    colours: (part) => colours[part] ?? P,
    worn,
    shed(part, memory, lies) {
      fallen = part ? { part, marks: { memory: { ...memory }, lies: lies && { ...lies } } } : null;
    },
    drawFace(ctx, v, L, pose) {
      pics.frame();
      if (v.phase === 'intro') paper(ctx, L.mask, pose);
      else if (v.phase === 'swap') drawSwap(ctx, v, L, pose);
      else {
        if (pose.split > 0) drawYourFace(ctx, L.mask, P, clamp01(pose.split * 2.5)); // you beat it: look who it was
        put(ctx, L.mask, worn(v), pose);
      }
    },
    drawNext(ctx, v, L, F) {
      const part = upcoming(v);
      const won = v.phase === 'end' && v.state.winner === 'player';
      if (!part || won) return;
      const p = v.phase === 'swap' ? v.phaseTime / v.phaseDur : 1;
      const show = clamp01((p - LAND) / 0.2); // (the last one has just left)
      if (show <= 0) return;
      const { cx, cy, r, label } = L.next;
      ctx.save();
      ctx.globalAlpha = show;
      pics.draw(ctx, part, `${cracks[part].length}`, { x: cx, y: cy, half: r * 1.35 }, (c) => {
        put(c, { cx: 0, cy: 0, r }, part, { gazeX: 0.8, gazeY: 0.2, squint: 0.3, tallies: false });
        // not in the light yet
        c.globalCompositeOperation = 'source-atop';
        c.fillStyle = alpha(P.night, 0.3);
        c.fillRect(-r * 1.4, -r * 1.4, r * 2.8, r * 2.8);
      });
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = P.night;
      ctx.lineWidth = 4;
      ctx.font = `700 ${label}px ${F.body}`;
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0.08em';
      const name = level.masks[part].from.name.replace(/^The /, '').toUpperCase();
      for (const [text, y, color] of [['NEXT', cy - r - label * 0.85, P.boneShade], [name, cy + r + label * 0.95, P.bone]]) {
        ctx.strokeText(text, cx, y);
        ctx.fillStyle = color;
        ctx.fillText(text, cx, y);
      }
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
      ctx.restore();
    },
  };
}
