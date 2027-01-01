// ACT II on stage: you run over the roofs at night, seen from behind. The mask flies ahead and
// looks back at you. Chimneys grow out of the dark, and its claw comes down beside one of them.
//
// Depth: z = 1 is you, bigger is further away. Everything is drawn at 1/z of its size.

import { alpha, theme } from '../theme.js';
import { drawMask, makeCrack } from '../render/mask.js';
import { drawClaw } from '../render/claw.js';
import { drawMeter } from '../render/hud.js';
import { LINE, clamp01, crackSeed, SPARED } from './shared.js';
import { drawClosingRing } from './showHud.js';
import { shout } from './clawView.js';

const SPEED = 5; // depth per second
const LANE = 0.62; // how far left and right are, in half roofs
const FAR = 15;
const ease = (cur, to, dt, speed) => cur + (to - cur) * (1 - Math.exp(-dt * speed));

export function chaseLayout(L) {
  const { w, h, tall } = L;
  // The meter goes to the top here: the middle of the screen is where the chimneys come from.
  const meter = { ...L.meter, y: tall ? L.playerBar.y + L.meter.word * 1.5 + 14 : L.bossBar.y + L.meter.word * 0.95 + 8 };
  const under = meter.y + L.meter.height / 2 + L.meter.label * 2;
  const horizon = h * (tall ? 0.42 : 0.44);
  const r = Math.min(L.mask.r, (horizon - under) * 0.46);
  return { cx: w / 2, horizon, meter, feet: h * (tall ? 0.79 : 0.82), help: h * (tall ? 0.832 : 0.885), half: Math.min(w * (tall ? 0.46 : 0.3), h * 0.5), size: Math.min(h * 0.12, w * 0.17), mask: { cx: w / 2, cy: under + (horizon - under) * 0.5, r } };
}

