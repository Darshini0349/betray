// Draws the fight. Keeps its own eased animation state (gaze, claw, squash, cracks...)
// so the game logic never has to think about smooth motion.
//
//   const view = createFightView(palette, { reducedMotion, level });
//   view.onMove(from, to) / view.onClosed(dir) / view.onTick(missed, layout, fx) / view.onImpact(result, layout, fx, { k }) / view.onHeartbeat() / view.onEnd(winner)
//   view.onSwap(part, memory, lies): Act IX, this mask falls (null: it wore none yet)
//   view.onScene({ flips, was }): Act X, the claw changes hands (flips: left and right change places too)
//   view.update(dt, model); view.draw(ctx, model);

import { SPOT_OFFSETS, spotPosition } from './layout.js';
import { drawMask, crackFor, drawTwinRibbon } from './mask.js';
import { drawClaw } from './claw.js';
import { drawPlayer } from './player.js';
import { createWardrobe } from './wardrobe.js';
import { sceneWords, turning, drawMirror, drawFeet } from './scenes.js';
import { drawMeter, drawTimerRing, drawSplitRing, drawBar, drawHint, drawNameplate, drawTitleCard } from './hud.js';
import { touchFirst } from '../input/input.js';
import { createTheatre } from './theatre.js';
import { theme, alpha } from '../theme.js';
import { directionLabel, mirror } from '../engine/directions.js';

const smooth = (cur, target, dt, speed) => cur + (target - cur) * (1 - Math.exp(-dt * speed));
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeIn = (t) => t * t;
const easeOut = (t) => 1 - (1 - t) * (1 - t);
const lerp = (p, q, f) => ({ x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f });

// The claw comes in from outside the guessed spot, talons pointing at it (radians;
// 0 = talons pointing down). Left/right tilt a little so the arm seems to come from above.
const LEAN = { left: -Math.PI / 2 + 0.38, right: Math.PI / 2 - 0.38, up: 0, down: Math.PI };
const TRAIL_LIFE = 0.16;
// Act X: the claw in your hand waits at the lower right (x arena step), pointing at the middle.
const HAND_HOME = { x: 1.2, y: 1.26 };
const aim = (p, q) => Math.atan2(p.x - q.x, q.y - p.y); // the angle that points the talons from p to q

