// Fight HUD: the confidence meter, the dodge-time ring, health bars, hint text and title cards.

import { alpha, theme } from '../theme.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));

// One bold meter: [ LEFT ][=======|====◆     ] 73%
// Below the 55% notch it is dull ("UNSURE"). Above it, it is bright and cracked ("SURE").
// (Acts VI and VII have no diamond: there it's READY as soon as it's sure.)
// Past the 80% diamond it turns brass ("READY TO BETRAY") and flashes once as it crosses.
// When it expects a lie (the Doubter), it says so: "EXPECTS A LIE · DON'T LIE".
// The Actor's pin hangs under the bar where you usually run. From there on a fake is possible,
// so the words change on real and fake claws alike: "READY? WATCH ITS EYES" (never a giveaway).
// It has seen every way out of this claw (Acts IV, V): no lie can work, so it never says READY.
// In Act V it may still be a fake then, and running would cost the most: eyes first.
const ARROW_ANGLE = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };

// The Twins (Act VIII): twins 'agree' (both claws on one spot: hold, then split them) or 'apart' (now
// they can crash).
// Your claw (Act X): mine. It repeats your habit, and from the pin on (watch) it may tell your lie.
export function meterWords({ shown, threshold, ready = 0.8, doubting = false, watch = false, spent = false, twins = null, mine = false }) {
  if (mine) return watch ? 'MAY LIE · WATCH ITS FACE' : 'ITS HABIT · STRIKE THERE';
  const sure = shown >= threshold;
  if (twins === 'agree') return shown >= ready ? 'STEP AWAY · SPLIT THEM' : 'THEY AGREE · HOLD';
  if (twins === 'apart') return sure ? 'READY TO BETRAY' : 'UNSURE · GO BACK';
  if (spent && sure) return watch ? 'ALL SEEN · WATCH ITS EYES' : 'SEEN THEM ALL · NEW HABIT';
  if (watch) return `${shown >= ready ? 'READY?' : 'SURE?'} WATCH ITS EYES`;
  if (doubting) return sure ? "EXPECTS A LIE · DON'T LIE" : 'EXPECTS A LIE';
  if (shown >= ready) return 'READY TO BETRAY';
  return sure ? 'SURE' : 'UNSURE';
}

