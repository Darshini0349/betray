// THE COUNTER: a huge porcelain mask. Its forehead holds four rows of scratched tally marks,
// one per direction, so you can SEE what it remembers. Eyes narrow as it gets sure.
// THE DOUBTER (pose.look 'doubter'): the same mask with one brow raised, a painted diamond
// under that eye, and an X beside a row for each time you lied that way.
// THE ACTOR ('actor'): its eyes tell you if the claw is real. Real: they look at the claw, mouth
// flat. Fake (pose.stare): wide open, straight at you, with a small smile.
// Its greasepaint is half happy (viewer's left: high brow, a round cheek) and half sad (right: a
// green wash, drooping brow, a tear). The paint keeps away from the mouth and the eyes, because
// those two tell you if the claw is real.
// THE CRITIC ('critic'): a monocle on a chain over one wide eye, a heavy painted lid over the
// other, a flat low brow and a mouth that is never impressed. A shock pops the monocle off its
// eye. The lens flashes (pose.glint) when it catches a lie it has seen.
// THE DIRECTOR ('director'): sewn together from the four masks you broke. The Counter's forehead
// (with the tallies), the Doubter's eye (raised brow, diamond), the Critic's eye (monocle) and
// the Actor's jaw, green, with its smile. The eyes tell you if the claw is real, like the Actor's.
// The seams are pale gold stitches, so they never look like the dark cracks you make.
//
// THE CONDUCTOR ('conductor'): a violin with a face. The lower half is varnished wood, with an
// f-hole on each cheek, swept brows and a curled moustache. Its eyes are closed: it listens. They
// open wide when a lie lands. One tip of the moustache lifts when it smirks. The row of your
// closed spot fades on its forehead.
//
// THE PROMPTER ('prompter'): one eye is a small clock. It runs with your ring (pose.clock), and the
// half it expects is shaded. A small mouth whispers behind a hand painted on its cheek. A lie makes
// the clock's spring pop out.
//
// THE TWINS ('tragedy' and 'comedy'): the two theatre masks, one sad, one happy. The same rose paint
// goes opposite ways: Tragedy's runs down from the eyes in tears, Comedy's curls up from them. One
// ribbon ties them together (drawTwinRibbon), like their one health bar.
// Tragedy keeps the tallies. Comedy's forehead only shows your last move (pose.last).
// 'twins' draws both in one mask's space, for the map.
//
// THE UNDERSTUDY ('understudy'): its own face is a plain paper mask with pencil guide lines, not
// finished yet. You see it on the map and for a moment between two of the masks it wears (those are
// the old ones, drawn with their own looks: src/render/wardrobe.js). drawYourFace: who is under the
// last one.
//
// drawMask(ctx, { cx, cy, r }, pose, palette)
//   pose: { gazeX, gazeY (-1..1), tilt (rad), nod (-1..1), squint (0..1), smirk (0..1),
//           memory: { left, right, up, down }, guess,
//           look ('porcelain-mask' | 'doubter' | 'actor' | 'critic' | 'director' | 'conductor' | 'prompter' | 'understudy'), lies: { left, ... } (X marks), doubt (0..1),
//           when ('early' | 'late': the half it expects, Act VII; memory then has those two rows too),
//           clock (0..1: how much of the dodge time has gone, Act VII), last (your last move: Comedy, Act VIII),
//           stare (0..1: it's faking), glint (0..1: the monocle flashes), closed ('left'...: Act VI) }
//   palette: also `paint` (greasepaint: Actor, Critic; varnish: Conductor; the hand: Prompter; tears, curls, lips and
//   ribbon: the Twins), `metal` (the monocle, the Director's thread, the Twins' eyelets) and `patchBlue`, `patchPlum`, `patchGreen` (the Director's pieces)

import { alpha } from '../theme.js';

export const TALLY_ROWS = ['left', 'right', 'up', 'down'];
const ARROW_ANGLE = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };

const clamp01 = (v) => Math.max(0, Math.min(1, v));

export function traceFace(ctx, r) {
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.bezierCurveTo(0.62 * r, -r, 0.86 * r, -0.55 * r, 0.84 * r, -0.05 * r);
  ctx.bezierCurveTo(0.82 * r, 0.45 * r, 0.45 * r, 0.92 * r, 0, r);
  ctx.bezierCurveTo(-0.45 * r, 0.92 * r, -0.82 * r, 0.45 * r, -0.84 * r, -0.05 * r);
  ctx.bezierCurveTo(-0.86 * r, -0.55 * r, -0.62 * r, -r, 0, -r);
  ctx.closePath();
}

// pose also takes: shock (0..1, eyes wide + mouth open), laugh (0..1, eyes squeezed shut and
// mouth wide open: it beat you), cracks ([{ geom, grow }]), split (0..1, the mask breaks in two
// when you win), tallies (false = a bare forehead).
export function drawMask(ctx, { cx, cy, r }, pose, P) {
  ctx.save();
  ctx.translate(cx, cy + (pose.nod ?? 0) * r);
  ctx.rotate(pose.tilt ?? 0);

  const split = pose.split ?? 0;
  if (pose.look === 'twins') {
    // Comedy a little behind, Tragedy in front
    const half = pose.cracks ? Math.ceil(pose.cracks.length / 2) : 0;
    drawMask(ctx, { cx: 0.42 * r, cy: -0.16 * r, r: 0.74 * r }, { ...pose, look: 'comedy', nod: 0, tilt: 0.12, cracks: pose.cracks?.slice(half) }, P);
    drawMask(ctx, { cx: -0.36 * r, cy: 0.14 * r, r: 0.74 * r }, { ...pose, look: 'tragedy', nod: 0, tilt: -0.1, cracks: pose.cracks?.slice(0, half) }, P);
  } else if (split <= 0) {
    drawFace(ctx, r, pose, P);
  } else {
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - split * split);
      ctx.translate(side * split * 0.5 * r, split * split * 0.9 * r);
      ctx.rotate(side * split * 0.4);
      clipHalf(ctx, r, side);
      drawFace(ctx, r, pose, P);
      ctx.restore();
    }
  }
  ctx.restore();
}

// One half of the broken mask (side -1 = the viewer's left half), drawn on its own: the
// result poster lays the two halves on the stage either side of the card.
// The half's middle is 0.42 r to that side of (cx, cy).
export function drawMaskHalf(ctx, { cx, cy, r }, side, rot, pose, P) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  clipHalf(ctx, r, side);
  drawFace(ctx, r, pose, P);
  ctx.restore();
}

// A jagged break down the middle of the face.
function clipHalf(ctx, r, side) {
  ctx.beginPath();
  ctx.moveTo(0, -1.2 * r);
  for (let i = 1; i < 10; i++) ctx.lineTo((i % 2 ? 0.07 : -0.06) * r, (-1.2 + i * 0.24) * r);
  ctx.lineTo(0, 1.2 * r);
  ctx.lineTo(side * 1.2 * r, 1.2 * r);
  ctx.lineTo(side * 1.2 * r, -1.2 * r);
  ctx.closePath();
  ctx.clip();
}

function drawFace(ctx, r, pose, P) {
  if (pose.look === 'you') {
    drawYou(ctx, r, pose, P);
    return;
  }
  traceFace(ctx, r);
  const g = ctx.createRadialGradient(-0.28 * r, -0.42 * r, r * 0.05, 0, 0, r * 1.05);
  g.addColorStop(0, P.bone);
  g.addColorStop(0.62, P.boneShade);
  g.addColorStop(1, P.boneDim);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, r * 0.014);
  ctx.strokeStyle = alpha(P.ink, 0.55);
  ctx.stroke();

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const actor = pose.look === 'actor';
  const director = pose.look === 'director';
  if (actor) drawActorPaint(ctx, r, P); // under everything: cracks break the paint too
  if (director) drawPaintLayer(ctx, r, 'director', P, (c) => drawPatches(c, r, P));
  const conductor = pose.look === 'conductor';
  if (conductor) drawVarnish(ctx, r, P);
  const prompter = pose.look === 'prompter';
  if (prompter) drawWhisperHand(ctx, r, P);
  const twin = pose.look === 'tragedy' || pose.look === 'comedy';
  if (twin) drawPaintLayer(ctx, r, pose.look, P, (c) => drawTwinPaint(c, r, pose, P));
  const paper = pose.look === 'understudy';
  if (paper) drawPaintLayer(ctx, r, 'paper', P, (c) => drawPaper(c, r, P));
  drawCracks(ctx, r, pose.cracks, P); // under the features, so tallies stay readable
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const doubter = pose.look === 'doubter';
  const critic = pose.look === 'critic';
  if (pose.last) arrow(ctx, 0, -0.52 * r, 0.17 * r, ARROW_ANGLE[pose.last], P.brass, true);
  else if (pose.tallies !== false && pose.look !== 'comedy' && !paper) drawTallies(ctx, r, pose, P);
  if (doubter && pose.tallies !== false && pose.lies) drawLieMarks(ctx, r, pose, P);
  if (doubter) {
    drawDiamond(ctx, r, P);
    drawDoubterBrows(ctx, r, pose, P);
  } else if (actor) drawActorBrows(ctx, r, pose, P);
  else if (critic) drawCriticBrows(ctx, r, pose, P);
  else if (director) {
    drawDiamond(ctx, r, P, -1, 1.35, 0.62);
    drawDirectorBrows(ctx, r, pose, P);
  } else if (conductor) drawConductorBrows(ctx, r, pose, P);
  else if (prompter) drawPrompterBrows(ctx, r, pose, P);
  else if (twin) drawTwinBrows(ctx, r, pose, P);
  else if (paper) drawPencilBrows(ctx, r, pose, P);
  else drawBrows(ctx, r, pose, P);
  drawEye(ctx, r, -1, pose, P);
  if (prompter) drawClockEye(ctx, r, pose, P);
  else drawEye(ctx, r, 1, pose, P);
  drawNose(ctx, r, P, conductor);
  drawMouth(ctx, r, pose, P);
  if (conductor) drawMoustache(ctx, r, pose, P);
  if (critic || director) drawMonocle(ctx, r, pose, P); // on top: it's glass and metal, not paint
}