export function createChaseView(P, { reducedMotion, act }) {
  const pose = { look: 'porcelain-mask', gazeX: 0, gazeY: 0.5, squint: 0.3, smirk: 0.2, shock: 0, laugh: 0, tilt: 0, nod: 0, tallies: false, cracks: [1, 2, 3, 4].map((n) => ({ geom: makeCrack(crackSeed(n), 0.75), grow: 1 })) };
  const me = { x: 0, air: 0, jump: -1, hurt: 0, fall: 0, stride: 0, flip: 0 };
  let scroll = 0;
  let block = null; // the chimney: { z, claws, closed, struck, broken, shard }
  let old = null; // the last one, flying past you
  let grab = 0;
  let meter = 0.33;
  let near = 0; // 0 far ahead .. 1 you've caught it
  let recoil = 0;
  let leap = 0;
  let flash = 0;
  let sky = null;
  let skyKey = '';
  const city = Array.from({ length: 22 }, (_, i) => ({ side: i % 2 ? 1 : -1, z: 1 + ((i * 0.73) % 11) + i * 0.02, x: 1.55 + ((i * 37) % 10) / 14, w: 0.75 + ((i * 53) % 10) / 16, top: 0.15 + ((i * 71) % 10) / 6.5, seed: i * 17 + 3 }));
  const rain = Array.from({ length: 70 }, (_, i) => ({ x: (i * 0.6180339) % 1, y: (i * 0.41421) % 1, v: 1.4 + ((i * 13) % 10) / 12 }));

  const spot = (V, x, z, up = 0) => ({ x: V.cx + (x * V.half) / z, y: V.horizon + (V.feet - V.horizon - up * V.half) / z });

  function on(e, s, L, fx) {
    const V = chaseLayout(L);
    const top = { x: V.cx, y: V.feet - V.size * 2.15 };
    const words = (text, color, big = 1) => fx.popup(text, top.x, top.y, { size: V.size * 0.42 * big, color, stroke: P.night, font: theme.font.display, weight: 900, life: 0.85, slam: big > 1, rise: 26 });
    if (e.type === 'chimney') {
      if (block) old = block;
      block = { z: FAR, claws: e.claws, closed: e.closed, broken: false, struck: 0, shard: s.shard };
    } else if (e.type === 'turn') {
      if (e.way === 'up') me.jump = 0;
    } else if (e.type === 'close') {
      grab = 0.4;
      block.struck = 1;
      words('CLOSE!', P.brass, 1.15);
      fx.shards(V.cx + LANE * V.half * side(e.spot), V.feet - V.size * 0.4, { count: 10, color: P.brass, speed: 230, size: 4 });
      fx.shake(0.3);
    } else if (e.type === 'wound') {
      block.struck = 1;
      block.broken = e.claws.includes('up');
      pose.shock = 1;
      recoil = 1;
      for (const c of e.claws) fx.shards(V.cx + LANE * V.half * side(c), V.feet - V.size * 0.5, { count: Math.round((12 + 6 * e.pot) / e.claws.length), color: P.velvetLight, speed: 360, size: 8 });
      fx.shards(V.mask.cx, V.mask.cy, { count: 5 + 5 * e.pot, color: P.bone, speed: 260, size: 6 });
      pose.cracks.push({ geom: makeCrack(crackSeed(s.lies * 7 + e.amount), 0.3 + 0.12 * e.pot), grow: 0 });
      if (pose.cracks.length > 11) pose.cracks.splice(4, 1);
      fx.popup(`−${e.amount}`, V.mask.cx, V.mask.cy + V.mask.r * 0.2, { size: V.mask.r * (0.5 + 0.12 * e.pot), color: P.brass, stroke: P.night, font: theme.font.display, weight: 900, life: 1, slam: true });
      words('YOU GAIN ON IT', P.bone, 0.8);
    } else if (e.type === 'hurt') {
      me.hurt = 1;
      pose.laugh = 1;
      if (block) {
        block.struck = 1;
        if (e.why === 'crash') block.broken = true;
      }
      const hole = e.why === 'closed' && e.spot !== 'up';
      if (hole) me.fall = 1;
      words({ closed: hole ? 'A HOLE!' : 'TOO HIGH!',  crash: 'CRASH!', early: 'TOO EARLY', late: 'TOO LATE' }[e.why] ?? 'CAUGHT', P.bone, 1);
      fx.popup(e.spared ? SPARED : `−${e.amount}`, V.cx, V.feet - V.size * 1.2, { size: V.size * 0.4, color: P.blood, stroke: P.night, weight: 700, life: 0.8 });
      fx.shards(V.cx, V.feet - V.size * 0.5, { count: 18, color: P.velvetLight, speed: 300, size: 7 });
    } else if (e.type === 'heal') {
      fx.popup(`+${e.amount}`, V.mask.cx - V.mask.r * 1.5, V.mask.cy, { size: V.size * 0.4, color: P.blood, stroke: P.night, weight: 700, life: 0.9 });
    } else if (e.type === 'safe') words('SAFE', P.boneShade, 0.65);
    else if (e.type === 'shard') {
      fx.popup('+ SHARD', V.cx + LANE * V.half * side(e.spot) * 0.8, V.feet - V.size * 1.5, { size: V.size * 0.27, color: P.bone, stroke: P.night, life: 0.8 });
    } else if (e.type === 'angry') {
      flash = 1;
      fx.shake(0.8);
    } else if (e.type === 'leap') {
      old = block;
      block = null;
      leap = 0.001;
    } else if (e.type === 'recover') leap = 0;
    else if (e.type === 'final') {
      me.jump = 0;
      me.flip = 1;
      pose.shock = 1;
      fx.shards(V.mask.cx, V.mask.cy + V.mask.r, { count: 60, color: P.bone, speed: 540, size: 9 });
    }
  }

  const side = (way) => (way === 'left' ? -1 : way === 'right' ? 1 : 0);

  function update(dt, { s, dt: gdt, calm, slow, phase }) {
    const pace = (SPEED * (1 + 0.22 * s.stage)) / slow;
    // Time stands still while the live help waits for you: then the roof stands still too.
    const go = phase === 'end' ? dt * (s.won ? 0.6 : 0.25) : gdt;
    scroll += go * pace;
    if (s.phase === 'come' && block) block.z = 1 + (s.clock - s.t) * pace * 0.9;
    else if (block) block.z -= go * pace * 0.9;
    if (old) old.z -= go * pace * 0.9;
    if (old && old.z < 0.3) old = null;
    if (block && block.z < 0.3) block = null;
    for (const b of city) {
      b.z -= go * pace * 0.8;
      if (b.z < 0.55) b.z += 11.5;
    }
    grab = Math.max(0, grab - dt);
    me.hurt = Math.max(0, me.hurt - dt * 1.8);
    me.fall = Math.max(0, me.fall - dt * 2.2);
    const back = s.phase === 'run' && s.t > 0.16;
    me.x = ease(me.x, s.way && !back ? side(s.way) * LANE : 0, dt, calm ? 40 : back ? 9 : 20);
    if (me.jump >= 0) {
      me.jump += (go || 0) / (0.52 * slow);
      me.air = s.won ? Math.min(1.6, me.jump * 1.5) : Math.sin(Math.PI * clamp01(me.jump)) * 0.78;
      if (me.jump >= 1 && !s.won) {
        // it's still in the air until the chimney has passed under it
        if (block && s.phase === 'come' && s.way === 'up') {
          me.jump = 0.6;
        } else {
          me.jump = -1;
          me.air = 0;
        }
      }
    }
    me.stride += go * (13 + 3 * s.stage);
    near = ease(near, s.last || s.won ? 1 : clamp01(1 - s.boss / 100) * 0.72, dt, 3);
    if (leap > 0) leap = Math.min(1, leap + go * 2.2);
    meter = ease(meter, s.sure, dt, 13);
    recoil = Math.max(0, recoil - dt * 2.4);
    flash = Math.max(0, flash - dt * 1.6);
    if (s.stage === 2 && !calm && Math.random() < dt * 0.35) flash = 0.7;
    const aim = side(s.phase === 'come' ? s.guess : null);
    pose.gazeX = ease(pose.gazeX, aim * 0.8, dt, 10);
    pose.gazeY = ease(pose.gazeY, s.guess === 'up' ? 0.15 : 0.6, dt, 10);
    pose.squint = ease(pose.squint, clamp01((s.sure - 0.3) * 1.2) * 0.8, dt, 8);
    pose.smirk = ease(pose.smirk, s.sure >= LINE ? 0.7 : 0.15, dt, 8);
    pose.shock = s.won || s.last ? Math.max(pose.shock, 0.55) : Math.max(0, pose.shock - dt * 1.7);
    pose.laugh = s.over && !s.won ? 1 : Math.max(0, pose.laugh - dt * 1.7);
    for (const c of pose.cracks) c.grow = Math.min(1, c.grow + dt * 5);
  }

  function paintSky(L, V, dpr) {
    const key = `${L.w}x${L.h}@${dpr}`;
    if (key === skyKey) return;
    skyKey = key;
    sky = document.createElement('canvas');
    sky.width = Math.round(L.w * dpr);
    sky.height = Math.round(L.h * dpr);
    const c = sky.getContext('2d');
    c.scale(dpr, dpr);
    const g = c.createLinearGradient(0, 0, 0, V.horizon * 1.05);
    g.addColorStop(0, P.bgDeep);
    g.addColorStop(0.65, P.bg);
    g.addColorStop(1, '#3a3560');
    c.fillStyle = g;
    c.fillRect(0, 0, L.w, L.h);
    // stars, a big moon behind the mask, thin clouds
    for (let i = 0; i < 90; i++) {
      c.fillStyle = alpha(P.light, 0.15 + ((i * 37) % 10) / 22);
      const r = 0.6 + ((i * 7) % 5) / 5;
      c.beginPath();
      c.arc(((crackSeed(i) % 997) / 997) * L.w, ((crackSeed(i + 400) % 991) / 991) * V.horizon * 0.9, r, 0, Math.PI * 2);
      c.fill();
    }
    const mr = V.mask.r * 2.05;
    const halo = c.createRadialGradient(V.cx, V.mask.cy, mr * 0.8, V.cx, V.mask.cy, mr * 2.6);
    halo.addColorStop(0, alpha(P.light, 0.26));
    halo.addColorStop(1, alpha(P.light, 0));
    c.fillStyle = halo;
    c.fillRect(0, 0, L.w, V.horizon * 1.2);
    const moon = c.createRadialGradient(V.cx - mr * 0.3, V.mask.cy - mr * 0.3, 0, V.cx, V.mask.cy, mr);
    moon.addColorStop(0, '#b9c9ea');
    moon.addColorStop(1, '#7488b8');
    c.fillStyle = moon;
    c.beginPath();
    c.arc(V.cx, V.mask.cy, mr, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = alpha('#5a6da0', 0.45);
    for (const [x, y, r] of [[-0.45, 0.35, 0.16], [0.5, -0.4, 0.2], [0.35, 0.55, 0.1], [-0.6, -0.25, 0.11]]) {
      c.beginPath();
      c.arc(V.cx + x * mr, V.mask.cy + y * mr, r * mr, 0, Math.PI * 2);
      c.fill();
    }
    // the far town
    let x = -10;
    let i = 0;
    while (x < L.w + 10) {
      const bw = L.w * (0.03 + ((i * 29) % 10) / 260);
      const bh = V.horizon * (0.1 + ((i * 47) % 10) / 62);
      c.fillStyle = i % 2 ? '#0c1730' : '#101d3a';
      c.fillRect(x, V.horizon - bh, bw + 1, bh + 4);
      if (i % 3 === 0) {
        c.beginPath();
        c.moveTo(x, V.horizon - bh);
        c.lineTo(x + bw / 2, V.horizon - bh - bw * 0.7);
        c.lineTo(x + bw, V.horizon - bh);
        c.fill();
      }
      c.fillStyle = alpha('#ffcf7a', 0.5);
      for (let k = 0; k < 3; k++) if ((i * 7 + k * 5) % 4 === 0) c.fillRect(x + bw * (0.2 + 0.25 * k), V.horizon - bh * (0.75 - 0.2 * k), Math.max(1.5, bw * 0.09), Math.max(2, bw * 0.13));
      x += bw;
      i++;
    }
    // the dark street under the roofs
    const deep = c.createLinearGradient(0, V.horizon, 0, L.h);
    deep.addColorStop(0, '#1a2748');
    deep.addColorStop(0.35, P.bgDeep);
    deep.addColorStop(1, P.night);
    c.fillStyle = deep;
    c.fillRect(0, V.horizon, L.w, L.h - V.horizon);
  }

  const fog = (z) => clamp01((z - 2) / 9); // far things fade into the night

  function drawBuilding(ctx, V, b) {
    const zf = Math.max(0.56, b.z);
    const zb = zf + 0.85;
    const inner = b.side * b.x;
    const outer = b.side * (b.x + b.w);
    const a = spot(V, inner, zf, b.top);
    const c = spot(V, outer, zf, b.top);
    const d = spot(V, inner, zb, b.top);
    const foot = spot(V, inner, zf, -2.4).y;
    const footB = spot(V, inner, zb, -2.4).y;
    const f = fog(b.z);
    ctx.globalAlpha = clamp01((11.5 - b.z) / 2.5);
    // the wall that faces the street
    ctx.fillStyle = shade('#0a1530', '#1a2748', f);
    poly(ctx, [[a.x, a.y], [d.x, d.y], [d.x, footB], [a.x, foot]]);
    ctx.fillStyle = shade('#13213f', '#22315a', f);
    poly(ctx, [[a.x, a.y], [c.x, c.y], [c.x, foot], [a.x, foot]]);
    // its roof's edge in the moonlight
    ctx.strokeStyle = alpha(P.light, 0.34 * (1 - f));
    ctx.lineWidth = Math.max(1, 3.5 / zf);
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.lineTo(a.x, a.y);
    ctx.lineTo(d.x, d.y);
    ctx.stroke();
    // windows
    const ww = ((b.w * V.half) / zf) * 0.15;
    for (let i = 0; i < 9; i++) {
      if ((b.seed * (i + 3)) % 5 > 1) continue;
      const wx = a.x + (c.x - a.x) * (0.2 + (i % 3) * 0.26);
      const wy = a.y + ((0.3 + Math.floor(i / 3) * 0.42) * V.half) / zf;
      ctx.fillStyle = alpha('#ffcf7a', 0.75 * (1 - f * 0.6));
      ctx.fillRect(wx, wy, ww, ww * 1.35);
    }
    ctx.globalAlpha = 1;
  }

  function drawRoof(ctx, V, L) {
    const n = 0.42;
    const a = spot(V, -1, n);
    const b = spot(V, 1, n);
    const c = spot(V, 1, FAR);
    const d = spot(V, -1, FAR);
    // the wall under the roof's edges
    ctx.fillStyle = '#070d1c';
    for (const x of [-1, 1]) {
      const p = spot(V, x, n);
      const q = spot(V, x, FAR);
      poly(ctx, [[p.x, p.y], [q.x, q.y], [spot(V, x * 0.96, FAR, -1.2).x, spot(V, x, FAR, -1.2).y], [p.x, spot(V, x, n, -1.2).y]]);
    }
    const g = ctx.createLinearGradient(0, V.horizon, 0, L.h);
    g.addColorStop(0, '#2b3b68');
    g.addColorStop(0.25, '#22305a');
    g.addColorStop(1, '#131d3a');
    ctx.fillStyle = g;
    poly(ctx, [[a.x, a.y], [b.x, b.y], [c.x, c.y], [d.x, d.y]]);
    // rows of tiles run toward you: this is where the speed comes from
    const row = 0.7;
    const first = row - (scroll % row);
    const count = Math.floor(scroll / row);
    for (let i = Math.floor((FAR - n) / row); i >= 0; i--) {
      const z = n + first + i * row;
      if (z > FAR) continue;
      const p = spot(V, -1, z);
      const q = spot(V, 1, z);
      const dark = (count + i) % 2 === 0;
      const z2 = Math.max(n, z - row);
      if (dark) {
        const p2 = spot(V, -1, z2);
        const q2 = spot(V, 1, z2);
        ctx.fillStyle = alpha(P.night, 0.22);
        poly(ctx, [[p.x, p.y], [q.x, q.y], [q2.x, q2.y], [p2.x, p2.y]]);
      }
      ctx.strokeStyle = alpha(P.light, 0.2 * (1 - fog(z)));
      ctx.lineWidth = Math.max(0.7, 2.6 / z);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
      ctx.stroke();
    }
    // the edges and the two lines between the three ways
    for (const [x, w, k] of [[-1, 5, 0.7], [1, 5, 0.7], [-0.32, 2, 0.22], [0.32, 2, 0.22]]) {
      const p = spot(V, x, n);
      const q = spot(V, x, FAR);
      ctx.fillStyle = alpha(P.light, k);
      poly(ctx, [[p.x - w, p.y], [p.x + w, p.y], [q.x + 0.5, q.y], [q.x - 0.5, q.y]]);
    }
  }

  function drawBlock(ctx, V, b, s, time, calm, live) {
    const z = Math.max(0.3, b.z);
    const sure = clamp01((s.sure - 0.3) / 0.5);
    const show = clamp01((FAR - z) / 3) * clamp01((z - 0.3) / 0.3);
    ctx.globalAlpha = show;
    // the way it expects you: red light on the roof, from the chimney to you
    if (live) {
      for (const c of b.claws) {
        const x = side(c) * LANE;
        const near = 1;
        const w = 0.3;
        const p = [spot(V, x - w, near), spot(V, x + w, near), spot(V, x + w, z + 0.5), spot(V, x - w, z + 0.5)];
        ctx.fillStyle = alpha(P.blood, 0.25 + 0.4 * sure);
        poly(ctx, p.map((q) => [q.x, q.y]));
      }
    }
    const u = V.half / z;
    const base = spot(V, 0, z);
    if (b.closed && b.closed !== 'up') drawHole(ctx, V, side(b.closed) * LANE, z);
    const high = b.closed === 'up'; // nobody jumps over this one
    const cw = u * 0.54;
    const ch = u * (b.broken ? 0.18 : high ? 1.02 : 0.5);
    // the chimney
    ctx.fillStyle = shade('#6d4152', '#2b3b68', fog(z));
    ctx.fillRect(base.x - cw / 2, base.y - ch, cw, ch);
    ctx.fillStyle = shade('#432637', '#22305a', fog(z));
    ctx.fillRect(base.x + cw * 0.2, base.y - ch, cw * 0.3, ch);
    ctx.strokeStyle = alpha(P.night, 0.5);
    ctx.lineWidth = Math.max(0.6, 2 / z);
    ctx.beginPath();
    const rows = b.broken ? 2 : high ? 10 : 5;
    for (let i = 1; i < rows; i++) {
      const y = base.y - (ch * i) / rows;
      ctx.moveTo(base.x - cw / 2, y);
      ctx.lineTo(base.x + cw / 2, y);
      for (let k = 0; k < 3; k++) {
        const x = base.x - cw / 2 + cw * ((k + (i % 2 ? 0.5 : 0.9)) / 3);
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + ch / rows);
      }
    }
    ctx.stroke();
    if (!b.broken) {
      ctx.fillStyle = shade('#8d5a68', '#3a4c7c', fog(z));
      ctx.fillRect(base.x - cw * 0.58, base.y - ch - u * 0.09, cw * 1.16, u * 0.11);
      ctx.fillStyle = alpha(P.light, 0.5 * (1 - fog(z)));
      ctx.fillRect(base.x - cw * 0.58, base.y - ch - u * 0.09, cw * 1.16, Math.max(1, u * 0.014));
    }
    // a piece of its mask to pick up
    if (b.shard && live) {
      const q = spot(V, side(b.shard) * LANE, z, b.shard === 'up' ? 0.95 : 0.28);
      const r = u * 0.085;
      ctx.save();
      ctx.translate(q.x, q.y + (calm ? 0 : Math.sin(time * 5) * r * 0.3));
      ctx.rotate(calm ? 0.4 : time * 1.6);
      ctx.fillStyle = P.bone;
      poly(ctx, [[-r, -r * 0.5], [r * 0.7, -r * 0.8], [r * 0.4, r], [-r * 0.5, r * 0.6]]);
      ctx.restore();
    }
    if (b.closed) {
      const q = spot(V, side(b.closed) * LANE, z, high ? 0.72 : 0.34);
      drawNoEntry(ctx, q.x, q.y, Math.max(u * 0.15, V.size * 0.15)); // (never too small to see from far away)
    }
    for (const c of b.claws) drawItsClaw(ctx, V, b, c, z, s, time, calm, live, sure);
    ctx.globalAlpha = 1;
  }

  // A hole in the roof: broken tiles around the dark.
  function drawHole(ctx, V, x, z) {
    const w = 0.31;
    const [front, back] = [Math.max(0.42, z - 0.5), z + 0.6];
    const edge = [];
    for (let i = 0; i <= 6; i++) edge.push(spot(V, x - w + (2 * w * i) / 6, front + (i % 2 ? 0.1 : 0) * front));
    for (let i = 6; i >= 0; i--) edge.push(spot(V, x - w + (2 * w * i) / 6, back - (i % 2 ? 0.06 : 0) * back));
    ctx.fillStyle = '#01030a';
    poly(ctx, edge.map((q) => [q.x, q.y]));
    ctx.strokeStyle = alpha(P.light, 0.75 * (1 - fog(z) * 0.6));
    ctx.lineWidth = Math.max(1, 3 / z);
    ctx.lineJoin = 'miter';
    ctx.beginPath();
    edge.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
    ctx.closePath();
    ctx.stroke();
  }

  // The same sign as on the closed spots of Act I.
  function drawNoEntry(ctx, x, y, r) {
    ctx.fillStyle = P.night;
    ctx.strokeStyle = P.bone;
    ctx.lineWidth = Math.max(1.5, r * 0.2);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = P.bone;
    ctx.fillRect(x - r * 0.55, y - r * 0.14, r * 1.1, r * 0.28);
  }

  // One claw beside the chimney (or over it).
  function drawItsClaw(ctx, V, b, way, z, s, time, calm, live, sure) {
    const u = V.half / z;
    const shut = live ? clamp01(1 - (s.clock - s.t) / (s.clock * 0.6)) : 1;
    const up = way === 'up' ? 0.62 : 0.08;
    const hang = b.struck ? 0.02 : 0.62 - 0.32 * shut;
    const q = spot(V, side(way) * LANE, z, up + hang);
    const size = u * 0.62;
    const glow = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, size);
    glow.addColorStop(0, alpha(P.blood, 0.35 + 0.35 * sure));
    glow.addColorStop(1, alpha(P.blood, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(q.x - size, q.y - size, size * 2, size * 2);
    const rattle = calm || b.struck ? 0 : Math.sin(time * 65) * size * 0.02 * shut;
    drawClaw(ctx, q.x + rattle, q.y, size, 0, P, { alpha: 1, spread: b.struck ? 0.75 : 1.15 });
  }

  // You, from behind: a pale cloak, a hood, and a red scarf that flies in the wind.
  function drawRunner(ctx, V, s, time, calm) {
    const q = spot(V, me.x, 1, me.air);
    const ground = spot(V, me.x, 1);
    const S = V.size;
    const run = me.air > 0.02 ? 0 : Math.sin(me.stride);
    ctx.fillStyle = alpha(P.night, 0.45 * (1 - me.air * 0.5));
    ctx.beginPath();
    ctx.ellipse(ground.x, ground.y, S * (0.42 - 0.15 * me.air), S * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    if (me.fall > 0) {
      // into the hole, and out again
      ctx.beginPath();
      ctx.rect(ground.x - S * 2, ground.y - S * 4, S * 4, S * 4.08);
      ctx.clip();
    }
    ctx.translate(q.x, q.y - Math.abs(run) * S * 0.05 + Math.sin(Math.PI * me.fall) * S * 0.85);
    const target = s.way && s.phase === 'come' ? side(s.way) * LANE : 0;
    ctx.rotate((target - me.x) * 0.45 + me.hurt * Math.sin(me.hurt * 20) * 0.35);
    ctx.lineCap = 'round';
    // legs
    ctx.strokeStyle = P.ink;
    ctx.lineWidth = S * 0.11;
    for (const k of [-1, 1]) {
      const lift = me.air > 0.02 ? 0.5 + 0.2 * k : Math.max(0, run * k);
      ctx.beginPath();
      ctx.moveTo(k * S * 0.11, -S * 0.34);
      ctx.lineTo(k * S * 0.13, -S * 0.02 - lift * S * 0.17);
      ctx.stroke();
    }
    // cloak
    const flap = calm ? 0 : Math.sin(time * 14) * 0.03 * S;
    ctx.fillStyle = me.hurt > 0.4 ? P.blood : P.bone;
    ctx.beginPath();
    ctx.moveTo(-S * 0.36 - flap, -S * 0.16);
    ctx.quadraticCurveTo(-S * 0.3, -S * 0.72, 0, -S * 0.86);
    ctx.quadraticCurveTo(S * 0.3, -S * 0.72, S * 0.36 + flap, -S * 0.16);
    ctx.quadraticCurveTo(S * 0.18, -S * 0.27, S * 0.02, -S * 0.15);
    ctx.quadraticCurveTo(-S * 0.18, -S * 0.27, -S * 0.36 - flap, -S * 0.16);
    ctx.fill();
    ctx.strokeStyle = P.boneShade;
    ctx.lineWidth = Math.max(1, S * 0.025);
    ctx.beginPath();
    ctx.moveTo(0, -S * 0.74);
    ctx.lineTo(S * 0.02, -S * 0.2);
    ctx.stroke();
    // head
    ctx.fillStyle = P.bone;
    ctx.beginPath();
    ctx.arc(0, -S * 0.98, S * 0.23, 0, Math.PI * 2);
    ctx.fill();
    // scarf
    ctx.strokeStyle = P.blood;
    ctx.lineWidth = S * 0.1;
    ctx.beginPath();
    ctx.moveTo(-S * 0.17, -S * 0.79);
    ctx.quadraticCurveTo(0, -S * 0.71, S * 0.17, -S * 0.79);
    ctx.stroke();
    ctx.lineWidth = S * 0.075;
    ctx.beginPath();
    ctx.moveTo(S * 0.13, -S * 0.78);
    const w = calm ? 0 : Math.sin(time * 12) * 0.09;
    ctx.quadraticCurveTo(S * 0.4, -S * (0.86 + w), S * 0.62, -S * (0.68 - w));
    ctx.stroke();
    ctx.restore();
    return { x: q.x, y: q.y - S * 0.5 };
  }

  function drawBoss(ctx, V, s, time, calm) {
    const k = 0.62 + 0.5 * near + (s.last ? 0.25 * leap : 0);
    const r = V.mask.r * k;
    const sway = calm ? 0 : Math.sin(time * 1.1) * V.half * 0.16 * (1 - near * 0.6);
    const x = V.cx + sway + recoil * V.half * 0.1;
    const y = V.mask.cy + (calm ? 0 : Math.sin(time * 2.1) * r * 0.1) - recoil * r * 0.5 + (s.won ? r * 0.2 : 0);
    // a torn cloak behind it
    ctx.fillStyle = '#0a1226';
    ctx.beginPath();
    ctx.moveTo(x - r * 0.7, y - r * 0.2);
    const n = 6;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const wave = calm ? 0 : Math.sin(time * 6 + i * 1.3) * 0.13;
      ctx.lineTo(x + (u - 0.5) * r * 2.7, y + r * (1.35 + (i % 2 ? 0.55 : 0) + wave));
    }
    ctx.lineTo(x + r * 0.7, y - r * 0.2);
    ctx.fill();
    drawMask(ctx, { cx: x, cy: y, r }, { ...pose, tilt: (calm ? 0 : Math.sin(time * 1.7) * 0.07 + s.stage * 0.02 * Math.sin(time * 23)) + recoil * 0.25, nod: 0 }, P);
    return { x, y, r };
  }

  function draw(ctx, { L, s, dpr, time, calm, phase }) {
    const V = chaseLayout(L);
    paintSky(L, V, dpr);
    ctx.drawImage(sky, 0, 0, L.w, L.h);
    const boss = drawBoss(ctx, V, s, time, calm);
    const far = [...city].sort((a, b) => b.z - a.z);
    for (const b of far) if (b.z > 1.4) drawBuilding(ctx, V, b);
    drawRoof(ctx, V, L);
    for (const b of far) if (b.z <= 1.4) drawBuilding(ctx, V, b);
    const live = s.phase === 'come';
    if (block && block.z >= 1) drawBlock(ctx, V, block, s, time, calm, live);
    const at = drawRunner(ctx, V, s, time, calm);
    if (block && block.z < 1) drawBlock(ctx, V, block, s, time, calm, false);
    if (old) drawBlock(ctx, V, old, s, time, calm, false);

    if (phase === 'play') {
      const left = s.clock - s.t;
      if ((live && !s.way) || s.phase === 'leap') {
        const golden = left <= s.window;
        drawClosingRing(ctx, at.x, at.y, V.size * 0.66, left / s.clock, golden, P);
        if (golden) shout(ctx, V.cx, V.feet - V.size * 1.95, s.phase === 'leap' ? 'JUMP!' : 'NOW!', V.size * 0.5, P);
      }
    }

    // rain, then a storm
    if (s.stage > 0) {
      ctx.strokeStyle = alpha(P.light, 0.16 + 0.12 * s.stage);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const n = s.stage === 2 ? rain.length : 38;
      for (let i = 0; i < n; i++) {
        const d = rain[i];
        const y = ((d.y + (calm ? 0 : time * d.v)) % 1) * (L.h + 60) - 30;
        const x = d.x * (L.w + 80) - 40 - y * 0.08;
        ctx.moveTo(x, y);
        ctx.lineTo(x - 4, y + 22 + 10 * s.stage);
      }
      ctx.stroke();
    }
    if (flash > 0.01) {
      ctx.fillStyle = alpha(P.light, flash * (calm ? 0.12 : 0.3));
      ctx.fillRect(0, 0, L.w, L.h);
    }

    if (phase === 'play') {
      // how far ahead it is
      ctx.font = `700 ${Math.round(Math.max(13, L.meter.label))}px ${theme.font.body}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = P.night;
      ctx.lineWidth = 4;
      const gap = s.last ? 'RIGHT THERE!' : `${Math.max(1, Math.round(s.boss / 2))} m AHEAD`;
      const gx = Math.min(L.w - 60, boss.x + boss.r * 1.1 + 48);
      ctx.strokeText(gap, gx, boss.y - boss.r * 0.55);
      ctx.fillStyle = P.bone;
      ctx.fillText(gap, gx, boss.y - boss.r * 0.55);
      if (live) {
        const sure = s.sure >= LINE;
        const says = s.closed ? 'NO FREE WAY · GO UNDER A CLAW' : !sure ? 'NOT SURE YET · GO THERE LATE' : s.claws.length > 1 ? 'IT’S SURE · TAKE THE FREE WAY' : 'IT’S SURE · GO ANOTHER WAY';
        drawMeter(ctx, V.meter, { value: meter, shown: s.sure, threshold: LINE, ready: LINE, word: act.ways[s.guess] ?? '', dir: s.guess, spent: Boolean(s.closed), says }, P, theme.font, { time, calm });
      }
    }
  }

  return {
    on,
    update,
    draw,
    helpY: (L) => chaseLayout(L).help,
    tapOrigin(L) {
      const V = chaseLayout(L);
      return { x: V.cx, y: V.feet - V.size * 0.5, deadZone: V.size * 0.3 };
    },
  };
}

function poly(ctx, pts) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

const parse = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
function shade(a, b, t) {
  const x = parse(a);
  const y = parse(b);
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * clamp01(t))).join(',')})`;
}
