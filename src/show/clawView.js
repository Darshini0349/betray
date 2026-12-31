// ACT I on stage: the red theatre, the mask, four spots on the floor, and the claw.
// The claw creeps closer and shakes while you think. Go to it and it slams down at once.
// The other bosses (bosses.js) stand here too: the Twins bring a second claw, the Conductor hides its
// claw until it's sure and closes your last spot, and the Actor's eyes stare at you when its claw is fake.

import { alpha, theme } from '../theme.js';
import { createTheatre } from '../render/theatre.js';
import { drawMask, makeCrack } from '../render/mask.js';
import { drawPlayer } from '../render/player.js';
import { drawClaw } from '../render/claw.js';
import { drawMeter } from '../render/hud.js';
import { SPOT_OFFSETS, spotPosition } from '../render/layout.js';
import { LINE, clamp01, crackSeed, SPARED } from './shared.js';

const ANGLE = { left: -Math.PI / 2, right: Math.PI / 2, up: 0, down: Math.PI }; // the claw comes from outside
// How little time is left to choose: 0 for the first half, then up to 1.
const hurry = (s) => (s.phase === 'choose' || s.phase === 'last' ? clamp01((s.t / s.clock) * 2 - 1) : 0);
const ease = (cur, to, dt, speed) => cur + (to - cur) * (1 - Math.exp(-dt * speed));

// NO METER (twists.js): only its face tells how sure it is.
const isBlind = (act) => act.twists?.includes('blind') ?? false;