// Act X: your own face, as big as a boss: the round white head of the small figure you play. It has
// no mouth. Until it smiles at you: then it's about to lie.
const HEAD = { y: -0.13, r: 0.74, edge: 0.84 }; // (edge: a mask's half width, so its cracks fit the head)
function drawYou(ctx, r, pose, P) {
  const R = HEAD.r * r;
  const stare = clamp01(pose.stare ?? 0);
  const shock = clamp01(pose.shock ?? 0);
  const laugh = clamp01(pose.laugh ?? 0);
  const smirk = clamp01(pose.smirk ?? 0);
  // the cloak, fading into the dark
  const fade = ctx.createLinearGradient(0, 0.5 * r, 0, 1.02 * r);
  fade.addColorStop(0, P.boneDim);
  fade.addColorStop(1, alpha(P.boneDim, 0));
  ctx.fillStyle = fade;
  ctx.beginPath();
  ctx.moveTo(-0.92 * r, 1.04 * r);
  ctx.quadraticCurveTo(-0.62 * r, 0.6 * r, 0, 0.42 * r);
  ctx.quadraticCurveTo(0.62 * r, 0.6 * r, 0.92 * r, 1.04 * r);
  ctx.closePath();
  ctx.fill();

  ctx.save();
  ctx.translate(0, HEAD.y * r);
  const g = ctx.createRadialGradient(-0.3 * R, -0.42 * R, R * 0.05, 0, 0, R * 1.08);
  g.addColorStop(0, P.bone);
  g.addColorStop(0.68, P.bone);
  g.addColorStop(1, P.boneShade);
  const circle = (c, size) => {
    c.beginPath();
    c.arc(0, 0, size, 0, Math.PI * 2);
  };
  circle(ctx, R);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, r * 0.014);
  ctx.strokeStyle = alpha(P.ink, 0.55);
  ctx.stroke();

  ctx.save();
  ctx.scale(HEAD.r / HEAD.edge, HEAD.r / HEAD.edge);
  drawCracks(ctx, r, pose.cracks, P, (c) => circle(c, HEAD.edge * r));
  ctx.restore();

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // The eyes slide over the face to where it looks. When it stares at you they stop in the middle
  // and open wide.
  const gx = (pose.gazeX ?? 0) * (1 - stare);
  const gy = (pose.gazeY ?? 0) * (1 - stare);
  const wide = 1 + 0.28 * stare + 0.4 * shock;
  const narrow = 1 - 0.3 * clamp01(pose.squint ?? 0) * (1 - Math.max(stare, shock));
  for (const side of [-1, 1]) {
    const x = (side * 0.34 + gx * 0.2) * R;
    const y = (-0.06 + gy * 0.17) * R;
    ctx.fillStyle = P.ink;
    ctx.strokeStyle = P.ink;
    if (laugh > 0.5) {
      ctx.lineWidth = Math.max(2, R * 0.06);
      ctx.beginPath();
      ctx.moveTo(x - 0.17 * R, y + 0.06 * R);
      ctx.quadraticCurveTo(x, y - 0.16 * R, x + 0.17 * R, y + 0.06 * R);
      ctx.stroke();
      continue;
    }
    ctx.beginPath();
    ctx.ellipse(x, y, 0.145 * R * wide, 0.21 * R * wide * narrow, 0, 0, Math.PI * 2);
    ctx.fill();
    // a point of light in each eye, on the side it looks to
    ctx.fillStyle = P.bone;
    ctx.beginPath();
    ctx.arc(x + gx * 0.065 * R, y + gy * 0.1 * R * narrow, R * (0.042 + 0.03 * stare), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = P.ink;
  ctx.strokeStyle = P.ink;
  const y = 0.42 * R;
  if (laugh > 0.25) {
    ctx.beginPath();
    ctx.moveTo(-0.34 * R, y - 0.04 * R);
    ctx.quadraticCurveTo(0, y + 0.04 * R, 0.34 * R, y - 0.04 * R);
    ctx.quadraticCurveTo(0, y + (0.1 + 0.52 * laugh) * R, -0.34 * R, y - 0.04 * R);
    ctx.closePath();
    ctx.fill();
  } else if (shock > 0.2) {
    ctx.beginPath();
    ctx.ellipse(0, y + 0.04 * R, (0.06 + 0.05 * shock) * R, (0.05 + 0.1 * shock) * R, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (stare > 0.05) {
    // the giveaway: a wide smile, with a mark at each end
    const w = (0.2 + 0.16 * stare) * R;
    ctx.lineWidth = Math.max(2, R * 0.06);
    ctx.globalAlpha *= clamp01(stare * 2);
    ctx.beginPath();
    ctx.moveTo(-w, y - 0.07 * R * stare);
    ctx.quadraticCurveTo(0, y + 0.24 * R * stare, w, y - 0.07 * R * stare);
    ctx.stroke();
    ctx.lineWidth *= 0.7;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * (w - 0.05 * R), y - 0.12 * R * stare);
      ctx.lineTo(side * (w + 0.06 * R), y - 0.03 * R * stare);
      ctx.stroke();
    }
  } else if (smirk > 0.05) {
    // it got you: half a smile
    ctx.lineWidth = Math.max(1.5, R * 0.045);
    ctx.globalAlpha *= clamp01(smirk * 2);
    ctx.beginPath();
    ctx.moveTo(-0.06 * R, y + 0.05 * R);
    ctx.quadraticCurveTo(0.14 * R, y + 0.06 * R, 0.28 * R, y - 0.1 * R * smirk);
    ctx.stroke();
  }
  ctx.restore();
}

function almond(ctx, w, h) {
  ctx.beginPath();
  ctx.moveTo(-w / 2, 0);
  ctx.quadraticCurveTo(0, -h * 1.6, w / 2, 0);
  ctx.quadraticCurveTo(0, h * 1.3, -w / 2, 0);
  ctx.closePath();
}

function drawEye(ctx, r, side, pose, P) {
  const critic = pose.look === 'critic';
  const director = pose.look === 'director';
  const lens = side > 0 && (critic || director);
  const w = (lens ? 0.31 : 0.27) * r; // the monocle makes that eye look bigger
  if ((pose.laugh ?? 0) > 0.5) {
    // laughing: eyes squeezed shut into upturned arcs
    ctx.save();
    ctx.translate(side * 0.33 * r, 0.02 * r);
    ctx.rotate(side * -0.12);
    ctx.fillStyle = alpha(P.ink, 0.16);
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.66, r * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = P.ink;
    ctx.lineWidth = Math.max(2, r * 0.034);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-w / 2, 0.035 * r);
    ctx.quadraticCurveTo(0, -0.085 * r, w / 2, 0.035 * r);
    ctx.stroke();
    ctx.restore();
    return;
  }
  const shock = clamp01(pose.shock ?? 0);
  if (pose.look === 'conductor' && shock < 0.3) {
    // listening: eyes closed, the lids curving down
    ctx.save();
    ctx.translate(side * 0.33 * r, 0.02 * r);
    ctx.rotate(side * -0.08);
    ctx.fillStyle = alpha(P.ink, 0.13);
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.62, r * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = P.ink;
    ctx.lineWidth = Math.max(2, r * 0.032);
    ctx.beginPath();
    ctx.moveTo(-w / 2, -0.01 * r);
    ctx.quadraticCurveTo(0, 0.095 * r, w / 2, -0.01 * r);
    ctx.stroke();
    ctx.restore();
    return;
  }
  // Eyes that tell you if the claw is real: they squint less, so you can always see where they look.
  const telling = pose.look === 'actor' || pose.look === 'director';
  const stare = clamp01(pose.stare ?? 0);
  const squinted = Math.max(0.02, 0.13 * (1 - (telling ? 0.45 : 0.78) * clamp01(pose.squint ?? 0)));
  // The Doubter: the eye under the raised brow opens wider, the other narrows, more so as it doubts.
  const d = clamp01(pose.doubt ?? 0);
  let lop = pose.look === 'doubter' ? (side > 0 ? 1.25 + 0.45 * d : 0.9 - 0.3 * d) : 1;
  if (critic) lop = side > 0 ? 1.45 : 0.7;
  if (director) lop = side > 0 ? 1.25 : 1.1; // both wide enough to see where they look
  const open = (squinted * lop + (0.19 - squinted * lop) * Math.max(shock, stare * 0.9)) * r;
  ctx.save();
  ctx.translate(side * 0.33 * r, 0.02 * r);
  ctx.rotate(side * (critic || lens ? -0.06 : -0.17)); // inner corners low: it's scheming

  ctx.fillStyle = alpha(P.ink, 0.16);
  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.66, open + r * 0.07, 0, 0, Math.PI * 2);
  ctx.fill();
  if (critic || lens) {
    // painted upper lids
    ctx.fillStyle = alpha((director ? P.patchPlum : P.paint) ?? P.ink, 0.6);
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.56, open * 0.8 + r * 0.055, 0, Math.PI, Math.PI * 2);
    ctx.fill();
  }

  almond(ctx, w, open);
  ctx.fillStyle = P.ink;
  ctx.fill();

  // A glowing pupil that looks where it thinks you'll go.
  ctx.save();
  ctx.clip();
  const px = (pose.gazeX ?? 0) * w * (telling ? 0.34 : 0.3);
  const py = (pose.gazeY ?? 0) * open * 0.55;
  const glow = ctx.createRadialGradient(px, py, 0, px, py, r * 0.08);
  glow.addColorStop(0, alpha(P.bone, 0.95));
  glow.addColorStop(0.35, alpha(P.bone, 0.35));
  glow.addColorStop(1, alpha(P.bone, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(-w, -r * 0.2, w * 2, r * 0.4);
  if (telling) {
    // a solid pupil: small when it looks at the claw, big and round when it looks at you
    ctx.fillStyle = P.bone;
    ctx.beginPath();
    ctx.arc(px, py - stare * open * 0.1, r * (0.032 + 0.026 * stare), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.restore();
}

// Paper, folded once each way, with the lines a painter draws before the paint: the middle, the
// eyes, the mouth, and a little shading on one cheek.
function drawPaper(ctx, r, P) {
  ctx.save();
  traceFace(ctx, r);
  ctx.clip();
  ctx.fillStyle = alpha(P.bone, 0.6); // flat, not shiny like porcelain
  ctx.fillRect(-r, -r, 2 * r, 2 * r);
  const stroke = (color, width, pts) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(0.8, width * r);
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)));
    ctx.stroke();
  };
  // the folds: a dark line with a light edge
  for (const [pts, dx, dy] of [[[[-0.42, -1], [-0.45, 1]], 0.012, 0], [[[-1, 0.36], [1, 0.33]], 0, 0.012]]) {
    stroke(alpha(P.ink, 0.2), 0.012, pts);
    stroke(alpha(P.shine, 0.8), 0.012, pts.map(([x, y]) => [x + dx, y + dy]));
  }
  // guide lines, in pencil
  ctx.setLineDash([0.06 * r, 0.045 * r]);
  const pencil = alpha(P.ink, 0.42);
  stroke(pencil, 0.013, [[0, -0.97], [0, 0.97]]);
  stroke(pencil, 0.013, [[-0.86, 0.02], [0.86, 0.02]]);
  stroke(pencil, 0.013, [[-0.42, 0.57], [0.42, 0.57]]);
  ctx.setLineDash([]);
  ctx.strokeStyle = alpha(P.ink, 0.36);
  ctx.lineWidth = Math.max(0.8, 0.012 * r);
  for (const side of [-1, 1]) {
    // rings around the eyes, drawn twice by a quick hand
    for (const k of [0, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * 0.33 * r + k * 0.012 * r, 0.02 * r, (0.225 + k * 0.02) * r, (0.17 + k * 0.012) * r, side * 0.1 + k * 0.12, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  for (let i = 0; i < 7; i++) stroke(alpha(P.ink, 0.3), 0.014, [[0.4 + i * 0.045, 0.62 - i * 0.06], [0.56 + i * 0.045, 0.4 - i * 0.06]]);
  ctx.restore();
}

// Two quick strokes for each brow.
function drawPencilBrows(ctx, r, pose, P) {
  const up = (0.03 * clamp01(pose.laugh ?? 0) + 0.05 * clamp01(pose.shock ?? 0)) * r;
  ctx.strokeStyle = alpha(P.ink, 0.6);
  ctx.lineWidth = Math.max(1.2, r * 0.016);
  for (const side of [-1, 1]) {
    for (const k of [0, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * (0.16 + 0.03 * k) * r, (-0.2 - 0.022 * k) * r - up);
      ctx.quadraticCurveTo(side * 0.34 * r, (-0.29 - 0.012 * k) * r - up, side * (0.52 - 0.02 * k) * r, (-0.21 + 0.018 * k) * r - up);
      ctx.stroke();
    }
  }
}

// Act IX, when you win: the last mask falls, and under it is the small figure you play, as big as a
// boss. It fades into the dark below the shoulders.
export function drawYourFace(ctx, { cx, cy, r }, P, k = 1) {
  if (k <= 0) return;
  ctx.save();
  ctx.globalAlpha *= k;
  ctx.translate(cx, cy - 0.16 * r);
  const fade = ctx.createLinearGradient(0, 0.4 * r, 0, 1.2 * r);
  fade.addColorStop(0, P.boneShade);
  fade.addColorStop(1, alpha(P.boneShade, 0));
  ctx.fillStyle = fade; // the cloak
  ctx.beginPath();
  ctx.moveTo(-0.86 * r, 1.3 * r);
  ctx.quadraticCurveTo(-0.6 * r, 0.62 * r, 0, 0.42 * r);
  ctx.quadraticCurveTo(0.6 * r, 0.62 * r, 0.86 * r, 1.3 * r);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = P.bone; // the head
  ctx.beginPath();
  ctx.arc(0, 0, 0.62 * r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = P.ink;
  ctx.beginPath();
  ctx.ellipse(-0.21 * r, -0.05 * r, 0.09 * r, 0.13 * r, 0, 0, Math.PI * 2);
  ctx.ellipse(0.21 * r, -0.05 * r, 0.09 * r, 0.13 * r, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBrows(ctx, r, pose, P) {
  const s = clamp01(pose.squint ?? 0);
  const up = 0.04 * clamp01(pose.laugh ?? 0); // brows jump up when it laughs
  ctx.strokeStyle = alpha(P.ink, 0.62);
  ctx.lineWidth = Math.max(1.5, r * 0.022);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 0.17 * r, (-0.13 + s * 0.035 - up) * r);
    ctx.quadraticCurveTo(side * 0.33 * r, (-0.21 + s * 0.01 - up) * r, side * 0.5 * r, (-0.17 - up) * r);
    ctx.stroke();
  }
}

// One brow low and flat, the other arched: "really?". It arches higher while it doubts.
// The arch stays clear of the tally rows above it.
function drawDoubterBrows(ctx, r, pose, P) {
  const s = clamp01(pose.squint ?? 0);
  const raise = (0.01 + 0.03 * clamp01(pose.doubt ?? 0) + 0.03 * clamp01(pose.laugh ?? 0)) * r;
  ctx.strokeStyle = alpha(P.ink, 0.66);
  ctx.lineWidth = Math.max(1.5, r * 0.024);
  ctx.beginPath(); // viewer's left: low, pulled down toward the nose
  ctx.moveTo(-0.17 * r, (-0.1 + s * 0.02) * r);
  ctx.quadraticCurveTo(-0.33 * r, (-0.15 + s * 0.01) * r, -0.5 * r, -0.15 * r);
  ctx.stroke();
  ctx.beginPath(); // viewer's right: raised
  ctx.moveTo(0.17 * r, -0.15 * r);
  ctx.quadraticCurveTo(0.3 * r, -0.3 * r - raise, 0.5 * r, -0.2 * r);
  ctx.stroke();
}

// A painted harlequin diamond under the raised brow's eye.
function drawDiamond(ctx, r, P, side = 1, k = 1, dark = 0.3) {
  const x = side * 0.33 * r;
  const y = 0.3 * r;
  ctx.fillStyle = alpha(P.ink, dark);
  ctx.beginPath();
  ctx.moveTo(x, y - 0.055 * k * r);
  ctx.lineTo(x + 0.034 * k * r, y);
  ctx.lineTo(x, y + 0.055 * k * r);
  ctx.lineTo(x - 0.034 * k * r, y);
  ctx.closePath();
  ctx.fill();
}

// The Conductor's varnish: the lower face is a violin's belly. Its top edge dips under each eye
// and has the thin double line violins have; under it some grain, and an f-hole on each cheek.
function drawVarnish(ctx, r, P) {
  const varnish = P.paint ?? P.boneDim;
  const edge = (dy) => {
    ctx.moveTo(-r, (-0.02 + dy) * r);
    ctx.bezierCurveTo(-0.78 * r, (0.2 + dy) * r, -0.5 * r, (0.21 + dy) * r, -0.3 * r, (0.18 + dy) * r);
    ctx.bezierCurveTo(-0.16 * r, (0.16 + dy) * r, -0.07 * r, (0.19 + dy) * r, 0, (0.27 + dy) * r);
    ctx.bezierCurveTo(0.07 * r, (0.19 + dy) * r, 0.16 * r, (0.16 + dy) * r, 0.3 * r, (0.18 + dy) * r);
    ctx.bezierCurveTo(0.5 * r, (0.21 + dy) * r, 0.78 * r, (0.2 + dy) * r, r, (-0.02 + dy) * r);
  };
  ctx.save();
  traceFace(ctx, r);
  ctx.clip();
  ctx.beginPath();
  edge(0);
  ctx.lineTo(r, 1.1 * r);
  ctx.lineTo(-r, 1.1 * r);
  ctx.closePath();
  ctx.fillStyle = alpha(varnish, 0.62);
  ctx.fill();
  ctx.save();
  ctx.clip();
  // the grain: a few faint lines, a little uneven
  ctx.strokeStyle = alpha(P.ink, 0.09);
  ctx.lineWidth = Math.max(1, r * 0.01);
  ctx.beginPath();
  for (let i = -6; i <= 6; i++) {
    const x = (i * 0.125 + jitter(i + 9, 2, 5) * 0.02) * r;
    ctx.moveTo(x, 0);
    ctx.quadraticCurveTo(x * 1.06, 0.5 * r, x * 0.9, 1.1 * r);
  }
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = alpha(P.ink, 0.6);
  ctx.lineWidth = Math.max(1, r * 0.014);
  ctx.beginPath();
  edge(0);
  ctx.stroke();
  ctx.strokeStyle = alpha(P.ink, 0.32);
  ctx.lineWidth = Math.max(1, r * 0.009);
  ctx.beginPath();
  edge(0.035);
  ctx.stroke();
  ctx.restore();
  for (const side of [-1, 1]) drawFHole(ctx, r, side, P);
}

// Solid and curled, with a round dot at each end, so it never looks like a crack.
function drawFHole(ctx, r, side, P) {
  ctx.save();
  ctx.translate(side * 0.47 * r, 0.385 * r);
  ctx.scale(side * r * 1.08, r * 1.08);
  ctx.rotate(0.12);
  ctx.strokeStyle = P.ink;
  ctx.fillStyle = P.ink;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(0.028, 1.4 / r);
  ctx.beginPath();
  ctx.moveTo(-0.045, -0.095);
  ctx.bezierCurveTo(-0.035, -0.16, 0.018, -0.145, 0.008, -0.065);
  ctx.bezierCurveTo(0.002, -0.02, -0.002, 0.02, -0.008, 0.065);
  ctx.bezierCurveTo(-0.018, 0.145, 0.035, 0.16, 0.045, 0.095);
  ctx.stroke();
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(s * 0.045, s * 0.092, 0.027, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.lineWidth *= 0.6;
  ctx.beginPath();
  ctx.moveTo(-0.03, 0.004);
  ctx.lineTo(0.03, -0.004);
  ctx.stroke();
  ctx.restore();
}

// Long brows, lifted: it's lost in the music. They come down a little as it gets sure.
function drawConductorBrows(ctx, r, pose, P) {
  const s = clamp01(pose.squint ?? 0);
  const up = 0.03 * Math.max(clamp01(pose.laugh ?? 0), clamp01(pose.shock ?? 0));
  ctx.fillStyle = alpha(P.ink, 0.8);
  for (const side of [-1, 1]) {
    const y = -0.03 + s * 0.02 - up;
    ctx.beginPath(); // thick near the nose, a fine point at the end, like a stroke of a baton
    ctx.moveTo(side * 0.15 * r, (-0.1 + y) * r);
    ctx.quadraticCurveTo(side * 0.32 * r, (-0.235 + y) * r, side * 0.6 * r, (-0.125 + y) * r);
    ctx.quadraticCurveTo(side * 0.33 * r, (-0.175 + y) * r, side * 0.17 * r, (-0.055 + y) * r);
    ctx.closePath();
    ctx.fill();
  }
}

// A curled moustache. The tip on the viewer's right lifts when it smirks.
function drawMoustache(ctx, r, pose, P) {
  ctx.fillStyle = P.ink;
  for (const side of [-1, 1]) {
    const lift = side > 0 ? 0.05 * clamp01(pose.smirk ?? 0) : 0;
    const up = lift + 0.025 * clamp01(pose.laugh ?? 0);
    const q = (x, y, k = 0) => [side * x * r, (y - up * k) * r];
    ctx.beginPath();
    ctx.moveTo(0, 0.425 * r);
    ctx.bezierCurveTo(...q(0.05, 0.37), ...q(0.13, 0.385), ...q(0.19, 0.44, 0.4));
    ctx.bezierCurveTo(...q(0.225, 0.47, 0.6), ...q(0.285, 0.46, 1), ...q(0.275, 0.385, 1));
    ctx.bezierCurveTo(...q(0.325, 0.47, 1), ...q(0.25, 0.525, 0.8), ...q(0.17, 0.5, 0.4));
    ctx.bezierCurveTo(...q(0.11, 0.48), ...q(0.05, 0.475), 0, 0.46 * r);
    ctx.closePath();
    ctx.fill();
  }
}

// The Prompter's hand, painted on the cheek beside its mouth: fingers up, as if it hides a whisper.
// One path in one colour, so it never looks like the claw or a crack.
function drawWhisperHand(ctx, r, P) {
  ctx.save();
  traceFace(ctx, r);
  ctx.clip();
  ctx.translate(0.425 * r, 0.64 * r);
  ctx.rotate(0.1);
  ctx.scale(r, r);
  const shape = (grow) => {
    ctx.beginPath();
    // fingers: [x at the knuckles, length, lean]
    for (const [x, len, lean] of [[-0.118, 0.27, -0.09], [-0.041, 0.33, -0.02], [0.036, 0.315, 0.05], [0.11, 0.24, 0.14]]) {
      ctx.save();
      ctx.translate(x, 0);
      ctx.rotate(lean);
      ctx.roundRect(-0.034 - grow, -len - grow, 0.068 + grow * 2, len + 0.06 + grow, 0.034 + grow);
      ctx.restore();
    }
    ctx.roundRect(-0.152 - grow, -0.06, 0.296 + grow * 2, 0.24, 0.07); // the palm
    ctx.roundRect(-0.1, 0.06, 0.2, 0.4, 0.05); // the wrist, off the jaw
  };
  ctx.fillStyle = alpha(P.ink, 0.28); // a soft dark edge
  shape(0.009);
  ctx.fill();
  ctx.fillStyle = alpha(P.paint ?? P.boneDim, 0.88); // (it's paint: the mask's shading shows through)
  shape(0);
  ctx.fill();
  // two creases in the palm
  ctx.strokeStyle = alpha(P.ink, 0.25);
  ctx.lineWidth = 0.011;
  ctx.beginPath();
  ctx.moveTo(-0.12, 0.05);
  ctx.quadraticCurveTo(-0.02, 0.0, 0.11, 0.015);
  ctx.moveTo(-0.11, 0.1);
  ctx.quadraticCurveTo(0, 0.05, 0.1, 0.1);
  ctx.stroke();
  ctx.restore();
}

// A thin calm brow, and a rounder one that sits over the clock like a lid.
function drawPrompterBrows(ctx, r, pose, P) {
  const s = clamp01(pose.squint ?? 0);
  const up = 0.035 * Math.max(clamp01(pose.laugh ?? 0), clamp01(pose.shock ?? 0));
  ctx.strokeStyle = alpha(P.ink, 0.75);
  ctx.lineWidth = Math.max(1.5, r * 0.028);
  ctx.beginPath();
  ctx.moveTo(-0.56 * r, (-0.13 - up) * r);
  ctx.quadraticCurveTo(-0.38 * r, (-0.25 + s * 0.02 - up) * r, -0.16 * r, (-0.15 + s * 0.045 - up) * r);
  ctx.moveTo(0.14 * r, (-0.2 - up) * r);
  ctx.quadraticCurveTo(0.33 * r, (-0.35 - up) * r, 0.56 * r, (-0.19 - up) * r);
  ctx.stroke();
}

// Three strokes per eye. Tragedy's run down and end in drops, Comedy's sweep up and end in curls.
// They keep clear of the tallies, the arrow and the mouth.
const TEARS = [
  [0.225, 0.12, 0.33],
  [0.355, 0.13, 0.66],
  [0.475, 0.1, 0.46],
]; // x, from y, to y
const CURLS = [
  [0.27, -0.25, 0.375, -0.485, 0.058],
  [0.41, -0.26, 0.54, -0.42, 0.052],
  [0.51, -0.16, 0.655, -0.25, 0.045],
]; // from x, y, the middle of the curl x, y, its size
const EYELET = [0.62, -0.56];

function drawTwinPaint(ctx, r, pose, P) {
  const sad = pose.look === 'tragedy';
  ctx.save();
  traceFace(ctx, r);
  ctx.clip();
  ctx.fillStyle = alpha(P.paint ?? P.ink, 0.86);
  ctx.strokeStyle = ctx.fillStyle;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side * r, r); // mask units, mirrored
    // the paint it all comes from: under the eyes, or over them
    ctx.beginPath();
    if (sad) {
      ctx.moveTo(0.13, 0.05);
      ctx.quadraticCurveTo(0.34, 0.3, 0.56, 0.02);
      ctx.quadraticCurveTo(0.34, 0.15, 0.13, 0.05);
    } else {
      ctx.moveTo(0.14, -0.03);
      ctx.quadraticCurveTo(0.35, -0.38, 0.58, -0.04);
      ctx.quadraticCurveTo(0.35, -0.2, 0.14, -0.03);
    }
    ctx.fill();
    if (sad) {
      for (const [x, from, to] of TEARS) {
        const w = 0.013;
        const drop = 0.042;
        ctx.beginPath();
        ctx.moveTo(x - w * 1.5, from);
        ctx.quadraticCurveTo(x - w, (from + to) / 2, x - w, to - 0.1);
        ctx.quadraticCurveTo(x - w, to - 0.06, x - drop, to);
        ctx.arc(x, to, drop, Math.PI, 0, true);
        ctx.quadraticCurveTo(x + w, to - 0.06, x + w, to - 0.1);
        ctx.quadraticCurveTo(x + w, (from + to) / 2, x + w * 1.5, from);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      ctx.lineWidth = Math.max(1.1 / r, 0.03);
      for (const [x, y, cx, cy, size] of CURLS) {
        // up the outside of the curl, then round and into its middle
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(cx + size * 1.1, cy + size * 2.2, cx + size, cy);
        for (let i = 1; i <= 14; i++) {
          const k = i / 14;
          const a = -k * Math.PI * 1.75;
          const q = size * (1 - 0.72 * k);
          ctx.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q);
        }
        ctx.stroke();
      }
      // round, happy cheeks
      ctx.beginPath();
      ctx.arc(0.47, 0.3, 0.1, 0, Math.PI * 2);
      ctx.fill();
    }
    // the hole for the ribbon
    ctx.beginPath();
    ctx.arc(EYELET[0], EYELET[1], 0.034, 0, Math.PI * 2);
    ctx.save();
    ctx.fillStyle = P.ink;
    ctx.fill();
    ctx.strokeStyle = P.metal ?? P.boneDim;
    ctx.lineWidth = Math.max(1 / r, 0.02);
    ctx.stroke();
    ctx.restore();
    ctx.restore();
  }
  ctx.restore();
}

// The ribbon between the two masks, with a bow in the middle. `pair`: both { cx, cy, r }, `poses`:
// theirs, so it follows them. When they break (split 0..1) it lets go and falls. sway: -1..1.
export function drawTwinRibbon(ctx, pair, poses, P, { split = 0, sway = 0 } = {}) {
  const r = pair[0].r;
  const hole = (i) => {
    const { cx, cy } = pair[i];
    const { tilt = 0, nod = 0 } = poses[i];
    const [x, y] = [(i ? -1 : 1) * EYELET[0] * r, EYELET[1] * r];
    return [cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + nod * r + x * Math.sin(tilt) + y * Math.cos(tilt)];
  };
  const [a, b] = [hole(0), hole(1)];
  const x = (a[0] + b[0]) / 2;
  const y = (a[1] + b[1]) / 2 + 0.13 * r + split * split * 1.6 * r;
  const paint = P.paint ?? P.velvetLight;
  ctx.save();
  ctx.globalAlpha = Math.max(0, 1 - split * split);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (split < 0.04) {
    for (const [width, color] of [[0.075, alpha(P.ink, 0.8)], [0.045, paint]]) {
      ctx.lineWidth = Math.max(1.5, width * r);
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.moveTo(...a);
      ctx.quadraticCurveTo((a[0] + x) / 2, y + 0.02 * r, x, y);
      ctx.quadraticCurveTo((b[0] + x) / 2, y + 0.02 * r, ...b);
      ctx.stroke();
    }
  }
  ctx.translate(x, y);
  ctx.scale(r, r);
  ctx.fillStyle = paint;
  ctx.strokeStyle = alpha(P.ink, 0.8);
  ctx.lineWidth = Math.max(1 / r, 0.018);
  const shape = (draw) => {
    ctx.beginPath();
    draw();
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };
  for (const side of [-1, 1]) {
    // a tail, cut in a V
    const end = side * 0.085 + sway * 0.03;
    shape(() => {
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(side * 0.09, 0.14, end - 0.035, 0.33);
      ctx.lineTo(end, 0.295);
      ctx.lineTo(end + 0.045, 0.34);
      ctx.quadraticCurveTo(side * 0.09 + 0.07, 0.14, 0, 0);
    });
  }
  for (const side of [-1, 1]) {
    // a loop
    shape(() => {
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(side * 0.07, -0.15, side * 0.23, -0.14, side * 0.215, -0.01);
      ctx.bezierCurveTo(side * 0.22, 0.1, side * 0.08, 0.09, 0, 0);
    });
  }
  shape(() => ctx.ellipse(0, 0, 0.042, 0.05, 0, 0, Math.PI * 2)); // the knot
  ctx.restore();
}

// Tragedy's brows climb toward the middle, Comedy's are two round arches.
function drawTwinBrows(ctx, r, pose, P) {
  const s = clamp01(pose.squint ?? 0);
  const up = 0.035 * Math.max(clamp01(pose.laugh ?? 0), clamp01(pose.shock ?? 0));
  const sad = pose.look === 'tragedy';
  ctx.strokeStyle = alpha(P.ink, 0.72);
  ctx.lineWidth = Math.max(1.5, r * 0.028);
  for (const side of [-1, 1]) {
    const q = (x, y) => [side * x * r, (y - up) * r];
    ctx.beginPath();
    if (sad) {
      ctx.moveTo(...q(0.14, -0.215 + s * 0.02));
      ctx.quadraticCurveTo(...q(0.3, -0.2), ...q(0.53, -0.085 - s * 0.01));
    } else {
      ctx.moveTo(...q(0.16, -0.13 + s * 0.02));
      ctx.quadraticCurveTo(...q(0.34, -0.31 + s * 0.02), ...q(0.53, -0.13));
    }
    ctx.stroke();
  }
}

// The clock in its eye. Like your ring it runs backwards from the top: the left half is early, the
// right half late, and the half it expects is shaded.
function drawClockEye(ctx, r, pose, P) {
  const R = 0.2 * r;
  const shock = clamp01(pose.shock ?? 0);
  const laugh = clamp01(pose.laugh ?? 0) > 0.5;
  const metal = P.metal ?? P.boneDim;
  const at = (a, d) => [Math.cos(a) * d * R, Math.sin(a) * d * R];
  ctx.save();
  ctx.translate(0.34 * r, 0.03 * r);

  ctx.fillStyle = alpha(P.ink, 0.16);
  ctx.beginPath();
  ctx.arc(0, 0, R * 1.24, 0, Math.PI * 2);
  ctx.fill();

  if (shock > 0.05) {
    // boing: a coiled spring pops out past the rim, with a little ball on its end
    const coil = Array.from({ length: 10 }, (_, k) => {
      const d = 1 + (k / 9) * 0.95 * shock;
      return at(-0.42 + (k === 0 || k === 9 ? 0 : (k % 2 ? 0.2 : -0.2) / d), d);
    });
    for (const [color, width] of [[P.ink, 0.034], [metal, 0.016]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(color === metal ? 1 : 2, r * width);
      ctx.beginPath();
      coil.forEach((q, k) => (k ? ctx.lineTo(...q) : ctx.moveTo(...q)));
      ctx.stroke();
    }
    ctx.fillStyle = P.ink;
    ctx.beginPath();
    ctx.arc(...coil[9], r * 0.03, 0, Math.PI * 2);
    ctx.fill();
  }

  // dial and rim
  ctx.fillStyle = P.bone;
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.fill();
  if (pose.when && !laugh) {
    const from = pose.when === 'early' ? Math.PI / 2 : -Math.PI / 2;
    ctx.fillStyle = alpha(P.paint ?? P.boneDim, 0.72 * (1 - shock));
    ctx.beginPath();
    ctx.arc(0, 0, R, from, from + Math.PI);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = P.ink;
  ctx.lineWidth = Math.max(3, r * 0.05);
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = metal;
  ctx.lineWidth = Math.max(1.5, r * 0.028);
  ctx.stroke();

  // ticks: twelve, or only four when it's small
  ctx.strokeStyle = alpha(P.ink, 0.8);
  ctx.lineWidth = Math.max(1, r * 0.012);
  const step = r < 70 ? 3 : 1;
  ctx.beginPath();
  for (let i = 0; i < 12; i += step) {
    const a = (i * Math.PI) / 6;
    ctx.moveTo(...at(a, 0.84));
    ctx.lineTo(...at(a, i % 3 ? 0.74 : 0.62));
  }
  ctx.stroke();

  // the hand(s). Laughing: twenty past eight, a squeezed-shut eye like the other one.
  const top = -Math.PI / 2;
  const turned = (pose.clock ?? 0.1) * Math.PI * 2;
  const hands = laugh ? [top + 2.1, top - 2.1] : [top - turned - shock * 2.2];
  ctx.strokeStyle = P.ink;
  ctx.lineWidth = Math.max(1.75, r * 0.026);
  ctx.beginPath();
  for (const a of hands) {
    ctx.moveTo(...at(a, laugh ? 0 : -0.2));
    ctx.lineTo(...at(a, 0.7));
  }
  ctx.stroke();
  ctx.fillStyle = P.ink;
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// The Actor's greasepaint: a wash over the sad half with a wavy edge, a tear, a happy cheek.
function drawActorPaint(ctx, r, P) {
  const paint = P.paint ?? P.ink;
  ctx.save();
  traceFace(ctx, r);
  ctx.clip();
  const edge = () => {
    ctx.moveTo(0.02 * r, -1.05 * r);
    ctx.bezierCurveTo(0.1 * r, -0.55 * r, -0.07 * r, -0.25 * r, 0.01 * r, 0.12 * r);
    ctx.bezierCurveTo(0.07 * r, 0.42 * r, -0.05 * r, 0.7 * r, 0, 1.05 * r);
  };
  ctx.beginPath();
  edge();
  ctx.lineTo(r, 1.05 * r);
  ctx.lineTo(r, -1.05 * r);
  ctx.closePath();
  ctx.fillStyle = alpha(paint, 0.5);
  ctx.fill();
  ctx.beginPath();
  edge();
  ctx.strokeStyle = alpha(P.ink, 0.35);
  ctx.lineWidth = Math.max(1, r * 0.012);
  ctx.stroke();

  // happy: one round painted cheek
  ctx.fillStyle = alpha(paint, 0.55);
  ctx.beginPath();
  ctx.arc(-0.44 * r, 0.31 * r, 0.085 * r, 0, Math.PI * 2);
  ctx.fill();

  // sad: a tear under the eye
  const x = 0.37 * r;
  const y = 0.34 * r;
  const w = 0.058 * r;
  ctx.beginPath();
  ctx.moveTo(x, y - 0.12 * r);
  ctx.bezierCurveTo(x + 0.02 * r, y - 0.05 * r, x + w, y - 0.02 * r, x + w, y + 0.02 * r);
  ctx.arc(x, y + 0.02 * r, w, 0, Math.PI);
  ctx.bezierCurveTo(x - w, y - 0.02 * r, x - 0.02 * r, y - 0.05 * r, x, y - 0.12 * r);
  ctx.closePath();
  ctx.fillStyle = alpha(P.ink, 0.5); // dark: a pale one looks like a pupil glancing down
  ctx.fill();
  ctx.restore();
}

// Painted brows: high and round on the happy side, drooping outward on the sad side.
// They stay clear of the tally rows above them.
function drawActorBrows(ctx, r, pose, P) {
  const s = clamp01(pose.squint ?? 0);
  const up = 0.02 * Math.max(clamp01(pose.laugh ?? 0), clamp01(pose.stare ?? 0));
  ctx.strokeStyle = alpha(P.ink, 0.72);
  ctx.lineWidth = Math.max(1.5, r * 0.03);
  ctx.beginPath();
  ctx.moveTo(-0.18 * r, (-0.13 + s * 0.015 - up) * r);
  ctx.quadraticCurveTo(-0.35 * r, (-0.29 + s * 0.01 - up) * r, -0.52 * r, (-0.13 - up) * r);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0.15 * r, (-0.2 - up) * r);
  ctx.quadraticCurveTo(0.33 * r, (-0.19 - up) * r, 0.51 * r, (-0.08 - up) * r);
  ctx.stroke();
}

// The Director's pieces. Seams are lists of points in mask units (r = 1), sampled once from
// curves, so the same points fill the pieces and place the stitches. They keep clear of the
// tallies, the eyes and the mouth; along the brows a seam hides under the brow.
const curve = (from, ...quads) => {
  const pts = [from];
  let [x0, y0] = from;
  for (const [cx, cy, x, y] of quads) {
    for (let i = 1; i <= 10; i++) {
      const t = i / 10;
      const u = 1 - t;
      pts.push([u * u * x0 + 2 * u * t * cx + t * t * x, u * u * y0 + 2 * u * t * cy + t * t * y]);
    }
    [x0, y0] = [x, y];
  }
  return pts;
};
const SEAM = {
  leftTemple: curve([-0.92, -0.42], [-0.68, -0.37, -0.5, -0.21]),
  leftBrow: curve([-0.5, -0.21], [-0.3, -0.31, -0.17, -0.16], [-0.08, -0.1, 0, -0.1]),
  rightBrow: curve([0, -0.1], [0.1, -0.11, 0.19, -0.19], [0.36, -0.275, 0.55, -0.19]),
  rightTemple: curve([0.55, -0.19], [0.7, -0.34, 0.92, -0.4]),
  nose: curve([0, -0.1], [0.03, 0.05, -0.02, 0.18], [-0.05, 0.3, 0, 0.375]),
  leftJaw: curve([-0.92, 0.27], [-0.6, 0.47, -0.32, 0.41], [-0.14, 0.37, 0, 0.375]),
  rightJaw: curve([0, 0.375], [0.16, 0.36, 0.34, 0.415], [0.62, 0.48, 0.92, 0.27]),
};
const back = (pts) => [...pts].reverse();
const PIECES = [
  ['patchBlue', 0.42, [...SEAM.leftTemple, ...SEAM.leftBrow, ...SEAM.nose, ...back(SEAM.leftJaw)]],
  ['patchPlum', 0.24, [...SEAM.rightBrow, ...SEAM.rightTemple, ...back(SEAM.rightJaw), ...back(SEAM.nose)]],
  ['patchGreen', 0.5, [...SEAM.leftJaw, ...SEAM.rightJaw, [1, 1.1], [-1, 1.1]]],
];

// Some paint never changes, and is slow to draw 60 times a second (the Director's stitches, the
// Twins' tears and curls). So each size is painted once onto its own canvas and then reused.
// name: which paint it is. paint(ctx): draws it, around (0, 0).
const paintLayers = new Map();
const LAYERS_KEPT = 14; // up to three masks on the map, the fight, the result card, and a few resizes
function drawPaintLayer(ctx, r, name, P, paint) {
  const m = ctx.getTransform();
  const scale = Math.hypot(m.a, m.b) || 1; // real pixels per unit, so it stays sharp
  const half = 1.03 * r;
  const size = Math.max(1, Math.ceil(half * 2 * scale));
  const key = [name, size, r.toFixed(2), P.paint, P.patchBlue, P.patchPlum, P.patchGreen, P.metal].join();
  let layer = paintLayers.get(key);
  if (!layer) {
    layer = document.createElement('canvas');
    layer.width = size;
    layer.height = size;
    const c = layer.getContext('2d');
    c.scale(scale, scale);
    c.translate(half, half);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    paint(c);
    if (paintLayers.size >= LAYERS_KEPT) paintLayers.delete(paintLayers.keys().next().value);
    paintLayers.set(key, layer);
  }
  ctx.drawImage(layer, -half, -half, size / scale, size / scale);
}

function drawPatches(ctx, r, P) {
  const trace = (pts) => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)));
  };
  ctx.save();
  traceFace(ctx, r);
  ctx.clip();
  for (const [color, a, pts] of PIECES) {
    trace(pts);
    ctx.closePath();
    ctx.fillStyle = alpha(P[color] ?? P.ink, a);
    ctx.fill();
  }
  // where two pieces meet: a dark line with a light edge
  const lift = 0.008 * r;
  for (const pts of Object.values(SEAM)) {
    ctx.save();
    ctx.translate(lift, lift);
    trace(pts);
    ctx.strokeStyle = alpha(P.shine, 0.45);
    ctx.lineWidth = Math.max(1, r * 0.012);
    ctx.stroke();
    ctx.restore();
    trace(pts);
    ctx.strokeStyle = alpha(P.ink, 0.5);
    ctx.lineWidth = Math.max(1, r * 0.012);
    ctx.stroke();
  }
  // the stitches (fewer on a small mask, or they run together)
  const step = r < 60 ? 0.17 : 0.095;
  for (const [name, from, to] of [['leftTemple', 0.12, 9], ['rightTemple', 0.06, 9], ['nose', 0.04, 0.14], ['leftJaw', 0.13, 9], ['rightJaw', 0.05, 9]]) {
    let next = from;
    let run = 0;
    const pts = SEAM[name];
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1];
      const [bx, by] = pts[i];
      const len = Math.hypot(bx - ax, by - ay);
      while (next <= run + len && next <= to) {
        const f = (next - run) / len;
        const wob = jitter(name.length, Math.round(next * 100), 3) * 0.25;
        // across the seam, a little crooked
        const nx = -(by - ay) / len + (wob * (bx - ax)) / len;
        const ny = (bx - ax) / len + (wob * (by - ay)) / len;
        stitch(ctx, (ax + (bx - ax) * f) * r, (ay + (by - ay) * f) * r, nx * 0.036 * r, ny * 0.036 * r, r, P);
        next += step;
      }
      run += len;
    }
  }
  ctx.restore();
}