export function createFightView(P, { reducedMotion = () => false, level: act = null } = {}) {
  const F = theme.font;
  const T = theme.timing;
  const S = theme.fight;
  const theatre = createTheatre(P, { reducedMotion });

  // eased values
  const a = {
    gazeX: 0,
    gazeY: 0,
    tilt: 0,
    nod: 0,
    squint: 0,
    meter: 0.25,
    smirk: 0,
    shock: 0,
    darkness: 0,
    doubt: 0, // 0..1: it expects a lie (brow up, sideways look)
    flash: 0, // 1 -> 0: the meter just passed the ready line
    nails: 0, // 0..1: past the pin in Act V, a real claw hits harder (red nails, on fakes too)
    glint: 0, // 0..1: the Critic's monocle flashes, it caught an old lie
    stare: 0, // 0..1: it's faking, Acts III and V (eyes on you, a small smile)
    pin: null, // the Actor's pin on the meter, eased (null: it hasn't seen you run)
    eyes: { left: 0, right: 0, up: 0, down: 0 }, // 0..1: it has seen you run here from this claw (Acts IV, V)
    shut: { left: 0, right: 0, up: 0, down: 0 }, // 0..1: closed this turn, you were just there (Act VI)
    clock: 0, // 0..1: Act VII, how far the clock in its eye has run (it stops when you move, then winds back)
    hand: 0, // 0..1: Act X, the claw in your hand
    path: 0, // 0..1: ... how bright its habit's spot is (it runs there)
    glass: 0, // 0..1: ... the mirror around your reflection
    laugh: 0, // 0..1: ... it fooled you
    idle: 0, // 0..1: Act VII, this isn't the half it expects: the claw hangs back, half faded
  };
  // Its claw. In Act VIII there are two: Tragedy's and Comedy's. `side`: on the same spot they make
  // room for each other (0 = alone).
  const claws = [0, 1].map(() => ({ x: 0, y: 0, lean: 0, alpha: 0, glow: 0, side: 0 }));
  // Comedy's face (Act VIII). Tragedy uses the eased values above, like every other boss.
  const b = { gazeX: 0, gazeY: 0, tilt: 0, nod: 0, squint: 0, smirk: 0, shock: 0 };
  // timers (seconds since something happened)
  const anim = {
    dash: null, // { from, to, t, axis, returning }
    landed: true,
    land: { t: 9, axis: 'y', amp: 0 },
    knock: { x: 0, y: 0, t: 9, amp: 0.32 },
    refuse: { t: 9 }, // you tried a closed spot: its sign shakes
    tint: { color: null, t: 9 },
    miss: { t: 9 }, // Act VII: it expected you early, so its claw drops on the empty spot at the tick
    pressed: { t: 9 }, // Act VII: the word EARLY or LATE jumps when you move
    recoil: { t: 9, amp: 0 },
    react: { kind: null, by: null, t: 9 },
    beat: 9,
    end: null, // { winner, t }
  };
  const cracks = [];
  const cracks2 = []; // Comedy's (Act VIII)
  let scene = { flips: false, was: null }; // Act X: the last change of scene
  const wear = act?.masks ? createWardrobe(act, P) : null; // Act IX: the old masks it wears
  const allCracks = () => [...cracks, ...cracks2, ...(wear ? Object.values(wear.cracks).flat() : [])];
  const rings = [];
  const ghost = { boss: { v: 0, last: 0, hold: 0 }, player: { v: 0, last: 0, hold: 0 } }; // (they jump to the real bars: a weaker boss doesn't start full)

  // Lies it has seen, as spots. They only matter once it's sure, so they only show then.
  const seenSpots = (v) => (v.turn?.seen && v.turn.confidence >= v.level.rules.betrayalThreshold ? v.turn.seen : []);
  // where the meter says READY TO BETRAY: 80%, unless the act says otherwise (Act VI)
  const readyLine = (v) => v.level.masks?.[v.turn?.part]?.readyLine ?? v.level.readyLine ?? S.readyLine;
  // Act VII: its claw can only get you in the half it expects. (Always true in the other acts.)
  const inTime = (v) => !v.turn?.when || v.turn.when === v.half;
  // ... and you went to the claw's spot in the other half
  const timeLie = (v) => Boolean(v.phase === 'strike' && v.turn?.when && v.result?.move === v.turn.guess && !inTime(v));
  // Act VIII: where each claw is, and if both are on one spot
  const guesses = (t) => (t.second ? [t.guess, t.second.guess] : [t.guess]);
  const agree = (t) => Boolean(t.second && t.guess === t.second.guess);
  const middle = (p, q) => lerp(p, q, 0.5);
  // Act X: the claw is yours, and the figure on the floor is your reflection
  const mine = (v) => v.turn?.role === 'claw';
  // ... and the spots you lied to (as the page turns, they change places with it)
  const lieSpots = (v) => {
    if (v.phase === 'end') return [];
    return v.phase === 'swap' && scene.flips && turning(v) < 0.5 ? v.turn.spots.map(mirror) : v.turn.spots;
  };
  // ... 0 = you (white), 1 = your reflection (black)
  const darkness = (v) => (v.phase === 'swap' && v.turn?.role ? (mine(v) ? turning(v) : 1 - turning(v)) : mine(v) ? 1 : 0);
  const showingTurn = (v) => v.turn && (v.phase === 'windup' || v.phase === 'dodge' || v.phase === 'strike');

  // --- events from the fight screen -------------------------------------------

  function onMove(from, to) {
    const horizontal = SPOT_OFFSETS[to][0] !== 0 || SPOT_OFFSETS[from][0] !== 0;
    anim.dash = { from, to, t: 0, axis: horizontal ? 'x' : 'y', returning: to === 'center' };
    anim.landed = false;
    if (to !== 'center') anim.pressed.t = 0;
  }

  function onTick(missed, L, fx) {
    if (!missed) return;
    anim.miss.t = 0;
    fx.shake(0.08);
  }

  // you tried the closed spot: you bump toward it and spring back
  function onClosed(dir) {
    const [x, y] = SPOT_OFFSETS[dir];
    anim.knock = { x, y, t: 0, amp: 0.2 };
    anim.refuse.t = 0;
  }

  function onSwap(part, memory, lies) {
    wear?.shed(part, memory, lies);
  }

  function onScene(change) {
    scene = change;
  }

  // a fake claw is hollow: it breaks into bits where it stood
  function breakClaw(fx, p, step) {
    fx.shards(p.x, p.y, { count: 14, color: P.bone, speed: 200, size: Math.max(2.5, step * 0.05) });
  }

  function onImpact(res, L, fx, { k = 0, threshold = 0.55 } = {}) {
    const step = L.arena.step;
    const u = L.unit;
    const g = spotPosition(L, res.guess);
    const at = spotPosition(L, res.move ?? 'center');
    const floor = (p) => ({ x: p.x, y: p.y + step * 0.24 });
    const head = at.y - step * 0.95;
    const num = { size: Math.max(20, 3.8 * u), life: 0.5, rise: 12, weight: 900 };
    anim.react = { kind: res.outcome, by: res.by ?? null, t: 0 };
    // The result, in one big word where the guess was: READ, NOT FOOLED, TOO SLOW, TRICKED, SEEN BEFORE, BETRAYED.
    // (On a phone the guess line sits above the bar.) The damage number stays over your head.
    const M = L.meter;
    const wordY = M.stacked ? M.y - M.height / 2 - M.word * M.lift : M.y;
    const fitWidth = theatre.innerWidth(L) - 16; // big words stay between the side curtains
    const say = (text, size, color, { y = wordY, ...extra } = {}) =>
      fx.popup(text, M.x, y, { size, color, weight: 800, life: T.resolve + 0.04, rise: 0, maxWidth: fitWidth, ...extra });

    switch (res.outcome) {
      case 'read': // small and dull
        if (res.playerDamage >= 11) {
          // red nails (Act V, past the pin): as heavy as being too slow
          rings.push({ ...floor(g), t: 0, size: 0.9, strong: false });
          anim.land = { t: 0, axis: 'y', amp: 0.55 };
          anim.tint = { color: P.blood, t: 0 };
          fx.shake(0.3);
          fx.popup(`-${Math.round(res.playerDamage)}`, at.x + (res.move === 'up' ? step * 0.7 : 0), head, { ...num, color: P.bone });
          say('READ', M.word * 1.15, P.bone);
          break;
        }
        rings.push({ ...floor(at), t: 0, size: 0.75, strong: false }); // (your spot: either Twin's claw can be on it)
        anim.land = { t: 0, axis: 'y', amp: 0.42 };
        anim.tint = { color: P.boneDim, t: 0 };
        fx.shake(0.08 + 0.1 * (res.playerDamage / 11));
        fx.popup(`-${Math.round(res.playerDamage)}`, at.x, head, { ...num, color: P.boneShade });
        say('READ', M.word * 1.15, P.boneShade);
        break;
      case 'unfooled': {
        // it smirks and swats you aside
        const dx = at.x - g.x;
        const dy = at.y - g.y;
        const d = Math.hypot(dx, dy);
        // (Act VII: you were in the claw's spot, at the wrong time: it knocks you back to the middle)
        const [ox, oy] = SPOT_OFFSETS[res.guess];
        anim.knock = d ? { x: dx / d, y: dy / d, t: 0, amp: 0.32 } : { x: -ox, y: -oy, t: 0, amp: 0.32 };
        anim.tint = { color: P.boneShade, t: 0 };
        fx.shake(0.12);
        fx.popup(`-${Math.round(res.playerDamage)}`, at.x, head, { ...num, color: P.bone });
        say('NOT FOOLED', M.word * 1.05, P.bone);
        break;
      }
      case 'split': // Act VIII: both claws hit an empty spot, side by side
        rings.push({ ...floor(g), t: 0, size: 0.9, strong: false });
        fx.shake(0.14);
        say('SPLIT!', M.word * 1.25, P.brass, { slam: true, weight: 900 });
        break;
      case 'caught': // Act X: you struck where it lied to. As big as a betrayal.
      case 'betrayal': {
        const caught = res.outcome === 'caught';
        const bigWord = caught ? 'CAUGHT!' : 'BETRAYED';
        if (res.second) {
          crash(res, L, fx, { k, threshold, say, floor });
          break;
        }
        // freeze is handled by the fight screen; everything here scales with k (size of the lie)
        if (res.fake) breakClaw(fx, g, step);
        const geom = crackFor(res.turn, res.confidence, threshold);
        (wear?.cracks[res.part] ?? cracks).push({ geom, grow: 0 });
        anim.recoil = { t: 0, amp: 0.05 + 0.1 * k };
        rings.push({ ...floor(caught ? at : g), t: 0, size: 1.1 + 0.7 * k, strong: true });
        if (caught) {
          anim.land = { t: 0, axis: 'y', amp: 0.7 };
          anim.tint = { color: P.blood, t: 0 };
        }
        fx.shake(0.4 + 0.6 * k);
        fx.flash(P.bone, 0.06 + 0.12 * k, 0.12 + 0.12 * k);
        fx.shards(L.mask.cx + geom.origin[0] * L.mask.r, L.mask.cy + geom.origin[1] * L.mask.r, {
          count: Math.round(8 + 26 * k),
          color: P.bone,
          speed: 180 + 380 * k,
          size: 2.5 + 5 * k,
        });
        const life = T.resolve + 0.12 + 0.14 * k;
        // The damage slams down beside the mask (laptop) or under the word (phone), never on
        // the face: the new crack must stay in view.
        const big = { slam: true, weight: 900, color: P.brass, stroke: P.ink, life, rise: 0 };
        if (M.stacked) {
          say(bigWord, M.word * (1.2 + 0.35 * k), P.bone, { slam: true, weight: 900, life, y: wordY - M.word * 0.4 });
          const size = M.word * (1.0 + 0.6 * k);
          // maxWidth: the slam starts big, but never so big that it runs into the word above
          fx.popup(`-${Math.round(res.bossDamage)}`, M.x, M.y + M.word * 0.2, { ...big, size, maxWidth: size * 2 });
        } else {
          const size = M.word * (1.35 + 1.0 * k);
          const room = theatre.innerWidth(L) / 2 - L.mask.r * 1.15; // free width beside the mask
          const off = Math.min(room / 2, size * 1.5); // from the mask's edge to the number's middle
          const x = L.mask.cx + L.mask.r * 1.15 + off;
          // maxWidth: even at the start of the slam (2.3x) it stops at the mask's edge
          fx.popup(`-${Math.round(res.bossDamage)}`, x, L.mask.cy, { ...big, size: Math.min(size, room * 0.55), maxWidth: off * 2 });
          say(bigWord, M.word * (1.2 + 0.35 * k), P.bone, { slam: true, weight: 900, life });
        }
        break;
      }
      case 'strike': // Act X: your claw, on its habit. As small as when it reads you.
        rings.push({ ...floor(at), t: 0, size: 0.75, strong: false });
        anim.land = { t: 0, axis: 'y', amp: 0.42 };
        anim.tint = { color: P.boneDim, t: 0 };
        fx.shake(0.12);
        fx.popup(`-${Math.round(res.bossDamage)}`, at.x, head, { ...num, color: P.brass, stroke: P.ink });
        say('HIT', M.word * 1.15, P.bone);
        break;
      case 'fooled': // it told your lie, and you struck somewhere else
      case 'early': // it didn't lie yet
        rings.push({ ...floor(at), t: 0, size: 0.75, strong: false });
        fx.shake(res.outcome === 'fooled' ? 0.55 : 0.3);
        if (res.outcome === 'fooled') fx.flash(P.blood, 0.16, 0.22);
        fx.popup(`-${Math.round(res.playerDamage)}`, at.x, head, { ...num, size: num.size * (res.outcome === 'fooled' ? 1.5 : 1), color: P.bone, stroke: P.ink });
        say(res.outcome === 'fooled' ? 'IT FOOLED YOU' : 'TOO SOON', M.word * 1.1, P.bone);
        break;
      case 'timeout':
        if (res.role === 'claw') {
          // it just stands there: nothing hits it, and you lose your turn
          fx.shake(0.3);
          fx.popup(`-${Math.round(res.playerDamage)}`, at.x + HAND_HOME.x * step, at.y + step * 0.75, { ...num, color: P.bone, stroke: P.ink });
          say('TOO SLOW', M.word * 1.05, P.bone);
          break;
        }
        rings.push({ ...floor(at), t: 0, size: 0.9, strong: false });
        anim.land = { t: 0, axis: 'y', amp: 0.55 };
        anim.tint = { color: P.blood, t: 0 };
        fx.shake(0.3);
        fx.popup(`-${Math.round(res.playerDamage)}`, at.x, head, { ...num, color: P.bone });
        say('TOO SLOW', M.word * 1.05, P.bone);
        break;
      case 'seen': // it knew that lie: the claw was already waiting where you ran
      case 'tricked': // the claw you ran from was empty; the real one was waiting for you
        if (res.outcome === 'tricked') breakClaw(fx, g, step);
        rings.push({ ...floor(at), t: 0, size: 0.9, strong: false });
        anim.land = { t: 0, axis: 'y', amp: 0.55 };
        anim.tint = { color: P.blood, t: 0 };
        fx.shake(0.3);
        // (at UP the claw hangs right over your head: the number goes beside it)
        fx.popup(`-${Math.round(res.playerDamage)}`, at.x + (res.move === 'up' ? step * 0.7 : 0), head, { ...num, color: P.bone });
        say(res.outcome === 'seen' ? 'SEEN BEFORE' : 'TRICKED', M.word * 1.1, P.bone);
        break;
    }
  }

  // Act VIII: the two claws meet halfway between their spots, and both masks crack.
  function crash(res, L, fx, { k, threshold, say, floor }) {
    const step = L.arena.step;
    const M = L.meter;
    const mid = middle(spotPosition(L, res.guess), spotPosition(L, res.second.guess));
    [
      [cracks, crackFor(res.turn, res.confidence, threshold), L.pair[0]],
      [cracks2, crackFor(res.turn + 500, res.second.confidence, threshold), L.pair[1]],
    ].forEach(([list, geom, m]) => {
      list.push({ geom, grow: 0 });
      fx.shards(m.cx + geom.origin[0] * m.r, m.cy + geom.origin[1] * m.r, { count: Math.round(5 + 14 * k), color: P.bone, speed: 160 + 300 * k, size: 2.5 + 4 * k });
    });
    anim.recoil = { t: 0, amp: 0.05 + 0.1 * k };
    rings.push({ ...floor(mid), t: 0, size: 0.9 + 0.7 * k, strong: true });
    fx.shake(0.45 + 0.55 * k);
    fx.flash(P.bone, 0.06 + 0.12 * k, 0.12 + 0.12 * k);
    fx.shards(mid.x, mid.y, { count: 14, color: P.bone, speed: 260, size: Math.max(2.5, step * 0.05) });
    // One big word and the damage beside it, clear of both masks and of the claws.
    const life = T.resolve + 0.12 + 0.14 * k;
    const size = M.word * (1.3 + 0.35 * k);
    const big = { slam: true, weight: 900, life };
    if (M.stacked) {
      say('CRASH!', size, P.bone, { ...big, y: M.y - M.height / 2 - M.word * (M.lift + 0.4) });
      const num = M.word * (1.05 + 0.6 * k);
      fx.popup(`-${Math.round(res.bossDamage)}`, M.x, M.y + M.word * 0.2, { ...big, color: P.brass, stroke: P.ink, rise: 0, size: num, maxWidth: num * 2 });
    } else {
      const room = theatre.innerWidth(L) / 2 - L.edge; // free width beside the masks
      const num = Math.min(M.word * (1.35 + k), room * 0.5);
      const off = Math.min(room / 2, num * 1.4);
      fx.popup(`-${Math.round(res.bossDamage)}`, L.mask.cx + L.edge + off, L.mask.cy, { ...big, color: P.brass, stroke: P.ink, rise: 0, size: num, maxWidth: off * 2 });
      say('CRASH!', size, P.bone, big);
    }
  }

  function onHeartbeat() {
    anim.beat = 0;
  }

  function onEnd(winner) {
    anim.end = { winner, t: 0 };
  }

  // --- per frame ---------------------------------------------------------------

  // One claw eases toward the spot its mask guesses. A fresh guess: it appears right there.
  function moveClaw(c, i, guess, confidence, dt, v, L) {
    const spot = spotPosition(L, guess);
    if (c.alpha < 0.05) {
      c.x = spot.x;
      c.y = spot.y;
      c.lean = LEAN[guess];
      c.side = agree(v.turn) ? (i ? 1 : -1) : 0;
    }
    c.x = smooth(c.x, spot.x, dt, 18);
    c.y = smooth(c.y, spot.y, dt, 18);
    c.lean = smooth(c.lean, LEAN[guess], dt, 14);
    c.side = smooth(c.side, agree(v.turn) ? (i ? 1 : -1) : 0, dt, 18);
    const fading = v.phase === 'strike' && v.phaseTime > T.impact + 0.16;
    c.alpha = smooth(c.alpha, fading ? 0 : 1, dt, fading ? 12 : 24);
    c.glow = smooth(c.glow, v.phase === 'strike' ? 0 : confidence * (inTime(v) ? 1 : 0.35), dt, 14);
  }

  // Comedy's face: it looks at its own claw. After a split or a crash the Twins look at each other.
  function updateComedy(dt, v, show) {
    const t = v.turn;
    const r = anim.react;
    const cross = v.phase === 'strike' && (r.kind === 'split' || r.kind === 'betrayal') && r.t < 0.5;
    const [gx, gy] = cross ? [-1.3, 0] : show ? SPOT_OFFSETS[t.second.guess] : [0, 0];
    b.gazeX = smooth(b.gazeX, gx, dt, 14);
    b.gazeY = smooth(b.gazeY, gy, dt, 14);
    b.tilt = smooth(b.tilt, gx * 0.075, dt, 9);
    b.nod = smooth(b.nod, gy * 0.03, dt, 9);
    if (show) b.squint = smooth(b.squint, (t.second.confidence - 0.25) / 0.75, dt, 9);
    b.smirk = smooth(b.smirk, reaction('second').smirk, dt, 18);
    b.shock = smooth(b.shock, reaction('second').shock, dt, 22);
    return cross;
  }

  // How a face takes the result. Act VIII: only the Twin whose claw got you is pleased (`who`).
  function reaction(who) {
    const r = anim.react;
    let smirk = 0;
    let shock = 0;
    if ((r.kind === 'unfooled' || r.kind === 'tricked' || r.kind === 'seen') && r.t < 0.5) smirk = 1;
    if ((r.kind === 'read' || r.kind === 'timeout') && r.t < 0.4 && (!r.by || r.by === 'both' || r.by === who)) smirk = 0.55;
    if ((r.kind === 'betrayal' || r.kind === 'caught') && r.t < 0.4) shock = 1;
    if (r.kind === 'early' && r.t < 0.5) smirk = 1;
    if (r.kind === 'strike' && r.t < 0.2) shock = 0.45;
    if (anim.end?.winner === 'boss') smirk = 1;
    if (anim.end?.winner === 'player') shock = 1;
    return { smirk, shock };
  }

  function update(dt, v) {
    const L = v.layout;
    const t = v.turn;
    const show = showingTurn(v);
    // it looks at the claw; when it's faking, straight at you
    const cross = v.level.twins && updateComedy(dt, v, show);
    const [gx, gy] = cross ? [1.3, 0] : show && !t.fake && !t.lying ? SPOT_OFFSETS[t.guess] : [0, 0];

    theatre.update(dt);
    for (const key of ['land', 'knock', 'refuse', 'tint', 'recoil', 'react', 'miss', 'pressed']) anim[key].t += dt;
    anim.beat += dt;
    if (anim.end) anim.end.t += dt;
    if (anim.dash) {
      anim.dash.t += dt;
      if (!anim.landed && v.player.t >= 1) {
        anim.landed = true;
        if (!anim.dash.returning && anim.land.t > 0.25) anim.land = { t: 0, axis: anim.dash.axis, amp: 0.24 };
      }
    }
    for (const c of allCracks()) c.grow = Math.min(1, c.grow + dt / 0.14);
    for (let i = rings.length - 1; i >= 0; i--) if ((rings[i].t += dt) > 0.4) rings.splice(i, 1);

    // Health bars: the real bar drops at once, the ghost waits, then drains.
    const bars = [
      ['boss', v.state.bossHp / v.level.hp.boss],
      ['player', v.state.playerHp / v.level.hp.player],
    ];
    for (const [key, f] of bars) {
      const gb = ghost[key];
      if (f < gb.last - 1e-9) gb.hold = 0.35;
      gb.last = f;
      if (gb.v < f) gb.v = f;
      if (gb.hold > 0) gb.hold -= dt;
      else gb.v = Math.max(f, gb.v - dt * 0.6);
    }

    a.gazeX = smooth(a.gazeX, gx, dt, 14);
    a.gazeY = smooth(a.gazeY, gy, dt, 14);
    a.stare = smooth(a.stare, show && (t.fake || t.lying) && v.phase !== 'strike' ? 1 : 0, dt, 18);
    if (t?.pin != null) a.pin = a.pin === null ? t.pin : smooth(a.pin, t.pin, dt, 10);
    else if (wear || t?.role) a.pin = null; // (it isn't the Actor any more, or the claw isn't yours)
    const hand = mine(v);
    const seen = hand ? lieSpots(v) : show && v.phase !== 'strike' ? seenSpots(v) : [];
    a.hand = smooth(a.hand, hand && v.phase !== 'end' && (v.phase !== 'swap' || turning(v) > 0.5) ? 1 : 0, dt, 12);
    a.path = smooth(a.path, hand && show && v.phase !== 'strike' ? t.confidence : 0, dt, 14);
    a.glass = smooth(a.glass, (v.phase === 'swap' && turning(v) < 0.5 ? scene.was?.mirrored : t?.mirrored) ? 1 : 0, dt, 26);
    for (const d in a.eyes) a.eyes[d] = smooth(a.eyes[d], seen.includes(d) ? 1 : 0, dt, 22);
    for (const d in a.shut) a.shut[d] = smooth(a.shut[d], show && v.phase !== 'strike' && t.closed === d ? 1 : 0, dt, 22);
    if (t?.when && v.phase === 'dodge') a.clock = clamp01(v.phaseTime / v.phaseDur);
    else if (v.phase !== 'strike') a.clock = smooth(a.clock, 0, dt, 16);
    // (it stays put while its claw drops at the tick, then hangs back)
    a.idle = smooth(a.idle, show && t.when && !inTime(v) && anim.miss.t > 0.2 && (v.phase !== 'strike' || timeLie(v)) ? 1 : 0, dt, 16);
    a.nails = smooth(a.nails, show && t.watch && v.level.rules.bite != null ? 1 : 0, dt, 18);
    a.doubt = smooth(a.doubt, show && t.doubting && v.phase !== 'strike' ? 1 : 0, dt, 12);
    a.tilt = smooth(a.tilt, gx * 0.075 + a.doubt * 0.07, dt, 9); // it cocks its head when it doubts
    a.nod = smooth(a.nod, gy * 0.03, dt, 9);

    a.flash = Math.max(0, a.flash - dt / S.readyFlash);
    if (show) {
      a.squint = smooth(a.squint, (t.confidence - 0.25) / 0.75, dt, 9);
      const before = a.meter;
      a.meter = smooth(a.meter, t.confidence, dt, 12);
      // passing the ready line: flash brass (not when it expects a lie, or has seen all three: then a lie won't land)
      // (Act X, your claw: it flashes when it passes the pin, because from there on it may lie)
      const line = hand ? t.pin - 0.012 : readyLine(v);
      if (!t.doubting && seen.length < 3 && before < line && a.meter >= line) a.flash = 1;
      if (!hand) moveClaw(claws[0], 0, t.guess, t.confidence, dt, v, L);
      else claws[0].alpha = claws[0].glow = 0;
      if (t.second) moveClaw(claws[1], 1, t.second.guess, t.second.confidence, dt, v, L);
    } else {
      for (const c of claws) {
        c.alpha = smooth(c.alpha, 0, dt, 12);
        c.glow = smooth(c.glow, 0, dt, 10);
      }
    }

    // The boss's face reacts.
    const r = anim.react;
    const { smirk, shock } = reaction('first');
    a.smirk = smooth(a.smirk, smirk, dt, 18);
    a.glint = smooth(a.glint, r.kind === 'seen' && r.t < 0.22 ? 1 : 0, dt, 16);
    a.shock = smooth(a.shock, shock, dt, 22);
    a.laugh = smooth(a.laugh, v.level.scenes && ((r.kind === 'fooled' && r.t < 0.42) || anim.end?.winner === 'boss') ? 1 : 0, dt, 24);

    const low = v.phase !== 'intro' && v.state.playerHp < 25;
    const reveal = (wear || v.level.scenes) && anim.end?.winner === 'player'; // Act IX: the lights come up on its last face
    a.darkness = smooth(a.darkness, (low && !reveal) || anim.end?.winner === 'boss' ? 1 : 0, dt, reveal ? 8 : 3);
  }

  // --- drawing -------------------------------------------------------------------

  function clawLift(v) {
    const lift = S.clawLift + S.waitLift * a.idle;
    const mt = anim.miss.t;
    if (v.phase === 'dodge' && mt < 0.4) return S.clawLift * (mt < 0.07 ? 1 - easeIn(mt / 0.07) : easeOut(clamp01((mt - 0.17) / 0.2))) + S.waitLift * a.idle;
    // Act VII: you went under a claw that isn't coming (and it believed you): it stays up
    if (timeLie(v) && v.result.outcome === 'betrayal') return lift;
    if (v.phase === 'windup') return lift + 0.5 * (1 - clamp01(v.phaseTime / 0.14)); // drops in
    if (v.phase !== 'strike') return lift;
    const p = v.phaseTime;
    if (p < T.impact) return lift * (1 - easeIn(p / T.impact)); // slam
    if (p < T.impact + 0.08) return 0;
    return lift * easeOut(clamp01((p - T.impact - 0.08) / 0.22)); // pull back
  }

  function drawArena(ctx, v, L, show) {
    const step = L.arena.step;
    const t = v.turn;

    // The guessed side glows (how bright = how sure). Act VIII: both guesses, or one glow if they agree.
    (show ? guesses(t) : []).forEach((spot, i) => {
      const glow = claws[i].glow;
      if (glow <= 0.01 || (i === 1 && agree(t))) return;
      const g = spotPosition(L, spot);
      const R = step * 1.35;
      const pool = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, R);
      pool.addColorStop(0, alpha(P.blood, Math.min(1, 1.05 * glow)));
      pool.addColorStop(0.45, alpha(P.blood, 0.4 * glow));
      pool.addColorStop(1, alpha(P.blood, 0));
      ctx.fillStyle = pool;
      ctx.fillRect(g.x - R, g.y - R, R * 2, R * 2);
    });

    if (a.path > 0.01 && show) {
      // your claw: a light on the spot it always runs to (red is only for a claw)
      const g = spotPosition(L, t.guess);
      const R = step * 1.15;
      const pool = ctx.createRadialGradient(g.x, g.y + step * 0.2, 0, g.x, g.y + step * 0.2, R);
      pool.addColorStop(0, alpha(P.light, 0.42 * a.path));
      pool.addColorStop(1, alpha(P.light, 0));
      ctx.fillStyle = pool;
      ctx.fillRect(g.x - R, g.y + step * 0.2 - R, R * 2, R * 2);
    }

    // A real claw's shadow on its spot. No shadow: the claw is a fake (the Actor).
    if (show && (v.level.clawShadow || t.part === 'actor') && !t.fake && claws[0].alpha > 0.01) {
      const p = spotPosition(L, t.guess);
      ctx.fillStyle = alpha(P.night, 0.85 * claws[0].alpha);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + step * 0.24, step * S.clawShadow, step * S.clawShadow * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const spot of ['center', 'left', 'right', 'up', 'down']) {
      const p = spotPosition(L, spot);
      const hot = show && guesses(t).includes(spot) && v.phase !== 'strike';
      const eye = a.eyes[spot] ?? 0;
      if (eye > 0.01) drawFloorEye(ctx, p.x, p.y + step * 0.24, step * S.floorEye, eye);
      if (hot && mine(v)) {
        // it runs here: a bright ring and two footprints (or a ring around the eye)
        const wide = eye > 0.5 ? 0.42 : 0.3;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + step * 0.24, step * wide, step * wide * 0.36, 0, 0, Math.PI * 2);
        ctx.strokeStyle = P.bone;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        if (eye <= 0.5) drawFeet(ctx, p.x, p.y + step * 0.24, step, P);
        continue;
      }
      if (eye > 0.5) continue; // the eye takes the ring's place
      const shut = a.shut[spot] ?? 0;
      if (shut > 0.01) drawClosedSpot(ctx, p.x, p.y + step * 0.24, step * S.closedSpot, shut, v);
      if (shut > 0.5) continue;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + step * 0.24, step * 0.3, step * 0.1, 0, 0, Math.PI * 2);
      ctx.strokeStyle = hot ? alpha(P.bone, inTime(v) ? 1 : 0.5) : alpha(P.bone, 0.24);
      ctx.lineWidth = hot ? 2.5 : 1.5;
      ctx.stroke();
      if (hot) {
        // an X on the floor where it will strike (shape, not just colour)
        const s = step * 0.12;
        const fy = p.y + step * 0.24;
        ctx.beginPath();
        ctx.moveTo(p.x - s, fy - s * 0.45);
        ctx.lineTo(p.x + s, fy + s * 0.45);
        ctx.moveTo(p.x + s, fy - s * 0.45);
        ctx.lineTo(p.x - s, fy + s * 0.45);
        ctx.stroke();
      }
    }

    // impact rings on the floor
    for (const ring of rings) {
      const f = ring.t / 0.4;
      ctx.globalAlpha = (1 - f) * (ring.strong ? 0.9 : 0.55);
      ctx.strokeStyle = ring.strong ? P.brass : P.bone;
      ctx.lineWidth = ring.strong ? 3 : 2;
      ctx.beginPath();
      ctx.ellipse(ring.x, ring.y, step * (0.3 + ring.size * easeOut(f)), step * (0.1 + ring.size * 0.33 * easeOut(f)), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // "It has seen that one": an open eye lying on the floor. A shape, not a colour, and it's still.
  function drawFloorEye(ctx, x, y, w, k) {
    const lid = w * 0.56 * k; // it opens
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = Math.min(1, k * 1.4);
    ctx.beginPath();
    ctx.moveTo(-w, 0);
    ctx.quadraticCurveTo(0, -lid * 2, w, 0);
    ctx.quadraticCurveTo(0, lid * 2, -w, 0);
    ctx.closePath();
    ctx.fillStyle = P.bone;
    ctx.fill();
    ctx.strokeStyle = P.night;
    ctx.lineWidth = Math.max(2, w * 0.09);
    ctx.stroke();
    ctx.clip();
    ctx.fillStyle = P.night;
    ctx.beginPath();
    ctx.arc(0, 0, w * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = P.bone;
    ctx.beginPath();
    ctx.arc(w * 0.13, -w * 0.13, w * 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // "You were just here": the light is out and a bar lies across it, like a no-entry sign.
  function drawClosedSpot(ctx, x, y, w, k, v) {
    const rt = anim.refuse.t;
    const shake = v.reducedMotion || rt > 0.4 ? 0 : Math.sin(rt * 60) * Math.exp(-rt * 9) * w * 0.22;
    const tried = rt < 0.4; // it also gets brighter, so it isn't only a shake
    ctx.save();
    ctx.translate(x + shake, y);
    ctx.globalAlpha = k;
    ctx.beginPath();
    ctx.ellipse(0, 0, w, w * 0.38, 0, 0, Math.PI * 2);
    ctx.fillStyle = P.night;
    ctx.fill();
    ctx.strokeStyle = tried ? P.bone : P.boneShade;
    ctx.lineWidth = Math.max(2, w * 0.09);
    ctx.stroke();
    ctx.fillStyle = tried ? P.bone : P.boneShade;
    ctx.fillRect(-w * 0.6, -w * 0.085, w * 1.2, w * 0.17);
    ctx.restore();
  }

  function playerState(v, L) {
    const step = L.arena.step;
    const calm = v.reducedMotion;
    const from = spotPosition(L, v.player.from);
    const to = spotPosition(L, v.player.to);
    const pos = lerp(from, to, easeOut(clamp01(v.player.t)));

    // knocked aside by a swat, then springs back
    const kt = anim.knock.t;
    if (kt < 0.5) {
      const d = step * anim.knock.amp * (kt < 0.05 ? kt / 0.05 : Math.exp(-(kt - 0.05) * 9));
      pos.x += anim.knock.x * d;
      pos.y += anim.knock.y * d;
    }

    // squash and stretch
    let sx = 1;
    let sy = 1;
    const dash = anim.dash;
    if (dash && v.player.t < 1) {
      const along = dash.returning ? 1.1 : 1.34;
      const across = dash.returning ? 0.93 : 0.76;
      if (dash.axis === 'x') [sx, sy] = [along, across];
      else [sx, sy] = [across, along];
    }
    const lt = anim.land.t;
    if (lt < 0.6) {
      const q = anim.land.amp * Math.exp(-lt * 10) * Math.cos(lt * 24) * (calm ? 0.4 : 1);
      if (anim.land.axis === 'y') [sx, sy] = [sx * (1 + q * 0.8), sy * (1 - q)];
      else [sx, sy] = [sx * (1 - q), sy * (1 + q * 0.8)];
    }
    if (anim.end?.winner === (mine(v) ? 'player' : 'boss')) {
      const f = easeOut(clamp01(anim.end.t / 0.5));
      sx *= 1 + 0.4 * f;
      sy *= 1 - 0.62 * f;
    }
    // Act X: it turns over, like a card (or the whole page does)
    if (v.phase === 'swap' && v.turn?.role && !scene.flips && !calm) sx *= Math.max(0.04, Math.abs(Math.cos(Math.PI * turning(v))));
    const hurt = Math.max(0, 1 - anim.tint.t / 0.28);
    return { pos, sx, sy, hurt, from };
  }

  function drawPlayerWithTrail(ctx, v, L) {
    const step = L.arena.step;
    const size = step * S.playerSize;
    const st = playerState(v, L);
    const dark = darkness(v) > 0.5;
    const dash = anim.dash;
    if (dash && !dash.returning && dash.t < TRAIL_LIFE && !v.reducedMotion) {
      const fade = 1 - dash.t / TRAIL_LIFE;
      for (const f of [0.15, 0.35, 0.55, 0.75]) {
        const p = lerp(st.from, st.pos, f);
        ctx.globalAlpha = 0.34 * f * fade;
        drawPlayer(ctx, p.x, p.y, size, P, { sx: st.sx, sy: st.sy, ghost: true, dark });
      }
      ctx.globalAlpha = 1;
    }
    if (v.phase === 'windup' || v.phase === 'dodge') {
      const frac = v.phase === 'dodge' ? 1 - v.phaseTime / v.phaseDur : 1;
      ctx.globalAlpha = v.phase === 'dodge' ? 1 : 0.45;
      const width = Math.max(3, step * 0.05);
      if (v.turn?.when) drawSplitRing(ctx, st.pos.x, st.pos.y, step * S.ringRadius, frac, P, width, v.turn.when);
      else drawTimerRing(ctx, st.pos.x, st.pos.y, step * S.ringRadius, frac, P, width);
      ctx.globalAlpha = 1;
    }
    drawPlayer(ctx, st.pos.x, st.pos.y, size, P, { hurt: st.hurt, tint: anim.tint.color, sx: st.sx, sy: st.sy, dark });
    if (v.turn?.when && v.half && showingTurn(v)) drawHalf(ctx, v, st.pos, step);
  }

  // Act VII: EARLY or LATE under you. It's the half of the clock right now; when you move it stays,
  // bigger, so you always see which one counted.
  function drawHalf(ctx, v, pos, step) {
    const pressed = v.phase === 'strike';
    const pop = v.reducedMotion ? 0 : 0.45 * Math.exp(-anim.pressed.t * 14);
    const size = Math.max(12, step * 0.19) * (pressed ? 1.25 + pop : 1);
    // (at DOWN the claw's arm comes from below: the word goes beside you)
    const down = pressed && v.result?.move === 'down';
    const text = v.half.toUpperCase();
    ctx.font = `800 ${size.toFixed(1)}px ${F.body}`;
    ctx.textAlign = down ? 'left' : 'center';
    ctx.textBaseline = 'middle';
    const x = pos.x + (down ? step * 0.42 : 0);
    const y = pos.y + (down ? 0 : step * 0.7);
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(4, size * 0.3);
    ctx.strokeStyle = P.night;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = pressed ? P.bone : P.boneShade;
    ctx.fillText(text, x, y);
  }

  // Act VIII: `c` is one of the two claws. On the same spot they sit side by side; in a crash they
  // leave their spots, meet halfway and bounce off each other.
  function drawTwinClaw(ctx, v, L, t, i) {
    const c = claws[i];
    if (c.alpha <= 0.01) return;
    const step = L.arena.step;
    const s = step * S.twinClaw;
    const mine = guesses(t)[i];
    const [ox, oy] = SPOT_OFFSETS[mine];
    const p = v.phaseTime;
    const out = v.phase === 'strike' ? v.result?.outcome : null;
    let base = { x: c.x, y: c.y };
    if (out === 'timeout') base = lerp(base, spotPosition(L, 'center'), easeIn(clamp01(p / T.impact)));
    // (only Tragedy can be unsure once you've moved, so it does the swatting)
    if (out === 'unfooled' && i === 0) {
      const reach = p < T.impact ? easeIn(p / T.impact) : 1 - easeOut(clamp01((p - T.impact - 0.06) / 0.2));
      base = lerp(base, spotPosition(L, v.result.move), 0.72 * clamp01(reach));
    }
    let th = c.lean + c.side * 0.2;
    const lift = clawLift(v) * step;
    let tip = {
      x: base.x + ox * lift + Math.cos(c.lean) * c.side * S.twinApart * step,
      y: base.y + oy * lift + Math.sin(c.lean) * c.side * S.twinApart * step,
    };
    if (mine === 'up') {
      // small screens: hang a little lower, or the words under the meter hide which Twin it is
      const M = L.meter;
      const wordsEnd = M.y + M.height / 2 + M.label * 1.75;
      const under = Math.min(0.3 * step, Math.max(0, wordsEnd + 1.2 * s - tip.y));
      tip.y += under * clamp01(clawLift(v) / S.clawLift);
    }
    if (out === 'betrayal') {
      const from = spotPosition(L, mine);
      const to = spotPosition(L, guesses(t)[1 - i]);
      const mid = middle(from, to);
      const d = Math.hypot(to.x - from.x, to.y - from.y) || 1;
      const meet = { x: mid.x - ((to.x - from.x) / d) * step * 0.04, y: mid.y - ((to.y - from.y) / d) * step * 0.04 };
      const reach = p < T.impact ? easeIn(p / T.impact) : 1 - 0.7 * easeOut(clamp01((p - T.impact) / 0.2));
      const facing = Math.atan2(-(to.x - from.x), to.y - from.y); // talons toward the other claw
      const turn = Math.atan2(Math.sin(facing - th), Math.cos(facing - th));
      tip = lerp(tip, meet, reach);
      th += turn * reach;
    }
    drawClaw(ctx, tip.x + 0.2 * s * Math.sin(th), tip.y - 0.2 * s * Math.cos(th), s, th, P, {
      alpha: c.alpha,
      cuff: i === 1,
      spread: v.phase === 'strike' && p < T.impact + 0.1 ? 0.85 : 1.08,
    });
  }

  // Act X: the claw is yours. It waits at your side, and flies to the spot you press.
  function drawHand(ctx, v, L) {
    if (a.hand <= 0.01) return;
    const step = L.arena.step;
    const s = step * S.handSize;
    const middleSpot = spotPosition(L, 'center');
    const bob = v.reducedMotion ? 0 : Math.sin(v.time * 2.4) * step * 0.03;
    const home = { x: middleSpot.x + HAND_HOME.x * step, y: middleSpot.y + HAND_HOME.y * step + bob };
    let tip = home;
    let th = aim(home, middleSpot);
    let spread = 1.08;
    const move = v.phase === 'strike' && v.result?.role === 'claw' ? v.result.move : null;
    if (move) {
      const spot = spotPosition(L, move);
      const p = v.phaseTime;
      const back = T.impact + 0.14;
      const reach = p < T.impact ? easeIn(p / T.impact) : p < back ? 1 : 1 - easeOut(clamp01((p - back) / 0.2));
      tip = lerp(home, spot, reach);
      th += (aim(home, spot) - th) * clamp01(reach * 1.6);
      if (p < back) spread = 0.85;
    }
    drawClaw(ctx, tip.x + 0.2 * s * Math.sin(th), tip.y - 0.2 * s * Math.cos(th), s, th, P, { alpha: a.hand, spread });
  }

  function drawClawNow(ctx, v, L, t) {
    if (t.second) {
      drawTwinClaw(ctx, v, L, t, 0);
      drawTwinClaw(ctx, v, L, t, 1);
      return;
    }
    const step = L.arena.step;
    const s = step * S.clawSize;
    let base = { x: claws[0].x, y: claws[0].y };
    let side = t.guess;
    let lean = claws[0].lean;
    let seen = claws[0].alpha;
    if (v.phase === 'strike' && v.result) {
      const p = v.phaseTime;
      const out = v.result.outcome;
      if (out === 'betrayal' && t.fake) seen *= 1 - clamp01(p / T.impact); // you walked into nothing
      if (out === 'betrayal' && timeLie(v)) seen *= 1 - clamp01(p / (T.impact * 2)); // its cue has gone
      if (out === 'tricked' || out === 'seen') {
        // the empty claw is gone (or it knew that lie): the real one drops where you ran
        side = v.result.move;
        base = spotPosition(L, side);
        lean = LEAN[side];
      }
      if (out === 'timeout') base = lerp(base, spotPosition(L, 'center'), easeIn(clamp01(p / T.impact)));
      if (out === 'unfooled') {
        // a backhand swat from its spot toward where you went
        const reach = p < T.impact ? easeIn(p / T.impact) : 1 - easeOut(clamp01((p - T.impact - 0.06) / 0.2));
        base = lerp(base, spotPosition(L, v.result.move), 0.72 * clamp01(reach));
      }
    }
    // Talon tips sit `lift` steps outside the spot; the drawing's origin is 0.2s behind the tips.
    const [ox, oy] = SPOT_OFFSETS[side];
    const lift = clawLift(v) * step;
    const th = lean;
    const tipX = base.x + ox * lift;
    const tipY = base.y + oy * lift;
    drawClaw(ctx, tipX + 0.2 * s * Math.sin(th), tipY - 0.2 * s * Math.cos(th), s, th, P, {
      alpha: seen * (1 - 0.5 * a.idle),
      nails: a.nails,
      spread: v.phase === 'strike' && v.phaseTime < T.impact + 0.1 ? 0.85 : 1.08,
    });
  }

  function drawDarkness(ctx, w, h, v) {
    if (a.darkness < 0.01) return;
    ctx.fillStyle = alpha(P.night, 0.42 * a.darkness);
    ctx.fillRect(0, 0, w, h);
    if (!v.reducedMotion && anim.beat < 0.6) {
      // the edges pulse with your heartbeat
      const p = Math.exp(-anim.beat * 7) + 0.6 * Math.exp(-Math.max(0, anim.beat - 0.2) * 7) * (anim.beat > 0.2 ? 1 : 0);
      const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.7);
      g.addColorStop(0, alpha(P.pulse, 0));
      g.addColorStop(1, alpha(P.pulse, 0.35 * p * a.darkness));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
  }

  function draw(ctx, v) {
    const { w, h, layout: L, fx, level } = v;
    const t = v.turn;
    const show = showingTurn(v);
    const calm = v.reducedMotion;

    theatre.drawBack(ctx, L, v.dpr);
    const split = anim.end?.winner === 'player' ? easeOut(clamp01((anim.end.t - 0.2) / 0.9)) : 0;
    for (const m of L.pair ?? [L.mask]) theatre.drawMaskShadow(ctx, { mask: m }, 1 - split);

    ctx.save();
    ctx.translate(fx.offset.x, fx.offset.y);
    if (v.phase === 'swap' && scene.flips && !calm) {
      // Act X: the stage turns over like a page
      ctx.translate(L.arena.cx, 0);
      ctx.scale(Math.max(0.02, Math.abs(Math.cos(Math.PI * turning(v)))), 1);
      ctx.translate(-L.arena.cx, 0);
    }

    const rt = anim.recoil.t;
    const recoil = calm || rt > 1 ? 0 : anim.recoil.amp * Math.exp(-rt * 7) * Math.sin(rt * 34);
    const face = wear ? (c, m, pose) => wear.drawFace(c, v, L, pose) : drawMask;
    face(
      ctx,
      L.pair?.[0] ?? L.mask,
      {
        gazeX: a.gazeX,
        gazeY: a.gazeY,
        tilt: a.tilt + recoil,
        nod: a.nod,
        squint: a.squint,
        smirk: a.smirk,
        shock: a.shock,
        memory: v.memory,
        guess: show ? t.guess : null,
        closed: show ? t.closed : null,
        when: show ? t.when : null,
        clock: a.clock,
        cracks,
        split,
        look: L.pair ? 'tragedy' : level.look,
        lies: v.lies,
        doubt: a.doubt,
        stare: a.stare,
        glint: a.glint,
        laugh: a.laugh,
      },
      P,
    );

    if (L.pair) {
      // Comedy: your last move on its forehead (once you've made one)
      const last = show && t.turn > 1 ? t.second.guess : null;
      const comedy = { ...b, tilt: b.tilt - recoil, look: 'comedy', last, cracks: cracks2, split };
      drawMask(ctx, L.pair[1], comedy, P);
      drawTwinRibbon(ctx, L.pair, [{ tilt: a.tilt + recoil, nod: a.nod }, comedy], P, { split, sway: calm ? 0 : Math.sin(v.time * 1.3) });
    }

    if (wear) wear.drawNext(ctx, v, L, F);
    drawMirror(ctx, L, a.glass, P, anim.end?.winner === 'player' ? easeOut(clamp01(anim.end.t / 0.35)) : 0);
    drawArena(ctx, v, L, show);
    drawPlayerWithTrail(ctx, v, L);
    if ((show || claws[0].alpha > 0.01) && t && !mine(v)) drawClawNow(ctx, v, L, t);
    drawHand(ctx, v, L);

    fx.drawWorld(ctx, w);
    ctx.restore();

    theatre.drawDust(ctx, L, v.time);
    theatre.drawFront(ctx, L, v.dpr);

    drawDarkness(ctx, w, h, v);

    drawBar(ctx, L.bossBar, v.state.bossHp / level.hp.boss, ghost.boss.v, P.bone, P, 'mask');
    const low = v.state.playerHp < 25;
    const beat = low && !calm ? 1 + 0.45 * Math.exp(-anim.beat * 9) : 1;
    drawBar(ctx, L.playerBar, v.state.playerHp / level.hp.player, ghost.player.v, low ? P.blood : P.bone, P, 'player', beat);

    // The meter only matters before you move; after that its slot shows the result.
    if (show && v.phase !== 'strike') {
      drawMeter(
        ctx,
        L.meter,
        {
          value: a.meter,
          shown: t.confidence,
          threshold: level.rules.betrayalThreshold,
          ready: readyLine(v),
          word: directionLabel(t.guess),
          dir: t.guess,
          doubting: t.doubting,
          flash: a.flash,
          pin: a.pin,
          watch: t.watch,
          spent: seenSpots(v).length === 3,
          mine: mine(v),
          when: t.second ? (agree(t) ? null : `+ ${directionLabel(t.second.guess)}`) : (t.when?.toUpperCase() ?? null),
          twins: t.second && t.turn > 1 ? (agree(t) ? 'agree' : 'apart') : null, // (turn 1: nobody knows anything)
          passed: t.when === 'early' && v.half === 'late',
        },
        P,
        F,
        { time: v.time, calm },
      );
    }
    if (v.hint && (v.phase === 'windup' || v.phase === 'dodge')) drawHint(ctx, v.hint, L.hint, P, F);
    else if (wear && show && v.phase !== 'strike') {
      const { from, remind } = level.masks[t.part];
      drawNameplate(ctx, from.name.toUpperCase(), remind, L.hint, P, F, theatre.innerWidth(L) - 24);
    } else if (level.scenes && show && v.phase !== 'strike') {
      const { name, line } = sceneWords(level, t);
      drawNameplate(ctx, name, line, L.hint, P, F, theatre.innerWidth(L) - 24);
    }

    fx.drawScreen(ctx, w, h);

    if (v.phase === 'intro') drawIntro(ctx, v, L);
    if (v.phase === 'swap') drawNameCard(ctx, v, L);
    if (v.phase === 'end' && anim.end && anim.end.t > 0.35) {
      const won = v.state.winner === 'player';
      ctx.globalAlpha = clamp01((anim.end.t - 0.35) / 0.25);
      drawTitleCard(
        ctx,
        {
          x: w / 2,
          y: L.meter.y,
          kicker: won ? 'YOU WIN' : 'YOU LOSE',
          title: (won ? level.winLine : level.loseLine) || `${level.twins ? 'THEY' : 'IT'} ${won ? 'BELIEVED YOU' : 'KNEW YOU'}`,
          size: L.meter.word * 1.4,
          kickerSize: L.meter.label * 1.15,
          color: won ? P.brass : P.bone,
          maxWidth: theatre.innerWidth(L) - 24,
          kickerAbove: true,
        },
        P,
        F,
      );
      ctx.globalAlpha = 1;
    }
  }

  // While the clock waits. Act IX: which mask goes on now, and what to remember about it.
  // Act X: whose claw it is now, and what to do.
  function drawNameCard(ctx, v, L) {
    const words = sceneWords(v.level, v.turn);
    const mask = v.level.masks?.[v.turn.part];
    const [title, kicker] = words ? [words.title, words.card] : [mask.from.name.toUpperCase(), mask.remind.toUpperCase()];
    ctx.globalAlpha = clamp01((v.phaseTime / v.phaseDur - 0.2) / 0.12); // (after BETRAYED has gone)
    drawTitleCard(
      ctx,
      {
        x: L.w / 2,
        y: L.meter.y - L.meter.word * 0.3,
        kicker,
        title,
        size: L.meter.word * 1.15,
        kickerSize: L.meter.label * 1.1,
        color: P.bone,
        maxWidth: theatre.innerWidth(L) - 24,
      },
      P,
      F,
    );
    ctx.globalAlpha = 1;
  }

  // The level opens like a play: the act, its name, two lines of stage direction.
  function drawIntro(ctx, v, L) {
    const titleSize = L.meter.word * 1.15;
    const kickY = drawTitleCard(
      ctx,
      {
        x: L.w / 2,
        y: L.hint.y,
        kicker: `ACT ${roman(v.level.id)}${v.slowTimer ? ' · SLOW TIMER' : ''}`,
        title: v.level.name.toUpperCase(),
        size: titleSize,
        kickerSize: L.meter.label * 1.15,
        color: P.bone,
        maxWidth: theatre.innerWidth(L) - 24,
      },
      P,
      F,
    );
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `400 ${Math.round(L.hint.size)}px ${F.body}`;
    ctx.fillStyle = P.boneShade;
    const y0 = kickY + L.hint.size * 1.7;
    v.level.intro.forEach((line, i) => ctx.fillText(line, L.w / 2, y0 + i * L.hint.size * 1.5));
    const pulse = v.reducedMotion ? 1 : 0.65 + 0.35 * Math.sin(v.time * 4);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = P.brass;
    ctx.font = `700 ${Math.round(L.hint.size)}px ${F.body}`;
    ctx.fillText(touchFirst(L.tall) ? 'Tap to begin' : 'Press any key to begin', L.w / 2, L.arena.cy + L.arena.step * 1.55);
    ctx.globalAlpha = 1;
  }

  return { update, draw, onMove, onClosed, onTick, onSwap, onScene, onImpact, onHeartbeat, onEnd };
}

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const roman = (n) => ROMAN[n] ?? String(n);
