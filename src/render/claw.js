import { alpha as withAlpha } from '../theme.js';

// The Counter's porcelain claw. It hovers over the spot it guessed, then slams down.
// Drawn with talons pointing down (+y) from (x, y), rotated by `angle` to lean toward its side.
// nails: 0..1, long red nails grow over the talons (Act V, from the pin on: it hits harder).
// cuff: a jester's collar of points at the wrist (Act VIII: Comedy's claw, so you can tell them apart).

export function drawClaw(ctx, x, y, s, angle, P, { alpha = 1, spread = 1, nails = 0, cuff = false } = {}) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.lineJoin = 'round';

  // Forearm, fading out upward so it seems to come from the dark.
  const arm = ctx.createLinearGradient(0, -1.2 * s, 0, -0.55 * s);
  arm.addColorStop(0, withAlpha(P.boneShade, 0));
  arm.addColorStop(1, P.boneShade);
  ctx.fillStyle = arm;
  ctx.beginPath();
  ctx.moveTo(-0.15 * s, -1.2 * s);
  ctx.lineTo(0.15 * s, -1.2 * s);
  ctx.lineTo(0.22 * s, -0.6 * s);
  ctx.lineTo(-0.22 * s, -0.6 * s);
  ctx.closePath();
  ctx.fill();

  // Talons: four hooked blades with dark tips.
  const talons = [
    [-0.24, -0.46, -0.44, 0.0],
    [-0.08, -0.4, -0.13, 0.2],
    [0.08, -0.4, 0.13, 0.2],
    [0.24, -0.46, 0.44, 0.0],
  ];
  for (const [bx, by, tx, ty] of talons) {
    const x0 = bx * s;
    const y0 = by * s;
    const x1 = tx * s * spread;
    const y1 = ty * s;
    const half = 0.065 * s;
    ctx.beginPath();
    ctx.moveTo(x0 - half, y0);
    ctx.quadraticCurveTo(x0 - half * 1.4 + (x1 - x0) * 0.2, (y0 + y1) / 2, x1, y1);
    ctx.quadraticCurveTo(x0 + half * 0.6 + (x1 - x0) * 0.6, (y0 + y1) / 2 - 0.04 * s, x0 + half, y0);
    ctx.closePath();
    ctx.fillStyle = P.bone;
    ctx.fill();
    ctx.strokeStyle = withAlpha(P.ink, 0.6);
    ctx.lineWidth = Math.max(1, s * 0.03);
    ctx.stroke();
    // dark tip
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 + (x0 - x1) * 0.28 - half * 0.5, y1 + (y0 - y1) * 0.28);
    ctx.lineTo(x1 + (x0 - x1) * 0.28 + half * 0.5, y1 + (y0 - y1) * 0.28);
    ctx.closePath();
    ctx.fillStyle = P.ink;
    ctx.fill();
    if (nails > 0.01) drawNail(ctx, x0, y0, x1, y1, half, nails, s, P);
  }

  if (cuff) drawCuff(ctx, s, P);

  // Back of the hand (knuckles), drawn over the talon roots.
  const hand = ctx.createRadialGradient(-0.08 * s, -0.6 * s, 0, 0, -0.5 * s, 0.4 * s);
  hand.addColorStop(0, P.bone);
  hand.addColorStop(1, P.boneShade);
  ctx.fillStyle = hand;
  ctx.beginPath();
  ctx.ellipse(0, -0.52 * s, 0.32 * s, 0.2 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = withAlpha(P.ink, 0.55);
  ctx.lineWidth = Math.max(1, s * 0.03);
  ctx.stroke();

  ctx.restore();
}

// Five points fanning out behind the knuckles, a round bell on each.
function drawCuff(ctx, s, P) {
  const tips = [-1.05, -0.55, 0, 0.55, 1.05].map((a) => [Math.sin(a) * 0.46 * s, (-0.6 - Math.cos(a) * 0.34) * s]);
  ctx.beginPath();
  ctx.moveTo(-0.24 * s, -0.5 * s);
  tips.forEach(([x, y], i) => {
    ctx.lineTo(x, y);
    const next = tips[i + 1];
    if (next) ctx.lineTo(((x + next[0]) / 2) * 0.62, -0.6 * s + ((y + next[1]) / 2 + 0.6 * s) * 0.62);
  });
  ctx.lineTo(0.24 * s, -0.5 * s);
  ctx.closePath();
  ctx.fillStyle = P.bone;
  ctx.fill();
  ctx.strokeStyle = withAlpha(P.ink, 0.75);
  ctx.lineWidth = Math.max(1.25, s * 0.035);
  ctx.stroke();
  for (const [x, y] of tips) {
    ctx.beginPath();
    ctx.arc(x, y, Math.max(1.75, s * 0.055), 0, Math.PI * 2);
    ctx.fillStyle = P.ink;
    ctx.fill();
  }
}

// A long painted nail: it covers the lower half of the talon and reaches past its tip. The shape
// changes as well as the colour, and a pale edge keeps it clear of the red glow behind it.
function drawNail(ctx, x0, y0, x1, y1, half, k, s, P) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const w = half * 1.25 * k;
  const root = { x: x0 + dx * 0.55, y: y0 + dy * 0.55 };
  const tip = { x: x1 + dx * 0.3 * k, y: y1 + dy * 0.3 * k };
  ctx.beginPath();
  ctx.moveTo(root.x + nx * w, root.y + ny * w);
  ctx.quadraticCurveTo(x1 + nx * w, y1 + ny * w, tip.x, tip.y);
  ctx.quadraticCurveTo(x1 - nx * w, y1 - ny * w, root.x - nx * w, root.y - ny * w);
  ctx.quadraticCurveTo(root.x - dx * 0.08, root.y - dy * 0.08, root.x + nx * w, root.y + ny * w);
  ctx.closePath();
  ctx.fillStyle = P.blood;
  ctx.fill();
  ctx.strokeStyle = P.bone;
  ctx.lineWidth = Math.max(1.25, s * 0.022);
  ctx.stroke();
}