// One stitch of dull gold thread, with a dark edge so it shows on every piece.
function stitch(ctx, x, y, dx, dy, r, P) {
  for (const [color, w] of [[alpha(P.ink, 0.75), 0.034], [P.metal ?? P.boneDim, 0.018]]) {
    ctx.beginPath();
    ctx.moveTo(x - dx, y - dy);
    ctx.lineTo(x + dx, y + dy);
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(w > 0.02 ? 2 : 1, r * w);
    ctx.stroke();
  }
}

// The Doubter's brow, raised high, and the Critic's, resting on its monocle.
function drawDirectorBrows(ctx, r, pose, P) {
  const s = clamp01(pose.squint ?? 0);
  const up = 0.02 * Math.max(clamp01(pose.laugh ?? 0), clamp01(pose.stare ?? 0));
  ctx.strokeStyle = alpha(P.ink, 0.74);
  ctx.lineWidth = Math.max(1.5, r * 0.03);
  ctx.beginPath();
  ctx.moveTo(-0.17 * r, (-0.155 + s * 0.01 - up * 0.5) * r);
  ctx.quadraticCurveTo(-0.3 * r, -0.31 * r, -0.51 * r, (-0.2 - up * 0.5) * r);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0.18 * r, -0.185 * r);
  ctx.quadraticCurveTo(0.36 * r, -0.275 * r, 0.56 * r, (-0.18 - up * 0.5) * r);
  ctx.stroke();
}

