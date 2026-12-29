// Where things go on screen, for phones (tall) and laptops (wide).
// Top to bottom: health bar(s), mask, hint, guess + confidence meter, arena.
// The claw comes in from OUTSIDE the guessed spot, so the arena keeps about one step of
// free space on every side. On phones both health bars sit at the top and the bottom
// fifth stays empty, so your thumb never covers anything.

import { theme } from '../theme.js';

const SP = theme.space;

export const SPOT_OFFSETS = {
  center: [0, 0],
  left: [-1, 0],
  right: [1, 0],
  up: [0, -1],
  down: [0, 1],
};

const LIFT = 0.86; // phone: the guess line sits this far above the bar (x word size)

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// twins: two smaller masks side by side (Act VIII). Then `pair` holds both, and `edge` is how far
// they reach from the middle (for one mask it's just past its edge).
// wings: a small mask waits on the left (Act IX). Then `next` says where, and how big its words are.
export function fightLayout(w, h, { twins = false, wings = false } = {}) {
  const tall = h > w * 1.15;
  const unit = Math.min(w, h) / 100;
  const barH = clamp(unit * 1.4, 8, 12);
  const hintSize = clamp(unit * 3.6, 15, 26);
  const phoneWord = clamp(unit * 8, 28, 44);
  const meterH = tall ? clamp(unit * 3.4, 13, 18) : clamp(unit * 2.1, 12, 18);

  let mask, arena, hintY, meterY, bossBar, playerBar;
  if (tall) {
    const top = Math.max(SP.m, h * 0.028);
    // a little left of centre: the pause button sits in the top-right corner
    bossBar = { x: w / 2 - SP.xs, y: top, width: Math.min(w * 0.68, 420), height: barH };
    playerBar = { x: w / 2 - SP.xs, y: top + barH + SP.m, width: Math.min(w * 0.68, 420), height: barH };
    const r = Math.min(w * 0.3, h * 0.12);
    mask = { cx: w / 2, cy: h * 0.205, r };
    hintY = h * 0.35;
    meterY = h * 0.42; // the bar; the big "◀ LEFT 73%" line sits just above it
    // On small phones the guess line would touch the hint: spread them until they clear.
    const need = hintSize / 2 + 4 + phoneWord * (LIFT + 0.35) + meterH / 2;
    const short = Math.max(0, need - (meterY - hintY));
    hintY -= short * 0.4;
    meterY += short * 0.6;
    // Narrow enough that a claw coming in from the LEFT spot clears the side curtain.
    arena = { cx: w / 2, cy: h * 0.655, step: Math.min(w * 0.21, h * 0.092) };
  } else {
    hintY = h * 0.418;
    meterY = h * 0.47;
    // The marks above the bar must not touch the hint. On short screens they would, so the
    // hint moves up and the bar moves down until they clear.
    const need = hintSize / 2 + 4 + meterH * (0.5 + theme.fight.meterMark);
    const short = Math.max(0, need - (meterY - hintY));
    hintY -= short * 0.65;
    meterY += short * 0.35;
    // On short screens (a phone held sideways) the mask shrinks to fit between the top drape
    // and the hint line, instead of tucking under the drape.
    const drape = Math.max(44, h * theme.stage.valance) + SP.xs * 1.5;
    const hintTop = hintY - hintSize * 0.8;
    const r = Math.min(h * 0.145, w * 0.15, (hintTop - drape) / 2);
    mask = { cx: w / 2, cy: Math.max(h * 0.235, drape + r), r };
    arena = { cx: w / 2, cy: h * 0.73, step: Math.min(h * 0.092, w * 0.085) };
    bossBar = { x: w / 2, y: Math.max(SP.m, h * 0.038), width: Math.min(w * 0.7, 480), height: barH };
    playerBar = { x: w / 2, y: h - Math.max(SP.l, h * 0.045), width: Math.min(w * 0.5, 300), height: barH };
  }

  let edge = mask.r * 1.15;
  let pair = null;
  if (twins) {
    // a mask is 0.86 r wide on each side of its middle; they stay clear of the side curtains
    const room = w / 2 - w * (tall ? theme.stage.curtainTall : theme.stage.curtain) - SP.xs;
    const r = Math.min(mask.r * 0.88, room / 1.9);
    pair = [-1, 1].map((side) => ({ cx: mask.cx + side * r * 1.02, cy: mask.cy, r }));
    edge = r * 1.94;
  }

  let next = null;
  if (wings) {
    // on a phone it fills the space between the side curtain and the mask; on a laptop it stands near
    const curtain = w * (tall ? theme.stage.curtainTall : h < 460 ? theme.stage.curtainShort : theme.stage.curtain);
    const room = mask.cx - mask.r * 0.92 - curtain;
    const r = Math.max(15, Math.min(mask.r * theme.fight.nextMask, room * 0.42));
    next = { cx: Math.max(curtain + room / 2, mask.cx - mask.r * 2.3), cy: mask.cy, r, label: clamp(unit * 1.7, 11, 14) };
  }

  return {
    w,
    h,
    tall,
    unit,
    mask,
    pair,
    edge,
    next,
    arena,
    hint: { x: w / 2, y: hintY, size: hintSize },
    meter: tall
      ? {
          // phone: stacked, so the words can be big and the bar wide
          x: w / 2,
          y: meterY,
          stacked: true,
          lift: LIFT,
          width: Math.min(w * 0.7, 340),
          height: meterH,
          word: phoneWord,
          label: clamp(unit * 3.6, 14, 16),
        }
      : {
          x: w / 2,
          y: meterY,
          width: Math.min(w * 0.42, 300),
          height: meterH,
          word: clamp(unit * 5.2, 20, 44),
          label: clamp(unit * 1.9, 12, 16),
        },
    bossBar,
    playerBar,
  };
}

export function spotPosition(layout, spot) {
  const [ox, oy] = SPOT_OFFSETS[spot] ?? SPOT_OFFSETS.center;
  return { x: layout.arena.cx + ox * layout.arena.step, y: layout.arena.cy + oy * layout.arena.step };
}

// The card before an act: its name where the hints go, "press any key" on the floor, and between
// them the room for the note (src/ui/actNote.js).
export function introLayout(L) {
  const title = L.meter.word * 1.15;
  const kicker = L.meter.label * 1.15;
  const prompt = L.arena.cy + L.arena.step * 1.55;
  const curtain = L.w * (L.tall ? theme.stage.curtainTall : L.h < 460 ? theme.stage.curtainShort : theme.stage.curtain);
  return {
    title,
    kicker,
    prompt,
    top: L.hint.y + title * 0.88 + kicker * 0.6 + SP.s,
    bottom: prompt - L.hint.size * 0.6 - SP.s,
    width: Math.min(L.w - 2 * curtain - 2 * SP.s, 650),
  };
}
