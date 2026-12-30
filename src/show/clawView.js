// ACT I on stage: the red theatre, the mask, four spots on the floor, and the claw.
// When you stand under the claw the camera moves in, and a ring closes on you: gold means NOW.

import { alpha, theme } from '../theme.js';
import { createTheatre } from '../render/theatre.js';
import { drawMask, makeCrack } from '../render/mask.js';
import { drawPlayer } from '../render/player.js';
import { drawClaw } from '../render/claw.js';
import { drawMeter, drawTimerRing } from '../render/hud.js';
import { SPOT_OFFSETS, spotPosition } from '../render/layout.js';
import { LINE, clamp01, crackSeed } from './shared.js';
import { drawClosingRing } from './showHud.js';

const ANGLE = { left: -Math.PI / 2, right: Math.PI / 2, up: 0, down: Math.PI }; // the claw comes from outside
const ease = (cur, to, dt, speed) => cur + (to - cur) * (1 - Math.exp(-dt * speed));

export function createClawView(P, { reducedMotion, act }) {
  const theatre = createTheatre(P, { reducedMotion });
  const pose = { look: 'porcelain-mask', gazeX: 0, gazeY: 0, squint: 0.2, smirk: 0, shock: 0, laugh: 0, tilt: 0, nod: 0, tallies: false, cracks: [], split: 0 };
  const you = { x: 0, y: 0, hurt: 0, squash: 0 }; // in steps from the middle
  const hand = { x: 0, y: -1, lift: 0.7, angle: 0, spread: 1, stuck: 0 };
  let to = 'center';
  let target = null;
  let slam = 0; // seconds the claw stays down
  let zoom = 0;
  let meter = 0.25;
  let recoil = 0;
  let down = 0; // the mask hangs low before the last blow
  let trail = [];

  const px = (L, p) => ({ x: L.arena.cx + p.x * L.arena.step, y: L.arena.cy + p.y * L.arena.step });

  return {
    on(e, s, L, fx) {
      const at = (spot) => spotPosition(L, spot ?? 'center');
      const step = L.arena.step;
      if (e.type === 'turn') {
        to = 'center';
        target = e.guess;
        slam = 0;
      } else if (e.type === 'swap') target = e.guess;
      else if (e.type === 'inside') to = e.spot;
      else if (e.type === 'close' || e.type === 'early') {
        const from = at(e.spot);
        to = 'center';
        slam = 0.42;
        if (e.type === 'close') {
          fx.popup('CLOSE!', L.arena.cx, L.arena.cy - step * 1.02, { size: step * 0.52, color: P.brass, font: theme.font.display, weight: 900, stroke: P.night, life: 0.8, slam: true });
          fx.shards(from.x, from.y, { count: 8, color: P.brass, speed: 190, size: 4 });
          fx.shake(0.26);
        } else fx.popup('TOO EARLY', L.arena.cx, L.arena.cy - step * 1.02, { size: step * 0.34, color: P.boneShade, stroke: P.night, life: 0.7 });
      } else if (e.type === 'wound') {
        to = e.spot;
        slam = 0.5;
        pose.shock = 1;
        recoil = 1;
        pose.cracks.push({ geom: makeCrack(crackSeed(s.lies * 7 + e.amount), 0.3 + 0.14 * e.pot), grow: 0 });
        if (pose.cracks.length > 9) pose.cracks.shift();
        const g = at(e.guess);
        fx.shards(g.x, g.y, { count: 8 + 3 * e.pot, color: P.velvetLight, speed: 240, size: 5 });
        fx.shards(L.mask.cx, L.mask.cy, { count: 6 + 5 * e.pot, color: P.bone, speed: 240 + 50 * e.pot, size: 6 });
        fx.popup(`−${e.amount}`, L.mask.cx, L.mask.cy + L.mask.r * 0.2, { size: L.mask.r * (0.5 + 0.12 * e.pot), color: P.brass, stroke: P.night, font: theme.font.display, weight: 900, life: 1, slam: true });
      } else if (e.type === 'hurt') {
        target = e.spot ?? 'center';
        slam = 0.42;
        you.hurt = 1;
        pose.laugh = 1;
        const p = at(e.spot);
        const words = { late: 'TOO LATE', unsure: 'IT WASN’T SURE', slow: 'TOO SLOW', last: 'CAUGHT' }[e.why];
        fx.popup(words, L.arena.cx, L.arena.cy - step * 1.05, { size: step * 0.4, color: P.bone, stroke: P.night, font: theme.font.display, weight: 900, life: 0.9 });
        fx.popup(`−${e.amount}`, p.x, p.y - step * 0.3, { size: step * 0.4, color: P.blood, stroke: P.night, weight: 700, life: 0.8 });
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
      const [tx, ty] = SPOT_OFFSETS[to];
      const bx = you.x;
      const by = you.y;
      you.x = ease(you.x, tx, dt, calm ? 60 : 26);
      you.y = ease(you.y, ty, dt, calm ? 60 : 26);
      if (!calm && Math.hypot(you.x - bx, you.y - by) > 0.05) trail.push({ x: bx, y: by, t: 0 });
      for (const g of trail) g.t += dt;
      trail = trail.filter((g) => g.t < 0.16);
      you.hurt = Math.max(0, you.hurt - dt * 2.4);

      // the claw: it hangs outside its spot, comes closer while it shuts, and slams
      const spot = target ?? 'center';
      const inside = s.phase === 'inside';
      const near = inside ? clamp01(s.t / s.shut) : 0;
      slam = Math.max(0, slam - dt);
      const angle = ANGLE[spot] ?? 0;
      let turn = angle - hand.angle;
      while (turn > Math.PI) turn -= Math.PI * 2;
      while (turn < -Math.PI) turn += Math.PI * 2;
      hand.angle += turn * (1 - Math.exp(-dt * 20));
      const [hx, hy] = SPOT_OFFSETS[spot];
      hand.x = ease(hand.x, hx, dt, s.phase === 'last' ? 30 : 17);
      hand.y = ease(hand.y, hy, dt, s.phase === 'last' ? 30 : 17);
      const lift = slam > 0 ? 0.02 : inside ? 0.62 - 0.3 * near : 0.5;
      hand.lift = ease(hand.lift, lift, dt, slam > 0 ? 60 : 12);
      hand.spread = ease(hand.spread, slam > 0 ? 0.7 : inside ? 1.25 - 0.25 * near : 1.05, dt, 18);

      zoom = calm ? 0 : ease(zoom, inside ? 0.04 + 0.1 * near : 0, dt, inside ? 7 : 11);
      meter = ease(meter, s.sure, dt, 13);
      recoil = Math.max(0, recoil - dt * 2.6);
      down = ease(down, s.last || s.won ? 1 : 0, dt, 4);

      const look = SPOT_OFFSETS[target ?? 'center'];
      pose.gazeX = ease(pose.gazeX, look[0] * 0.9, dt, 14);
      pose.gazeY = ease(pose.gazeY, 0.45 + look[1] * 0.5, dt, 14);
      pose.squint = ease(pose.squint, clamp01((s.sure - 0.25) * 1.2) * (s.last ? 0.2 : 0.8), dt, 8);
      pose.smirk = ease(pose.smirk, inside ? 1 : s.sure >= LINE ? 0.6 : 0.1, dt, 8);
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
      if (zoom > 0.001) {
        ctx.translate(p.x, p.y);
        ctx.scale(1 + zoom, 1 + zoom);
        ctx.translate(-p.x, -p.y);
      }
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
      const lieNow = (s.phase === 'choose' && s.sure >= LINE) || s.phase === 'last';
      for (const spot of phase === 'intro' ? [] : act.options) {
        const q = spotPosition(L, spot);
        const danger = spot === target && phase === 'play';
        ctx.beginPath();
        ctx.ellipse(q.x, q.y + step * 0.2, step * 0.34, step * 0.15, 0, 0, Math.PI * 2);
        ctx.fillStyle = danger ? alpha(P.blood, 0.55) : alpha(P.night, 0.45);
        ctx.fill();
        ctx.strokeStyle = danger ? P.blood : lieNow ? P.brass : alpha(P.bone, 0.5);
        ctx.lineWidth = lieNow || danger ? 3 : 2;
        ctx.stroke();
      }

      // time to choose: a ring around you
      if ((s.phase === 'choose' || s.phase === 'last') && phase === 'play') {
        drawTimerRing(ctx, p.x, p.y, step * 0.5, 1 - s.t / s.clock, P, Math.max(3, step * 0.055));
      }

      for (const g of trail) {
        const q = px(L, g);
        ctx.globalAlpha = 0.35 * (1 - g.t / 0.16);
        drawPlayer(ctx, q.x, q.y, step * 0.42, P, { ghost: true });
      }
      ctx.globalAlpha = 1;
      const shiver = s.phase === 'inside' && !calm ? Math.sin(time * 60) * 0.012 * step : 0;
      drawPlayer(ctx, p.x + shiver, p.y, step * 0.42, P, { hurt: you.hurt, tint: P.blood, sy: 1 - you.hurt * 0.35, sx: 1 + you.hurt * 0.3, lean: (SPOT_OFFSETS[to][0] - you.x) * 0.5 });

      // the claw
      if (phase !== 'intro') {
        const len = Math.hypot(hand.x, hand.y) || 1;
        const ox = hand.x / len || 0;
        const oy = len < 0.2 ? -1 : hand.y / len;
        const inside = s.phase === 'inside';
        const rattle = calm ? 0 : (inside ? 0.035 * clamp01(s.t / s.shut) : 0.008) * step * Math.sin(time * 70);
        const cx = L.arena.cx + (hand.x + ox * hand.lift) * step + rattle;
        const cy = L.arena.cy + (hand.y + oy * hand.lift) * step;
        const size = step * (1.02 + 0.1 * s.stage);
        const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, size);
        glow.addColorStop(0, alpha(P.blood, 0.3 + 0.35 * clamp01((s.sure - 0.25) / 0.6)));
        glow.addColorStop(1, alpha(P.blood, 0));
        ctx.fillStyle = glow;
        ctx.fillRect(cx - size, cy - size, size * 2, size * 2);
        drawClaw(ctx, cx, cy, size, hand.angle, P, { spread: hand.spread });
      }

      if (s.phase === 'inside') {
        const left = s.shut - s.t;
        const golden = left <= s.window;
        drawClosingRing(ctx, p.x, p.y, step * 0.42, left / s.shut, golden, P);
        if (golden) shout(ctx, L.arena.cx, L.arena.cy + (to === 'down' ? -0.95 : 1.02) * step, 'NOW!', step * 0.55, P);
      }
      theatre.drawDust(ctx, L, time);
      theatre.drawFront(ctx, L, dpr);
      ctx.restore();

      if (phase === 'play' && s.phase !== 'last') {
        const sure = s.sure >= LINE;
        drawMeter(ctx, L.meter, { value: meter, shown: s.sure, threshold: LINE, ready: LINE, word: act.ways[s.guess] ?? '', dir: s.guess, says: s.phase === 'inside' ? 'WAIT FOR GOLD' : sure ? 'IT’S SURE · LIE NOW' : 'NOT SURE YET · GO THERE' }, P, theme.font, { time, calm });
      }
    },

    helpY: (L) => L.h * (L.tall ? 0.825 : 0.885),
    tapOrigin: (L) => ({ x: L.arena.cx, y: L.arena.cy, deadZone: L.arena.step * 0.3 }),
  };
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