// One brow pressed flat and low, the other pushed up by the monocle under it. Both stay clear
// of the tally rows.
function drawCriticBrows(ctx, r, pose, P) {
  const s = clamp01(pose.squint ?? 0);
  const up = 0.03 * Math.max(clamp01(pose.laugh ?? 0), clamp01(pose.shock ?? 0));
  ctx.strokeStyle = alpha(P.ink, 0.74);
  ctx.lineWidth = Math.max(1.5, r * 0.032);
  ctx.beginPath();
  ctx.moveTo(-0.15 * r, (-0.09 + s * 0.015 - up) * r);
  ctx.quadraticCurveTo(-0.33 * r, (-0.135 + s * 0.01 - up) * r, -0.53 * r, (-0.12 - up) * r);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0.21 * r, -0.205 * r);
  ctx.quadraticCurveTo(0.37 * r, -0.3 * r, 0.56 * r, -0.14 * r);
  ctx.stroke();
}

// The monocle: a metal ring, faint glass, and a beaded chain that sags to its ear.
// It isn't `brass`: that colour is kept for things you must notice.
function drawMonocle(ctx, r, pose, P) {
  const metal = P.metal ?? P.boneDim;
  const shock = clamp01(pose.shock ?? 0);
  const glint = clamp01(pose.glint ?? 0);
  const R = 0.2 * r;
  const x = (0.33 + 0.05 * shock) * r;
  const y = (0.02 + 0.27 * shock) * r; // it pops off the eye and hangs on its chain

  const chain = () => {
    ctx.beginPath();
    ctx.moveTo(x + R * 0.86, y + R * 0.5);
    ctx.quadraticCurveTo(x + R * 1.25, (0.52 + 0.12 * shock) * r, 0.775 * r, 0.12 * r);
  };
  ctx.save();
  traceFace(ctx, r);
  ctx.clip();
  chain(); // its shadow, then the beads
  ctx.strokeStyle = alpha(P.ink, 0.4);
  ctx.lineWidth = Math.max(1, r * 0.012);
  ctx.stroke();
  chain();
  ctx.setLineDash([0, r * 0.042]);
  ctx.strokeStyle = metal;
  ctx.lineWidth = Math.max(1.5, r * 0.027);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(x, y);
  const ring = () => {
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, Math.PI * 2);
  };
  ctx.save();
  ring();
  ctx.clip();
  ctx.fillStyle = alpha(P.shine, 0.1 + 0.6 * glint);
  ctx.fillRect(-R, -R, R * 2, R * 2);
  // two slanted reflections low on the glass, clear of the eye
  ctx.strokeStyle = alpha(P.shine, 0.6);
  ctx.lineCap = 'butt';
  for (const [off, wide] of [[0.62, 0.13], [0.78, 0.05]]) {
    ctx.lineWidth = R * wide;
    ctx.beginPath(); // a line at 45 degrees, `off` radii from the middle, down and to the right
    ctx.moveTo((off * 0.7 - 0.6) * R, (off * 0.7 + 0.6) * R);
    ctx.lineTo((off * 0.7 + 0.35) * R, (off * 0.7 - 0.35) * R);
    ctx.stroke();
  }
  ctx.restore();
  ring();
  ctx.strokeStyle = P.ink;
  ctx.lineWidth = Math.max(2.5, r * 0.052);
  ctx.stroke();
  ctx.strokeStyle = metal;
  ctx.lineWidth = Math.max(1.5, r * 0.032);
  ctx.stroke();
  ctx.beginPath(); // light on the upper rim
  ctx.arc(0, 0, R, -2.5, -1.1);
  ctx.strokeStyle = alpha(P.shine, 0.6);
  ctx.lineWidth = Math.max(1, r * 0.012);
  ctx.stroke();
  ctx.restore();
}

