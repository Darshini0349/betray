// You: a small bone-white figure standing on the stage floor.
// (x, y) is the body centre; size is roughly its height.

// dark: your reflection, the black figure of Act X (a pale edge keeps it clear of the black stage)
// tint: colour to flash toward when hurt (dull for READ, blood for a heavy hit), hurt: 0..1
export function drawPlayer(ctx, x, y, size, P, { hurt = 0, tint, sx = 1, sy = 1, lean = 0, ghost = false, dark = false } = {}) {
  const s = size;
  ctx.save();
  ctx.translate(x, y + s * 0.55); // feet
  ctx.scale(sx, sy);
  ctx.rotate(lean);

  // body (a cloak)
  ctx.fillStyle = hurt > 0.3 && tint ? tint : dark ? (ghost ? P.boneDim : P.night) : P.bone;
  ctx.strokeStyle = P.bone;
  ctx.lineWidth = Math.max(1.5, 0.055 * s);
  if (ghost) {
    ctx.beginPath();
    ctx.ellipse(0, -0.5 * s, 0.3 * s, 0.6 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  ctx.beginPath();
  ctx.moveTo(-0.36 * s, 0);
  ctx.quadraticCurveTo(-0.3 * s, -0.62 * s, 0, -0.78 * s);
  ctx.quadraticCurveTo(0.3 * s, -0.62 * s, 0.36 * s, 0);
  ctx.quadraticCurveTo(0, 0.08 * s, -0.36 * s, 0);
  ctx.closePath();
  if (dark) ctx.stroke();
  ctx.fill();

  // head
  ctx.beginPath();
  ctx.arc(0, -0.96 * s, 0.24 * s, 0, Math.PI * 2);
  if (dark) ctx.stroke();
  ctx.fill();

  // eyes
  ctx.fillStyle = dark ? P.bone : P.ink;
  ctx.beginPath();
  ctx.ellipse(-0.08 * s, -0.98 * s, 0.035 * s, 0.05 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(0.08 * s, -0.98 * s, 0.035 * s, 0.05 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