// The boss's guess and how sure it is. Read it in a second: arrow + direction + percent in
// big letters, a bar with two marks (the 55% BETRAYAL notch and the 80% "ready" diamond),
// and a word under the bar. Laptop: "◀ LEFT [bar] 73%" on one line. Phone (m.stacked):
// "◀ LEFT 73%" above a wide bar.
// flash: 0..1, a brass flash that fades out just after it passes the ready line.
// spent: it has seen all three lies from this claw (Acts IV, V).
// when: a second word after the direction, a size smaller: 'EARLY' or 'LATE' (Act VII), or the other
// Twin's guess (Act VIII). passed: that half is over.
// twins: 'agree' or 'apart' (Act VIII). Apart, READY starts at the 55% notch, but the diamond stays.
// mine: the claw is yours (Act X): it shows where it runs, so there's no notch and no diamond, only the pin.
// says: other words under the bar (the three acts in src/show).
// pin: 0..1, where it thinks you run (Acts III, V; null: no pin), or where you told that lie (Act X). watch: the meter has reached it.
export function drawMeter(ctx, m, { value, shown, threshold, ready = 0.8, word, dir, doubting = false, flash = 0, pin = null, watch = false, spent = false, when = null, passed = false, twins = null, mine = false, says: own = null }, P, F, { time = 0, calm = false } = {}) {
  const W = m.width;
  const H = m.height;
  const left = m.x - W / 2;
  const top = m.y - H / 2;
  const sure = shown >= threshold;
  const isReady = mine ? watch : shown >= (twins === 'apart' ? threshold : ready) && !doubting && !spent;
  const gap = Math.max(10, H * 0.9);
  // (54.6% is under the 55% line: never show "55% UNSURE")
  const pctText = `${sure ? Math.round(shown * 100) : Math.min(Math.round(shown * 100), Math.ceil(threshold * 100 - 1e-9) - 1)}%`;
  const whenFont = `800 ${Math.round(m.word * 0.58)}px ${F.body}`;
  const wordFont = `700 ${Math.round(m.word)}px ${F.display}`;
  const drawWhen = (x, y) => {
    ctx.font = whenFont;
    ctx.fillStyle = passed ? alpha(P.bone, 0.45) : P.bone;
    ctx.fillText(when, x, y);
    ctx.font = wordFont;
    ctx.fillStyle = P.bone;
  };
  let whenW = 0;
  if (when) {
    ctx.font = whenFont;
    whenW = ctx.measureText(when).width + m.word * 0.3;
  }

  ctx.textBaseline = 'middle';
  ctx.font = wordFont;
  ctx.fillStyle = P.bone;
  if (m.stacked) {
    // one centred line above the bar: arrow, direction, percent
    const s = m.word * 0.34;
    const wordW = ctx.measureText(word).width;
    const pctW = ctx.measureText(pctText).width;
    const space = m.word * 0.45;
    const total = (dir ? s * 2.6 : 0) + wordW + whenW + space + pctW;
    const y = top - m.word * m.lift;
    let x = m.x - total / 2;
    if (dir) {
      drawArrow(ctx, x + s * 1.1, y, s, dir);
      x += s * 2.6;
    }
    ctx.textAlign = 'left';
    ctx.fillText(word, x, y + 1);
    if (when) drawWhen(x + wordW + m.word * 0.3, y + 1);
    ctx.fillStyle = isReady ? P.brass : P.bone;
    ctx.fillText(pctText, x + wordW + whenW + space, y + 1);
  } else {
    ctx.textAlign = 'right';
    if (when) drawWhen(left - gap, m.y + 1);
    ctx.fillText(word, left - gap - whenW, m.y + 1);
    if (dir) drawArrow(ctx, left - gap - whenW - ctx.measureText(word).width - m.word * 0.34 * 1.5, m.y, m.word * 0.34, dir);
    ctx.textAlign = 'left';
    ctx.fillStyle = isReady ? P.brass : P.bone;
    ctx.fillText(pctText, left + W + gap, m.y + 1);
  }

  // the flash: a brass glow that grows out from the bar and fades
  if (flash > 0) {
    const grow = calm ? H : H * (0.5 + 2 * (1 - flash));
    ctx.save();
    ctx.shadowColor = P.brass;
    ctx.shadowBlur = H * 2.5 * flash;
    ctx.fillStyle = alpha(P.brass, 0.5 * flash);
    ctx.fillRect(left - grow, top - grow, W + grow * 2, H + grow * 2);
    ctx.restore();
  }

  // track
  ctx.fillStyle = alpha(P.night, 0.8);
  ctx.fillRect(left, top, W, H);

  // fill
  const fw = W * clamp01(value);
  const shake = sure && !calm && !mine ? Math.sin(time * 57) * 0.7 : 0;
  ctx.fillStyle = isReady ? P.brass : sure ? P.bone : P.boneDim;
  ctx.fillRect(left, top + shake, fw, H);

  if (sure && !mine) {
    // Cracks: it looks breakable.
    ctx.strokeStyle = P.ink;
    ctx.lineWidth = Math.max(1, H * 0.11);
    ctx.lineJoin = 'miter';
    for (const f of [0.3, 0.55, 0.78, 0.93]) {
      const x = left + fw * f;
      if (x < left + 6) continue;
      ctx.beginPath();
      ctx.moveTo(x, top + shake);
      ctx.lineTo(x - H * 0.28, top + H * 0.38 + shake);
      ctx.lineTo(x + H * 0.2, top + H * 0.62 + shake);
      ctx.lineTo(x - H * 0.1, top + H + shake);
      ctx.stroke();
    }
  }

  ctx.strokeStyle = isReady ? P.brass : alpha(P.bone, sure ? 0.7 : 0.3);
  ctx.lineWidth = isReady ? 2 : 1.5;
  ctx.strokeRect(left - 0.75, top - 0.75, W + 1.5, H + 1.5);

  // the 55% notch: a triangle
  if (!mine) {
    const nx = left + W * threshold;
    ctx.fillStyle = sure ? P.brass : P.boneShade;
    ctx.beginPath();
    ctx.moveTo(nx - H * 0.45, top - H * 0.75);
    ctx.lineTo(nx + H * 0.45, top - H * 0.75);
    ctx.lineTo(nx, top - H * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(nx - 1.25, top - H * 0.2, 2.5, H * 1.4);
  }

  // the 80% mark: a diamond and a line right through the bar (hollow until it's reached)
  if (ready > threshold && !mine) {
    const rx = left + W * ready;
    const d = (H * theme.fight.meterMark) / 2;
    const dy = top - d;
    ctx.fillStyle = isReady ? P.brass : P.boneShade;
    ctx.fillRect(rx - 1.25, dy, 2.5, top + H * 1.3 - dy);
    ctx.beginPath();
    ctx.moveTo(rx, dy - d);
    ctx.lineTo(rx + d, dy);
    ctx.lineTo(rx, dy + d);
    ctx.lineTo(rx - d, dy);
    ctx.closePath();
    if (isReady) ctx.fill();
    else {
      ctx.fillStyle = P.night;
      ctx.fill();
      ctx.strokeStyle = P.boneShade;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  // state word (never colour alone)
  ctx.font = `700 ${Math.round(m.label)}px ${F.body}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = sure && !mine ? P.brass : P.boneShade;
  if (isReady) ctx.fillStyle = flash > 0 ? P.bone : P.brass;
  setSpacing(ctx, '0.14em');
  const says = own ?? meterWords({ shown, threshold, ready, doubting, watch, spent, twins, mine });
  const head = H * 0.32; // the pin's round head
  const pinY = H * theme.fight.pin; // ... and how far under the bar it sits
  // the words sit just under the bar, or just under the pin if there is one
  const wordY = top + H + Math.max(m.label * 1.25, pin === null ? 0 : pinY + head + 5 + m.label * 0.4);
  // a dark edge: on small screens a claw coming from UP reaches behind these words
  ctx.strokeStyle = P.night;
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.strokeText(says, m.x, wordY);
  ctx.fillText(says, m.x, wordY);
  setSpacing(ctx, '0px');

  // the pin: a stem through the bar with a round head hanging below it (the only round mark)
  if (pin !== null) {
    const x = left + W * clamp01(pin);
    const y = top + H + pinY;
    ctx.fillStyle = P.night; // a dark edge, so the stem shows on the filled bar too
    ctx.fillRect(x - 3, top, 6, H);
    ctx.fillStyle = watch ? P.brass : P.boneShade;
    ctx.fillRect(x - 1.5, top - 1, 3, y - top);
    ctx.beginPath();
    ctx.arc(x, y, head, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawArrow(ctx, x, y, s, dir) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ARROW_ANGLE[dir]);
  ctx.beginPath();
  ctx.moveTo(s, 0);
  ctx.lineTo(-s * 0.8, -s * 0.9);
  ctx.lineTo(-s * 0.35, 0);
  ctx.lineTo(-s * 0.8, s * 0.9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// Dodge time: a ring that closes around you. No numbers.
export function drawTimerRing(ctx, x, y, radius, frac, P, width) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = alpha(P.bone, 0.14);
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();
  if (frac <= 0) return;
  const low = frac < 0.35;
  ctx.strokeStyle = low ? P.brass : P.bone;
  ctx.lineWidth = low ? width * 1.35 : width;
  ctx.beginPath();
  ctx.arc(x, y, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
  ctx.stroke();
  ctx.lineCap = 'butt';
}

// Act VII: the same ring in two halves with a gap between them. The first half of the time eats the
// left one (early), the rest eats the right one (late). The half it expects is thick.
export function drawSplitRing(ctx, x, y, radius, frac, P, width, when) {
  const F = theme.fight;
  const gap = 0.17;
  const low = frac < 0.2;
  const halves = [
    ['early', Math.PI / 2, clamp01(frac * 2 - 1)],
    ['late', -Math.PI / 2, clamp01(frac * 2)],
  ];
  ctx.lineCap = 'butt';
  for (const [name, from, part] of halves) {
    const span = Math.PI - gap * 2;
    ctx.lineWidth = width * (name === when ? F.halfThick : F.halfThin);
    ctx.strokeStyle = alpha(P.bone, 0.16);
    ctx.beginPath();
    ctx.arc(x, y, radius, from + gap, from + gap + span);
    ctx.stroke();
    if (part <= 0) continue;
    ctx.strokeStyle = low ? P.brass : P.bone;
    ctx.beginPath();
    ctx.arc(x, y, radius, from + gap, from + gap + span * part);
    ctx.stroke();
  }
}

// Health bar with a small icon (mask for the boss, figure for you) so it never needs a label.
// iconScale: the icon beats with your heart when you're low (a cue that isn't colour)
export function drawBar(ctx, b, frac, ghost, color, P, icon, iconScale = 1) {
  const left = b.x - b.width / 2;
  const top = b.y - b.height / 2;
  ctx.fillStyle = alpha(P.night, 0.8);
  ctx.fillRect(left, top, b.width, b.height);
  if (ghost > frac) {
    ctx.fillStyle = alpha(P.bone, 0.38);
    ctx.fillRect(left + b.width * clamp01(frac), top, b.width * (clamp01(ghost) - clamp01(frac)), b.height);
  }
  ctx.fillStyle = color;
  ctx.fillRect(left, top, b.width * clamp01(frac), b.height);
  ctx.strokeStyle = alpha(P.bone, 0.35);
  ctx.lineWidth = 1;
  ctx.strokeRect(left - 0.5, top - 0.5, b.width + 1, b.height + 1);

  const ix = left - b.height * 1.65;
  const s = b.height * 1.5 * iconScale;
  ctx.fillStyle = color;
  if (icon === 'mask') {
    ctx.beginPath();
    ctx.ellipse(ix, b.y, s * 0.42, s * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = P.ink;
    ctx.fillRect(ix - s * 0.26, b.y - s * 0.08, s * 0.18, s * 0.08);
    ctx.fillRect(ix + s * 0.08, b.y - s * 0.08, s * 0.18, s * 0.08);
  } else {
    ctx.beginPath();
    ctx.arc(ix, b.y - s * 0.3, s * 0.22, 0, Math.PI * 2);
    ctx.moveTo(ix - s * 0.35, b.y + s * 0.5);
    ctx.quadraticCurveTo(ix, b.y - s * 0.3, ix + s * 0.35, b.y + s * 0.5);
    ctx.fill();
  }
}

export function drawHint(ctx, text, h, P, F) {
  if (!text) return;
  ctx.font = `600 ${Math.round(h.size)}px ${F.body}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const tw = ctx.measureText(text).width;
  // a thin brass rule either side: a stage cue, not a box
  ctx.fillStyle = P.brass;
  const ry = h.y;
  ctx.fillRect(h.x - tw / 2 - 30, ry, 18, 2);
  ctx.fillRect(h.x + tw / 2 + 12, ry, 18, 2);
  ctx.fillStyle = P.bone;
  ctx.fillText(text, h.x, h.y);
}

// Act IX: which mask it wears and what to remember about it, in the hint's place. Quieter than a
// hint, so no brass.
export function drawNameplate(ctx, name, text, h, P, F, maxWidth) {
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  let size = h.size * 0.8;
  const fonts = () => [`700 ${size.toFixed(1)}px ${F.body}`, `500 ${size.toFixed(1)}px ${F.body}`];
  const width = () => {
    const [bold, plain] = fonts();
    ctx.font = bold;
    setSpacing(ctx, '0.1em');
    const a = ctx.measureText(name).width;
    ctx.font = plain;
    setSpacing(ctx, '0px');
    return [a, a + size * 0.7 + ctx.measureText(text).width];
  };
  let [first, all] = width();
  if (all > maxWidth) {
    size *= maxWidth / all;
    [first, all] = width();
  }
  const [bold, plain] = fonts();
  const x = h.x - all / 2;
  ctx.font = bold;
  setSpacing(ctx, '0.1em');
  ctx.fillStyle = P.bone;
  ctx.fillText(name, x, h.y);
  ctx.font = plain;
  setSpacing(ctx, '0px');
  ctx.fillStyle = P.boneShade;
  ctx.fillText(text, x + first + size * 0.7, h.y);
}

// A playbill heading: a big title, plus a small spaced-out line (the "kicker") between two
// thin rules, below the title or above it. Shrinks to fit maxWidth. Returns the kicker's y.
export function drawTitleCard(ctx, card, P, F) {
  const { x, y, kicker, title, kickerSize, color, maxWidth = Infinity, kickerAbove = false } = card;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let size = card.size;
  ctx.font = `900 ${Math.round(size)}px ${F.display}`;
  const tw = ctx.measureText(title).width;
  if (tw > maxWidth) {
    size *= maxWidth / tw;
    ctx.font = `900 ${Math.round(size)}px ${F.display}`;
  }
  ctx.fillStyle = color;
  ctx.fillText(title, x, y);

  const ky = kickerAbove ? y - size * 0.95 : y + size * 0.88;
  ctx.font = `700 ${Math.round(kickerSize)}px ${F.body}`;
  setSpacing(ctx, '0.32em');
  const kw = ctx.measureText(kicker).width;
  ctx.fillStyle = P.boneShade;
  ctx.fillText(kicker, x + kickerSize * 0.16, ky); // letter spacing adds a gap after the last letter
  setSpacing(ctx, '0px');
  // the rules shrink to fit (and vanish on very narrow screens)
  const rule = Math.min(64, size * 1.3, (maxWidth - kw) / 2 - 12);
  if (rule >= 12) {
    ctx.fillStyle = alpha(P.boneShade, 0.55);
    ctx.fillRect(x - kw / 2 - 12 - rule, ky, rule, 1);
    ctx.fillRect(x + kw / 2 + 12, ky, rule, 1);
  }
  return ky;
}

function setSpacing(ctx, v) {
  if ('letterSpacing' in ctx) ctx.letterSpacing = v;
}