// bridge: only the line down to the point of the Conductor's varnish, which is its nose
function drawNose(ctx, r, P, bridge = false) {
  ctx.strokeStyle = alpha(P.ink, 0.22);
  ctx.lineWidth = Math.max(1, r * 0.014);
  ctx.beginPath();
  ctx.moveTo(0.01 * r, 0.05 * r);
  if (bridge) ctx.lineTo(0, 0.25 * r);
  else {
    ctx.lineTo(-0.045 * r, 0.3 * r);
    ctx.lineTo(0.04 * r, 0.33 * r);
  }
  ctx.stroke();
}

function drawMouth(ctx, r, pose, P) {
  const smirk = pose.smirk ?? 0;
  const shock = pose.shock ?? 0;
  const laugh = clamp01(pose.laugh ?? 0);
  // the Twins' painted lips go around whatever shape the mouth has
  const lips = () => {
    if (pose.look !== 'tragedy' && pose.look !== 'comedy') return;
    ctx.strokeStyle = alpha(P.paint ?? P.ink, 0.86);
    ctx.lineWidth = Math.max(2, r * 0.075);
    ctx.stroke();
  };
  if (laugh > 0.25) {
    // a wide open laugh, top teeth showing
    ctx.fillStyle = P.ink;
    ctx.beginPath();
    ctx.moveTo(-0.21 * r, 0.5 * r);
    ctx.quadraticCurveTo(0, 0.535 * r, 0.21 * r, 0.5 * r);
    ctx.quadraticCurveTo(0, (0.5 + 0.34 * laugh) * r, -0.21 * r, 0.5 * r);
    ctx.closePath();
    lips();
    ctx.fill();
    ctx.fillStyle = alpha(P.bone, 0.85);
    ctx.beginPath();
    ctx.moveTo(-0.16 * r, 0.522 * r);
    ctx.quadraticCurveTo(0, 0.548 * r, 0.16 * r, 0.522 * r);
    ctx.lineTo(0.13 * r, 0.56 * r);
    ctx.quadraticCurveTo(0, 0.58 * r, -0.13 * r, 0.56 * r);
    ctx.closePath();
    ctx.fill();
    return;
  }
  if (shock > 0.25) {
    // gasp
    ctx.fillStyle = P.ink;
    ctx.beginPath();
    ctx.ellipse(0, (pose.look === 'conductor' ? 0.635 : 0.58) * r, 0.07 * r + 0.03 * r * shock, 0.035 * r + 0.06 * r * shock, 0, 0, Math.PI * 2);
    lips();
    ctx.fill();
    return;
  }
  const smile = clamp01(pose.stare ?? 0);
  if (smile > 0.05) {
    // the Actor's giveaway: both corners up
    ctx.strokeStyle = P.ink;
    ctx.lineWidth = Math.max(1.5, r * 0.028);
    ctx.beginPath();
    ctx.moveTo(-0.22 * r, (0.56 - 0.07 * smile) * r);
    ctx.quadraticCurveTo(0, (0.6 + 0.09 * smile) * r, 0.22 * r, (0.56 - 0.07 * smile) * r);
    ctx.stroke();
    return;
  }
  if (pose.look === 'tragedy' || pose.look === 'comedy') {
    // the theatre masks' mouths: open, corners right down or right up (wider when it smirks)
    const sad = pose.look === 'tragedy';
    const w = (0.23 + 0.03 * smirk) * r;
    const y = (sad ? 0.63 : 0.49) * r;
    const bow = (sad ? -1 : 1) * r;
    ctx.fillStyle = P.ink;
    ctx.beginPath();
    ctx.moveTo(-w, y);
    ctx.quadraticCurveTo(0, y + bow * 0.12, w, y);
    ctx.quadraticCurveTo(0, y + bow * (0.3 + 0.06 * smirk), -w, y);
    ctx.closePath();
    lips();
    ctx.fill();
    return;
  }
  if (pose.look === 'critic' && smirk < 0.4) {
    // small painted lips, corners down: it has seen better
    const sour = 1 - smirk / 0.4;
    const lips = () => {
      ctx.beginPath();
      ctx.moveTo(-0.14 * r, (0.565 + 0.025 * sour) * r);
      ctx.quadraticCurveTo(0, (0.585 - 0.045 * sour) * r, 0.14 * r, (0.565 + 0.025 * sour) * r);
      ctx.stroke();
    };
    ctx.strokeStyle = alpha(P.paint ?? P.ink, 0.6);
    ctx.lineWidth = Math.max(2.5, r * 0.05);
    lips();
    ctx.strokeStyle = P.ink;
    ctx.lineWidth = Math.max(1.5, r * 0.024);
    lips();
    return;
  }
  if (pose.look === 'conductor') {
    // a small mouth, a little lower, so it stays clear of the moustache (which does the smirking)
    ctx.strokeStyle = P.ink;
    ctx.lineWidth = Math.max(1.5, r * 0.024);
    ctx.beginPath();
    ctx.moveTo(-0.13 * r, (0.6 + smirk * 0.01) * r);
    ctx.quadraticCurveTo(0.02 * r * smirk, (0.625 + smirk * 0.02) * r, 0.14 * r, (0.6 - smirk * 0.055) * r);
    ctx.stroke();
    return;
  }
  if (pose.look === 'prompter' && smirk < 0.4) {
    // whispering: small pursed lips, leaning toward the hand, and two little waves of sound
    ctx.fillStyle = P.ink;
    ctx.beginPath();
    ctx.moveTo(-0.11 * r, 0.575 * r);
    ctx.quadraticCurveTo(0, 0.55 * r, 0.075 * r, 0.525 * r);
    ctx.quadraticCurveTo(0.125 * r, 0.57 * r, 0.07 * r, 0.6 * r);
    ctx.quadraticCurveTo(0, 0.592 * r, -0.11 * r, 0.575 * r);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = alpha(P.ink, 0.5);
    ctx.lineWidth = Math.max(1, r * 0.015);
    for (const [x, size] of [[0.1, 0.05], [0.115, 0.085]]) {
      ctx.beginPath();
      ctx.arc(x * r, 0.562 * r, size * r, -0.7, 0.7);
      ctx.stroke();
    }
    return;
  }
  ctx.strokeStyle = P.ink;
  ctx.lineWidth = Math.max(1.5, r * 0.022);
  ctx.beginPath();
  ctx.moveTo(-0.17 * r, 0.56 * r + smirk * 0.02 * r);
  ctx.quadraticCurveTo(0.02 * r * smirk, 0.6 * r + smirk * 0.01 * r, 0.18 * r, 0.56 * r - smirk * 0.11 * r);
  ctx.stroke();
  if (smirk > 0.4) {
    // the dimple of a smug little smirk
    ctx.beginPath();
    ctx.moveTo(0.19 * r, 0.52 * r - smirk * 0.1 * r);
    ctx.lineTo(0.215 * r, 0.47 * r - smirk * 0.1 * r);
    ctx.stroke();
  }
}

