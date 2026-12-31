// The stage for two: the red theatre, four spots, one Hand and one Runner.
// Your own pick shows in the same frame. Your friend's stays hidden until both are in:
// a Hand that hasn't shown its pick prowls from side to side, a Runner stands in the middle.

import { alpha, theme } from '../theme.js';
import { createTheatre } from '../render/theatre.js';
import { drawMask } from '../render/mask.js';
import { drawPlayer } from '../render/player.js';
import { drawClaw } from '../render/claw.js';
import { SPOT_OFFSETS, spotPosition } from '../render/layout.js';
import { DUEL, SPOTS } from './rules.js';

const ANGLE = { left: -Math.PI / 2, right: Math.PI / 2, up: 0, down: Math.PI };
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (cur, to, dt, speed) => cur + (to - cur) * (1 - Math.exp(-dt * speed));

export function createDuelView(P, { reducedMotion }) {
  const theatre = createTheatre(P, { reducedMotion });
  const pose = { look: 'porcelain-mask', gazeX: 0, gazeY: 0, squint: 0.3, smirk: 0.2, shock: 0, laugh: 0, tilt: 0, nod: 0, tallies: false, cracks: [], split: 0 };
  const runner = { x: 0, y: 0, hurt: 0, at: 'center' };
  const hand = { x: 0, y: -1, lift: 0.5, angle: 0, spread: 1, at: null, down: false };
  let trail = [];

  function run(spot) {
    const [x, y] = SPOT_OFFSETS[spot];
    if (Math.hypot(x - runner.x, y - runner.y) > 0.1) {
      for (const t of [0.15, 0.5, 0.8]) trail.push({ x: runner.x + (x - runner.x) * t, y: runner.y + (y - runner.y) * t, t: 0.05 * (1 - t) });
    }
    Object.assign(runner, { x, y, at: spot });
  }
  function reach(spot, down) {
    const [x, y] = SPOT_OFFSETS[spot];
    Object.assign(hand, { x, y, at: spot, angle: ANGLE[spot], lift: down ? 0.02 : 0.5, spread: down ? 0.7 : 1.2, down });
  }

  return {
    on(e, s, L, fx) {
      const step = L.arena.step;
      if (e.type === 'turn' || e.type === 'roles') {
        runner.at = 'center';
        hand.at = null;
        hand.down = false;
      } else if (e.type === 'pick') {
        if (s.role === 'hand') reach(e.dir, false);
        else run(e.dir);
      } else if (e.type === 'show') {
        run(e.runner);
        reach(e.hand, true);
        const p = spotPosition(L, e.runner);
        const q = spotPosition(L, e.hand);
        const color = e.yours ? P.brass : P.bone;
        if (e.hit) {
          runner.hurt = 1;
          pose.laugh = 1;
          fx.shards(p.x, p.y, { count: 16, color: P.blood, speed: 260, size: 5 });
        } else {
          pose.shock = e.gold ? 1 : 0.5;
          fx.shards(q.x, q.y, { count: 8, color: P.velvetLight, speed: 220, size: 5 });
          if (e.gold) fx.shards(p.x, p.y, { count: 22, color: P.brass, speed: 300, size: 5 });
        }
        fx.popup(`+${e.points}`, p.x, p.y - step * 0.5, { size: step * (e.points > 1 ? 0.75 : 0.5), color, stroke: P.night, font: theme.font.display, weight: 900, life: 0.95 });
      }
    },

    update(dt, { s, calm, time }) {
      theatre.update(dt);
      const [tx, ty] = SPOT_OFFSETS[runner.at];
      runner.x = ease(runner.x, tx, dt, 26);
      runner.y = ease(runner.y, ty, dt, 26);
      runner.hurt = Math.max(0, runner.hurt - dt * 1.6);
      for (const g of trail) g.t += dt;
      trail = trail.filter((g) => g.t < 0.16);

      // the Hand: over its spot, or prowling
      const [hx, hy] = hand.at ? SPOT_OFFSETS[hand.at] : [calm ? 0 : Math.sin(time * 2.3) * 1.15, -1];
      hand.x = ease(hand.x, hx, dt, hand.at ? 40 : 9);
      hand.y = ease(hand.y, hy, dt, hand.at ? 40 : 9);
      const angle = hand.at ? ANGLE[hand.at] : 0;
      let turn = angle - hand.angle;
      while (turn > Math.PI) turn -= Math.PI * 2;
      while (turn < -Math.PI) turn += Math.PI * 2;
      hand.angle += turn * (1 - Math.exp(-dt * 18));
      hand.lift = ease(hand.lift, hand.down ? 0.02 : 0.5, dt, hand.down ? 60 : 12);
      hand.spread = ease(hand.spread, hand.down ? 0.7 : 1.15, dt, 16);

      pose.gazeX = ease(pose.gazeX, hand.at ? SPOT_OFFSETS[hand.at][0] * 0.9 : hand.x * 0.8, dt, 12);
      pose.gazeY = ease(pose.gazeY, 0.5, dt, 8);
      pose.squint = ease(pose.squint, s.phase === 'choose' ? 0.55 : 0.2, dt, 6);
      pose.smirk = ease(pose.smirk, s.last?.hit && s.phase === 'rest' ? 1 : 0.2, dt, 8);
      pose.shock = Math.max(0, pose.shock - dt * 1.5);
      pose.laugh = Math.max(0, pose.laugh - dt * 1.5);
      pose.tilt = calm ? 0 : pose.gazeX * 0.06;
      pose.nod = calm ? 0 : Math.sin(time * 1.3) * 0.015;
    },

    draw(ctx, { L, s, dpr, time, calm }) {
      const { cx, cy, step } = L.arena;
      theatre.drawBack(ctx, L, dpr);
      theatre.drawMaskShadow(ctx, L, 1);
      drawMask(ctx, L.mask, pose, P);

      for (const spot of SPOTS) {
        const q = spotPosition(L, spot);
        const gold = spot === s.gold && s.phase !== 'roles' && s.phase !== 'over';
        const mine = spot === s.mine && s.phase === 'choose';
        if (gold) {
          const glow = ctx.createRadialGradient(q.x, q.y + step * 0.2, 0, q.x, q.y + step * 0.2, step * 0.62);
          glow.addColorStop(0, alpha(P.brass, 0.5));
          glow.addColorStop(1, alpha(P.brass, 0));
          ctx.fillStyle = glow;
          ctx.fillRect(q.x - step, q.y - step, step * 2, step * 2);
        }
        ctx.beginPath();
        ctx.ellipse(q.x, q.y + step * 0.2, step * 0.36, step * 0.16, 0, 0, Math.PI * 2);
        ctx.fillStyle = gold ? alpha(P.brass, 0.85) : alpha(P.night, 0.45);
        ctx.fill();
        ctx.strokeStyle = mine ? P.bone : gold ? P.brass : alpha(P.bone, 0.55);
        ctx.lineWidth = mine ? 4 : 2;
        ctx.stroke();
        if (gold) label(ctx, `+${DUEL.gold}`, q.x, q.y + step * 0.21, step * 0.24, P.ink, null);
      }

      for (const g of trail) {
        ctx.globalAlpha = 0.35 * (1 - g.t / 0.16);
        drawPlayer(ctx, cx + g.x * step, cy + g.y * step, step * 0.42, P, { ghost: true });
      }
      ctx.globalAlpha = 1;
      const px = cx + runner.x * step;
      const py = cy + runner.y * step;
      drawPlayer(ctx, px, py, step * 0.42, P, { hurt: runner.hurt, tint: P.blood, sy: 1 - runner.hurt * 0.35, sx: 1 + runner.hurt * 0.3 });

      const len = Math.hypot(hand.x, hand.y) || 1;
      const shake = calm || hand.down ? 0 : step * 0.012 * Math.sin(time * 60) * (hand.at ? 1 : 0.5);
      const hx = cx + (hand.x + (hand.at ? (hand.x / len) * hand.lift : 0)) * step + shake;
      const hy = cy + (hand.y + (hand.at ? (hand.y / len) * hand.lift : -hand.lift)) * step;
      drawClaw(ctx, hx, hy, step * 1.02, hand.angle, P, { spread: hand.spread });

      // who is who
      const size = Math.max(13, step * 0.19);
      const me = s.role === 'hand';
      const caught = s.phase === 'rest' && s.last?.hit; // both in one place: only the Hand's name fits
      if (!caught) label(ctx, me ? 'FRIEND' : 'YOU', px, py + step * 0.48, size, me ? P.boneShade : P.brass, P.night);
      const side = Math.abs(hand.angle) > 0.8 && Math.abs(hand.angle) < 2.4;
      const below = Math.abs(hand.angle) >= 2.4;
      label(ctx, me ? 'YOU' : 'FRIEND', hx, hy + (side ? step * 0.52 : below ? step * 0.66 : -step * 0.5), size, me ? P.brass : P.boneShade, P.night);

      theatre.drawDust(ctx, L, time);
      theatre.drawFront(ctx, L, dpr);
    },
  };
}