export function createClawView(P, { reducedMotion, act }) {
  const blind = isBlind(act);
  const theatre = createTheatre(P, { reducedMotion });
  const pose = { look: act.look ?? 'porcelain-mask', stare: 0, gazeX: 0, gazeY: 0, squint: 0.2, smirk: 0, shock: 0, laugh: 0, tilt: 0, nod: 0, tallies: false, cracks: [], split: 0 };
  const you = { x: 0, y: 0, hurt: 0, squash: 0 }; // in steps from the middle
  // at: the spot it waits over (null: hidden). x, y in steps from the middle.
  const newHand = () => ({ at: null, x: 0, y: -1, lift: 0.7, angle: 0, spread: 1, alpha: 0 });
  const hands = [newHand(), newHand()];
  let to = 'center';
  let lastBlow = false;
  let refused = 9; // seconds since you tried the closed spot
  let slam = 0; // seconds the claw stays down
  let meter = 0.25;
  let recoil = 0;
  let down = 0; // the mask hangs low before the last blow
  let trail = [];
  let crashed = 0; // seconds the Twins' claws stay tangled

  // Your last spot is closed: a no-entry sign. It shakes if you try it.
  function drawClosed(ctx, x, y, w, calm) {
    const tried = refused < 0.4;
    ctx.save();
    ctx.translate(x + (calm || !tried ? 0 : Math.sin(refused * 60) * Math.exp(-refused * 9) * w * 0.25), y);
    ctx.beginPath();
    ctx.ellipse(0, 0, w, w * 0.44, 0, 0, Math.PI * 2);
    ctx.fillStyle = P.night;
    ctx.fill();
    ctx.strokeStyle = ctx.fillStyle = tried ? P.bone : P.boneDim;
    ctx.lineWidth = Math.max(2, w * 0.09);
    ctx.stroke();
    ctx.fillRect(-w * 0.6, -w * 0.09, w * 1.2, w * 0.18);
    ctx.restore();
  }

  // Where it looks: at its claw. A fake: straight at you.
  function gaze(s) {
    if (s.fake && s.phase === 'choose') return [0, 0];
    const [x, y] = SPOT_OFFSETS[hands[0].at ?? 'center'];
    return [x * 0.9, act.look === 'actor' ? y : 0.45 + y * 0.5];
  }

  // The claws wait over these spots. While the Twins agree, both hang over the same one.
  function wait(claws) {
    hands.forEach((hand, i) => {
      const at = claws[i] ?? (act.they && claws[0] !== 'center' && !lastBlow ? claws[0] : null) ?? null;
      if (at && hand.alpha < 0.05) [hand.x, hand.y] = SPOT_OFFSETS[at]; // it comes out right there
      hand.at = at;
    });
  }

  // A press is answered in the same frame: you are there, and so are the claws. Shadows show the way you came.
  function strike(yours, claws) {
    const [x, y] = SPOT_OFFSETS[yours];
    for (const t of [0.15, 0.5, 0.8]) trail.push({ x: you.x + (x - you.x) * t, y: you.y + (y - you.y) * t, t: 0.05 * (1 - t) });
    [you.x, you.y] = [x, y];
    to = yours;
    wait(claws);
    for (const hand of hands) {
      if (!hand.at) continue;
      [hand.x, hand.y] = SPOT_OFFSETS[hand.at];
      Object.assign(hand, { angle: ANGLE[hand.at] ?? 0, lift: 0.02, spread: 0.7, alpha: 1 });
    }
  }

  const px = (L, p) => ({ x: L.arena.cx + p.x * L.arena.step, y: L.arena.cy + p.y * L.arena.step });

  return {
    on(e, s, L, fx) {
      const at = (spot) => spotPosition(L, spot ?? 'center');
      const step = L.arena.step;
      if (e.type === 'heal') {
        fx.popup(`+${e.amount}`, L.mask.cx + L.mask.r * 1.25, L.mask.cy, { size: L.mask.r * (e.amount > 3 ? 0.5 : 0.34), color: P.blood, stroke: P.night, weight: 700, life: 0.9 });
      } else if (e.type === 'turn') {
        to = 'center';
        lastBlow = s.last;
        wait(s.claws);
        slam = 0;
        if (act.look === 'actor') {
          // its eyes are all you have, so they are clear at once
          pose.stare = e.fake ? 0.6 : 0;
          pose.shock = pose.laugh = 0;
          [pose.gazeX, pose.gazeY] = gaze(s);
        }
      } else if (e.type === 'swap') wait(s.claws);
      else if (e.type === 'blocked') refused = 0;
      else if (e.type === 'grab') {
        // it was waiting for you: down it comes, now
        const p = at(e.spot);
        strike(e.spot, s.claws.length ? s.claws : [e.spot]);
        slam = 0.4;
        you.hurt = 0.75;
        fx.shards(p.x, p.y, { count: 7, color: P.blood, speed: 210, size: 4 });
        fx.popup(e.spared ? SPARED : `−${e.amount}`, p.x, p.y - step * 0.3, { size: step * (e.spared ? 0.26 : 0.36), color: P.blood, stroke: P.night, weight: 700, life: 0.6 });
      } else if (e.type === 'wound') {
        strike(e.spot, s.claws);
        slam = 0.5;
        if (e.crash) {
          // both missed you, and they meet in the middle
          hands.forEach((hand, i) => Object.assign(hand, { x: i ? 0.2 : -0.2, y: 0, angle: i ? 0.9 : -0.9, lift: 0.1 }));
          crashed = 0.5;
          fx.shards(L.arena.cx, L.arena.cy, { count: 26, color: P.bone, speed: 320, size: 6 });
        } else if (e.fake) {
          // you walked into it, and there was nothing there
          Object.assign(hands[0], { lift: 0.9, spread: 1.5, alpha: 0.75 });
          slam = 0;
          hands[0].at = null;
        }
        pose.shock = 1;
        recoil = 1;
        pose.cracks.push({ geom: makeCrack(crackSeed(s.lies * 7 + e.amount), 0.3 + 0.14 * e.pot), grow: 0 });
        if (pose.cracks.length > 9) pose.cracks.shift();
        const g = at(e.crash ? null : e.guess);
        fx.shards(g.x, g.y, { count: 8 + 3 * e.pot, color: P.velvetLight, speed: 240, size: 5 });
        fx.shards(L.mask.cx, L.mask.cy, { count: 6 + 5 * e.pot, color: P.bone, speed: 240 + 50 * e.pot, size: 6 });
        // (the Actor's number stays off its face)
        const beside = act.look === 'actor';
        fx.popup(`−${e.amount}`, L.mask.cx + (beside ? L.mask.r * 1.35 : 0), L.mask.cy + L.mask.r * (beside ? -0.35 : 0.2), { size: L.mask.r * (beside ? 0.4 + 0.05 * e.pot : 0.5 + 0.12 * e.pot), color: P.brass, stroke: P.night, font: theme.font.display, weight: 900, life: 1, slam: true });
      } else if (e.type === 'hurt') {
        // small: it costs a little, and you keep your lie (the Conductor's notes, splitting the Twins)
        const small = e.lost === 1 && (e.why === 'split' || (e.why === 'unsure' && act.look === 'conductor'));
        if (small) strike(e.spot, s.claws);
        else wait([e.spot ?? 'center']);
        slam = small ? 0.25 : 0.42;
        you.hurt = small ? 0.5 : 1;
        pose.laugh = small ? 0 : 1;
        const p = at(e.spot);
        const words = { unsure: small ? '' : act.they ? 'THEY WEREN’T SURE' : 'IT WASN’T SURE', slow: 'TOO SLOW', last: 'CAUGHT', tricked: 'IT WAS FAKE', split: '' }[e.why]; // (the meter says that they split)
        if (words) fx.popup(words, L.arena.cx, L.arena.cy - step * 1.05, { size: step * 0.4, color: P.bone, stroke: P.night, font: theme.font.display, weight: 900, life: 0.9 });
        fx.popup(e.spared ? SPARED : `−${e.amount}`, p.x, p.y - step * 0.3, { size: step * (e.spared ? 0.26 : 0.4), color: P.blood, stroke: P.night, weight: 700, life: 0.8 });
        if (e.lost > 1) fx.popup(`LIE ×${e.lost} LOST`, L.arena.cx, L.arena.cy + step * 0.75, { size: step * 0.27, color: P.boneShade, stroke: P.night, life: 0.9 });
      } else if (e.type === 'angry') {
        pose.shock = 0;
        fx.shake(0.8);
      } else if (e.type === 'final') {
        to = e.spot;
        slam = 9;
        pose.shock = 1;
        fx.shards(L.mask.cx, L.mask.cy, { count: 60, color: P.bone, speed: 520, size: 9 });
      } else if (e.type === 'recover') pose.shock = 0;
    },

    update(dt, { s, calm, time }) {
      theatre.update(dt);
      refused += dt;
      crashed = Math.max(0, crashed - dt);
      const [tx, ty] = SPOT_OFFSETS[to];
      const bx = you.x;
      const by = you.y;
      you.x = ease(you.x, tx, dt, calm ? 60 : 45);
      you.y = ease(you.y, ty, dt, calm ? 60 : 45);
      if (!calm && Math.hypot(you.x - bx, you.y - by) > 0.05) trail.push({ x: bx, y: by, t: 0 });
      for (const g of trail) g.t += dt;
      trail = trail.filter((g) => g.t < 0.16);
      you.hurt = Math.max(0, you.hurt - dt * 2.4);

      // the claws: they hang outside their spots, creep closer while you think, and slam
      const near = hurry(s);
      slam = Math.max(0, slam - dt);
      for (const hand of hands) {
        hand.alpha = ease(hand.alpha, hand.at ? 1 : 0, dt, hand.at ? 30 : 9);
        if (!hand.at || crashed > 0) continue;
        let turn = (ANGLE[hand.at] ?? 0) - hand.angle;
        while (turn > Math.PI) turn -= Math.PI * 2;
        while (turn < -Math.PI) turn += Math.PI * 2;
        hand.angle += turn * (1 - Math.exp(-dt * 20));
        const [hx, hy] = SPOT_OFFSETS[hand.at];
        hand.x = ease(hand.x, hx, dt, s.phase === 'last' ? 30 : 17);
        hand.y = ease(hand.y, hy, dt, s.phase === 'last' ? 30 : 17);
        const lift = slam > 0 ? 0.02 : 0.56 - 0.26 * near;
        hand.lift = ease(hand.lift, lift, dt, slam > 0 ? 90 : 14);
        hand.spread = ease(hand.spread, slam > 0 ? 0.7 : 1.05 + 0.2 * near, dt, slam > 0 ? 40 : 18);
      }

      meter = ease(meter, s.sure, dt, 13);
      recoil = Math.max(0, recoil - dt * 2.6);
      down = ease(down, s.last || s.won ? 1 : 0, dt, 4);

      const look = gaze(s);
      pose.stare = ease(pose.stare, s.fake && s.phase === 'choose' ? 1 : 0, dt, 25);
      pose.gazeX = ease(pose.gazeX, look[0], dt, 14);
      pose.gazeY = ease(pose.gazeY, look[1], dt, 14);
      pose.squint = ease(pose.squint, clamp01((s.sure - 0.25) * 1.2) * (s.last ? 0.2 : 0.8), dt, 8);
      if (blind) pose.smirk = ease(pose.smirk, s.sure >= LINE ? 1 : 0, dt, 25); // now its smile is all you have: never a false one
      else pose.smirk = ease(pose.smirk, s.result === 'grab' ? 1 : s.sure >= LINE ? 0.6 : 0.1, dt, 8);
      pose.shock = s.won ? 1 : Math.max(0, pose.shock - dt * 1.7);
      pose.laugh = s.over && !s.won ? 1 : Math.max(0, pose.laugh - dt * 1.9);
      const angry = s.stage * 0.02;
      pose.tilt = calm ? 0 : pose.gazeX * 0.06 + Math.sin(time * (3 + 4 * s.stage)) * angry + recoil * Math.sin(recoil * 24) * 0.12 + down * 0.16;
      pose.nod = (calm ? 0 : -recoil * 0.14 + Math.sin(time * 1.3) * 0.015) + down * 0.2;
      for (const c of pose.cracks) c.grow = Math.min(1, c.grow + dt * 5);
      pose.split = s.won ? 0 : 0;
    },

    draw(ctx, { L, s, dpr, time, calm, phase, slow }) {
      const step = L.arena.step;
      const p = px(L, you);
      ctx.save();
      theatre.drawBack(ctx, L, dpr);
      // the light turns red as it gets angry
      if (s.stage > 0) {
        const flick = calm ? 1 : 0.8 + 0.2 * Math.sin(time * 17) * Math.sin(time * 7.3);
        const g = ctx.createRadialGradient(L.w / 2, L.h * 0.45, 0, L.w / 2, L.h * 0.45, L.h * 0.9);
        g.addColorStop(0, alpha(P.blood, 0.13 * s.stage * flick));
        g.addColorStop(1, alpha(P.blood, 0));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, L.w, L.h);
      }
      theatre.drawMaskShadow(ctx, L, 1);
      drawMask(ctx, L.mask, pose, P);

      // the four spots: a red one under the claw, gold edges where a lie would work
      const gold = !blind && (act.gold ? act.gold(s) : s.sure >= LINE);
      const lieNow = (s.phase === 'choose' && gold) || s.phase === 'last';
      for (const spot of phase === 'intro' ? [] : act.options) {
        const q = spotPosition(L, spot);
        const danger = phase === 'play' && !crashed && hands.some((hand) => hand.at === spot);
        if (spot === s.closed && s.phase === 'choose') {
          drawClosed(ctx, q.x, q.y + step * 0.2, step * 0.34, calm);
          continue;
        }
        ctx.beginPath();
        ctx.ellipse(q.x, q.y + step * 0.2, step * 0.34, step * 0.15, 0, 0, Math.PI * 2);
        ctx.fillStyle = danger ? alpha(P.blood, 0.5 + 0.4 * hurry(s)) : alpha(P.night, 0.45);
        ctx.fill();
        ctx.strokeStyle = danger ? P.blood : lieNow ? P.brass : alpha(P.bone, 0.5);
        ctx.lineWidth = lieNow || danger ? 3 : 2;
        ctx.stroke();
      }

      for (const g of trail) {
        const q = px(L, g);
        ctx.globalAlpha = 0.35 * (1 - g.t / 0.16);
        drawPlayer(ctx, q.x, q.y, step * 0.42, P, { ghost: true });
      }
      ctx.globalAlpha = 1;
      drawPlayer(ctx, p.x, p.y, step * 0.42, P, { hurt: you.hurt, tint: P.blood, sy: 1 - you.hurt * 0.35, sx: 1 + you.hurt * 0.3, lean: (SPOT_OFFSETS[to][0] - you.x) * 0.5 });

      // the claws (Comedy's wears a jester's cuff, and stands a little beside the other one)
      hands.forEach((hand, i) => {
        if (phase === 'intro' || hand.alpha < 0.02) return;
        const len = Math.hypot(hand.x, hand.y) || 1;
        const ox = hand.x / len || 0;
        const oy = len < 0.2 ? -1 : hand.y / len;
        const rattle = calm || slam > 0 ? 0 : (0.006 + 0.04 * hurry(s)) * step * Math.sin(time * 70);
        // two over one spot: side by side
        const pair = !crashed && hands[0].at && hands[0].at === hands[1].at ? (i ? 0.24 : -0.24) : 0;
        const cx = L.arena.cx + (hand.x + ox * hand.lift - oy * pair) * step + rattle;
        const cy = L.arena.cy + (hand.y + oy * hand.lift + ox * pair) * step;
        const size = step * (1.02 + 0.1 * s.stage) * (pair ? 0.86 : 1);
        const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, size);
        glow.addColorStop(0, alpha(P.blood, 0.3 + 0.35 * clamp01((s.sure - 0.25) / 0.6)));
        glow.addColorStop(1, alpha(P.blood, 0));
        ctx.fillStyle = glow;
        ctx.fillRect(cx - size, cy - size, size * 2, size * 2);
        drawClaw(ctx, cx, cy, size, hand.angle, P, { spread: hand.spread, alpha: hand.alpha, cuff: i === 1 });
      });

      theatre.drawDust(ctx, L, time);
      theatre.drawFront(ctx, L, dpr);
      ctx.restore();

      if (phase === 'play' && s.phase !== 'last') {
        const says = blind ? '' : act.says ? act.says(s) : s.sure >= LINE ? 'IT’S SURE · LIE NOW' : 'NOT SURE YET · GO THERE';
        const shows = s.claws.length > 0; // the Conductor keeps its guess to itself until its claw is out
        if (blind) drawNoMeter(ctx, L.meter, act.ways[s.guess], s.watch ? 'REAL OR FAKE? · WATCH ITS EYES' : 'WHEN IT SMILES, IT’S SURE', P);
        else drawMeter(ctx, L.meter, { value: meter, shown: s.sure, threshold: LINE, ready: LINE, word: shows ? act.ways[s.guess] : 'LISTENING', dir: shows ? s.guess : null, says }, P, theme.font, { time, calm });
      }
    },

    helpY: (L) => L.h * (L.tall ? 0.825 : 0.885),
    tapOrigin: (L) => ({ x: L.arena.cx, y: L.arena.cy, deadZone: L.arena.step * 0.3 }),
  };
}

// In the meter's place: where it waits, and where to look.
function drawNoMeter(ctx, m, word, says, P) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = P.bone;
  ctx.font = `700 ${Math.round(m.word)}px ${theme.font.display}`;
  ctx.fillText(word, m.x, m.y - m.word * (m.stacked ? 0.86 : 0.1));
  ctx.font = `700 ${Math.round(m.label)}px ${theme.font.body}`;
  ctx.fillText(says, m.x, m.y + m.word * (m.stacked ? 0.1 : 0.75));
  ctx.restore();
}

export function shout(ctx, x, y, text, size, P, color = P.brass) {
  ctx.save();
  ctx.font = `900 ${Math.round(size)}px ${theme.font.display}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = P.night;
  ctx.lineWidth = size * 0.2;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}