// --- Cracks ------------------------------------------------------------------
// Each betrayal leaves one crack, sized by the lie. They never heal, so the mask
// shows how close you are to winning. Geometry is in mask units (r = 1).

// The crack a betrayal leaves, the same every time for the same turn: the fight and the result
// poster both draw it. k = size of the lie (0 at the BETRAYAL line, 1 at 100% sure).
export function crackFor(turn, confidence, threshold) {
  const k = clamp01((confidence - threshold) / (1 - threshold));
  return makeCrack(turn * 7919 + Math.round(confidence * 1000), 0.35 + 0.65 * k);
}

export function makeCrack(seed, size) {
  let s = seed >>> 0 || 1;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  // start on a cheek or the jaw (away from the tallies on the brow) and run outward
  const side = rnd() < 0.5 ? -1 : 1;
  let x = side * (0.2 + rnd() * 0.35);
  let y = -0.15 + rnd() * 0.6;
  let ang = Math.atan2(rnd() - 0.3, side * (0.4 + rnd()));
  const main = [[x, y]];
  const n = Math.round(5 + size * 8);
  for (let i = 0; i < n; i++) {
    ang += (rnd() - 0.5) * 1.1;
    const len = 0.05 + rnd() * 0.05 + size * 0.045;
    x += Math.cos(ang) * len;
    y += Math.sin(ang) * len;
    main.push([x, y]);
  }
  const paths = [main];
  const branches = 1 + Math.floor(size * 3.2);
  for (let b = 0; b < branches; b++) {
    const start = main[1 + Math.floor(rnd() * (main.length - 2))];
    let bx = start[0];
    let by = start[1];
    let ba = rnd() * Math.PI * 2;
    const pts = [[bx, by]];
    const m = 2 + Math.floor(rnd() * 3 + size * 3);
    for (let i = 0; i < m; i++) {
      ba += (rnd() - 0.5) * 0.9;
      const l = 0.035 + rnd() * 0.045;
      bx += Math.cos(ba) * l;
      by += Math.sin(ba) * l;
      pts.push([bx, by]);
    }
    paths.push(pts);
  }
  return { paths, origin: main[0], width: 0.014 + 0.016 * size };
}