export function label(ctx, text, x, y, size, color, edge, { font = theme.font.body, weight = 700, align = 'center' } = {}) {
  ctx.save();
  ctx.font = `${weight} ${Math.round(size)}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = Math.max(3, size * 0.24);
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

// The score on top: YOU 6 : 3 FRIEND, and one mark for every turn, in the colour of who got it.
export function drawScore(ctx, L, s, history, P) {
  const F = theme.font;
  const size = Math.max(26, Math.min(42, L.unit * 5.6));
  const x = L.bossBar.x;
  const y = L.tall ? L.bossBar.y + size * 0.55 : Math.max(size * 0.72, L.bossBar.y + size * 0.3);
  label(ctx, ':', x, y - size * 0.06, size, P.bone, P.night, { font: F.display, weight: 900 });
  label(ctx, String(s.me), x - size * 0.42, y, size, P.brass, P.night, { font: F.display, weight: 900, align: 'right' });
  label(ctx, String(s.friend), x + size * 0.42, y, size, P.bone, P.night, { font: F.display, weight: 900, align: 'left' });
  const small = Math.max(13, size * 0.38);
  label(ctx, 'YOU', x - size * 1.95, y, small, P.brass, P.night, { align: 'right' });
  label(ctx, 'FRIEND', x + size * 1.95, y, small, P.bone, P.night, { align: 'left' });

  const total = Math.max(DUEL.half * 2, Math.ceil((s.n + 1) / 2) * 2);
  const gap = Math.min(16, (L.w * 0.62) / total);
  const d = gap * 0.27;
  const my = y + size * 0.86;
  for (let i = 0; i < total; i++) {
    const mx = x + (i - (total - 1) / 2) * gap + (i < DUEL.half ? -gap * 0.35 : gap * 0.35);
    const h = history[i];
    ctx.beginPath();
    // yours are diamonds, your friend's are dots: not only the colour tells them apart
    if (h?.yours) {
      ctx.moveTo(mx, my - d * 1.4);
      ctx.lineTo(mx + d * 1.4, my);
      ctx.lineTo(mx, my + d * 1.4);
      ctx.lineTo(mx - d * 1.4, my);
      ctx.closePath();
    } else ctx.arc(mx, my, d, 0, Math.PI * 2);
    ctx.fillStyle = h ? (h.yours ? P.brass : P.bone) : alpha(P.night, 0.6);
    ctx.fill();
    ctx.strokeStyle = i === s.n && !h ? P.bone : alpha(P.bone, h ? 0 : 0.4);
    ctx.lineWidth = i === s.n ? 2 : 1;
    ctx.stroke();
  }
}

// What to do now, and a thin line for the time that's left.
export function drawTask(ctx, L, { title, sub, left, hot }, P) {
  const F = theme.font;
  const x = L.w / 2;
  let size = L.tall ? Math.min(34, L.w * 0.082) : Math.max(20, Math.min(40, L.h * 0.05));
  ctx.save();
  ctx.font = `900 ${size}px ${F.display}`;
  const w = ctx.measureText(title).width;
  if (w > L.w - 40) size *= (L.w - 40) / w;
  ctx.restore();
  const y = L.meter.y - size * 0.35;
  label(ctx, title, x, y, size, hot ? P.brass : P.bone, P.night, { font: F.display, weight: 900 });
  let small = Math.max(15, size * 0.48);
  ctx.save();
  ctx.font = `700 ${small}px ${F.body}`;
  const sw = ctx.measureText(sub).width;
  if (sw > L.w - 32) small *= (L.w - 32) / sw;
  ctx.restore();
  label(ctx, sub, x, y + size * 0.95, small, P.bone, P.night);
  if (left === null) return;
  const width = Math.min(260, L.w * 0.55);
  const by = y + size * 0.95 + small * 1.15;
  ctx.fillStyle = alpha(P.night, 0.7);
  ctx.fillRect(x - width / 2, by, width, 5);
  ctx.fillStyle = left < 0.34 ? P.blood : P.brass;
  ctx.fillRect(x - (width / 2) * clamp01(left), by, width * clamp01(left), 5);
}