function drawCracks(ctx, r, cracks, P, trace = (c) => traceFace(c, r)) {
  if (!cracks?.length) return;
  ctx.save();
  trace(ctx);
  ctx.clip();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'miter';
  for (const c of cracks) {
    const g = clamp01(c.grow ?? 1);
    c.geom.paths.forEach((pts, i) => {
      const grow = i === 0 ? g : clamp01(g * 1.7 - 0.7);
      if (grow <= 0) return;
      const count = Math.max(2, Math.ceil(pts.length * grow));
      const w = c.geom.width * r * (i === 0 ? 1 : 0.6);
      line(ctx, pts, count, r, 0.006 * r, alpha(P.shine, 0.6), w * 0.5);
      line(ctx, pts, count, r, 0, P.ink, w);
    });
  }
  ctx.restore();
}

function line(ctx, pts, count, r, off, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, width);
  ctx.beginPath();
  ctx.moveTo(pts[0][0] * r + off, pts[0][1] * r + off);
  for (let i = 1; i < count; i++) ctx.lineTo(pts[i][0] * r + off, pts[i][1] * r + off);
  ctx.stroke();
}

// Tally marks: weight 1 = one scratch. A full group of five (4 lines + slash) means "certain".
// Fractional weight = a fading scratch, so old habits visibly wear away.
// Act VII has six rows: the four spots move left, and early and late sit beside them.
function drawTallies(ctx, r, pose, P) {
  const timed = pose.memory?.early !== undefined;
  const top = -0.74 * r;
  const gap = 0.145 * r;
  const markH = 0.12 * r;
  const sp = (timed ? 0.095 : 0.11) * r;
  const width = Math.max(1.6, r * 0.026);

  const rows = timed ? [...TALLY_ROWS, 'early', 'late'] : TALLY_ROWS;
  rows.forEach((dir, row) => {
    const time = row > 3;
    const x0 = (timed ? (time ? 0.33 : -0.28) : -0.09) * r;
    const y = top + (time ? row - 3 : row) * gap; // (beside the middle two rows)
    const hot = dir === pose.guess || dir === pose.when;
    if (time) halfRing(ctx, 0.19 * r, y, 0.055 * r, dir, hot ? P.brass : alpha(P.ink, 0.55));
    else arrow(ctx, x0 - 0.15 * r, y, 0.06 * r, ARROW_ANGLE[dir], hot ? P.brass : alpha(P.ink, dir === pose.closed ? 0.16 : 0.55), hot);

    const w = Math.max(0, pose.memory?.[dir] ?? 0);
    for (let k = 0; k < 5; k++) {
      const a = clamp01(w - k);
      if (a < 0.03) break;
      const j1 = jitter(row, k, 1) * 0.012 * r;
      const j2 = jitter(row, k, 2) * 0.012 * r;
      if (k < 4) {
        const x = x0 + k * sp;
        scratch(ctx, x + j1, y - markH / 2, x - j2 * 0.6 + 0.01 * r, y + markH / 2, width, a, hot, P);
      } else {
        scratch(ctx, x0 - 0.035 * r, y + markH * 0.42, x0 + 3 * sp + 0.035 * r, y - markH * 0.42, width, a, hot, P);
      }
    }
  });
}

// Lie marks: an X left of a row's arrow for each lie you told that way (up to 2; a faded X is an
// old lie). The row it's aiming at goes brass while it doubts, so the face shows what it expects.
function drawLieMarks(ctx, r, pose, P) {
  const top = -0.74 * r;
  const gap = 0.145 * r;
  const half = 0.032 * r;
  const width = Math.max(1.6, r * 0.024);
  TALLY_ROWS.forEach((dir, row) => {
    const y = top + row * gap;
    const hot = dir === pose.guess && (pose.doubt ?? 0) > 0.5;
    const n = Math.max(0, pose.lies?.[dir] ?? 0);
    for (let k = 0; k < 2; k++) {
      const a = clamp01(n - k);
      if (a < 0.03) break;
      const x = (-0.35 - k * 0.1) * r;
      const before = ctx.globalAlpha;
      ctx.globalAlpha = before * a;
      ctx.strokeStyle = hot ? P.brass : alpha(P.ink, 0.72);
      ctx.lineWidth = hot ? width * 1.3 : width;
      ctx.beginPath();
      ctx.moveTo(x - half, y - half);
      ctx.lineTo(x + half, y + half);
      ctx.moveTo(x + half, y - half);
      ctx.lineTo(x - half, y + half);
      ctx.stroke();
      ctx.globalAlpha = before;
    }
  });
}

function scratch(ctx, x1, y1, x2, y2, width, opacity, hot, P) {
  const before = ctx.globalAlpha; // keep any fade the caller set (the mask breaking)
  ctx.globalAlpha = before * opacity;
  ctx.strokeStyle = alpha(P.shine, 0.7);
  ctx.lineWidth = width * 0.7;
  ctx.beginPath();
  ctx.moveTo(x1 + width * 0.6, y1 + width * 0.3);
  ctx.lineTo(x2 + width * 0.6, y2 + width * 0.3);
  ctx.stroke();
  ctx.strokeStyle = hot ? P.ink : alpha(P.ink, 0.72);
  ctx.lineWidth = hot ? width * 1.25 : width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.globalAlpha = before;
}

function arrow(ctx, x, y, size, angle, color, bold) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(size, 0);
  ctx.lineTo(-size * 0.7, -size * (bold ? 0.85 : 0.7));
  ctx.lineTo(-size * 0.35, 0);
  ctx.lineTo(-size * 0.7, size * (bold ? 0.85 : 0.7));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// The clock ring, tiny: a filled left half means early, a filled right half means late.
function halfRing(ctx, x, y, size, when, color) {
  const from = when === 'early' ? Math.PI / 2 : -Math.PI / 2;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, size, from, from + Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = size * 0.3;
  ctx.beginPath();
  ctx.arc(x, y, size, 0, Math.PI * 2);
  ctx.stroke();
}

// Small fixed wobble per mark so scratches look hand-made but never flicker.
function jitter(a, b, c) {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
}
