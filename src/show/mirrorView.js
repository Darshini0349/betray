// ACT III on stage: a dark hall with three tall mirrors. It hides in them, and it wears your face.
// The claw in front of the glass is yours: it grows while you hold it.

import { alpha, theme } from '../theme.js';
import { drawPlayer } from '../render/player.js';
import { drawClaw } from '../render/claw.js';
import { clamp01, SPARED } from './shared.js';
import { shout } from './clawView.js';

const ease = (cur, to, dt, speed) => cur + (to - cur) * (1 - Math.exp(-dt * speed));
const ORDER = ['left', 'up', 'right'];

// The mirrors stand side by side; on a phone the middle one stands above the other two.
export function mirrorLayout(L) {
  const { w, h, tall } = L;
  if (tall) {
    const top = h * 0.125;
    const mw = Math.min(w * 0.4, h * 0.21);
    const mh = Math.min(h * 0.285, mw * 1.75);
    const row2 = top + mh + h * 0.062;
    const gap = Math.min(w * 0.245, mw * 0.72);
    return {
      mirrors: { left: { x: w / 2 - gap, y: row2, w: mw, h: mh }, up: { x: w / 2, y: top, w: mw, h: mh }, right: { x: w / 2 + gap, y: row2, w: mw, h: mh } },
      floor: row2 + mh,
      text: h * 0.838,
      size: Math.min(w * 0.075, 32),
      hand: mw * 0.62,
    };
  }
  const top = Math.max(h * 0.115, L.bossBar.y + 26);
  const mh = h * 0.56;
  const mw = Math.min(w * 0.2, mh * 0.56);
  const gap = mw * 1.32;
  return {
    mirrors: { left: { x: w / 2 - gap, y: top + h * 0.035, w: mw, h: mh }, up: { x: w / 2, y: top, w: mw, h: mh }, right: { x: w / 2 + gap, y: top + h * 0.035, w: mw, h: mh } },
    floor: top + mh + h * 0.035,
    text: h * 0.86,
    size: Math.max(18, Math.min(h * 0.042, 34)),
    hand: mw * 0.72,
  };
}

export function createMirrorView(P, { act, habits }) {
  const claw = { x: null, y: 0, size: 1, lunge: 0 };
  const cracks = { left: null, up: null, right: null }; // { t, big }
  const seen = { left: 0, up: 1, right: 0 }; // how much of the thing each mirror shows
  const night = { left: 0, up: 0, right: 0 }; // how dark each glass is (fights II and III)
  let move = null; // two mirrors changing places: { pair, t, dur }
  let streak = null;
  let bite = null; // its own claw, out of a mirror
  let hurt = 0;
  let wound = 0;
  let hall = null;
  let hallKey = '';
  let clear = 0;

  const middle = (m) => ({ x: m.x, y: m.y + m.h * 0.5 });

  function arch(ctx, m, grow = 0) {
    const w = m.w / 2 + grow;
    const top = m.y - grow;
    ctx.beginPath();
    ctx.moveTo(m.x - w, m.y + m.h + grow);
    ctx.lineTo(m.x - w, top + w);
    ctx.arc(m.x, top + w, w, Math.PI, 0);
    ctx.lineTo(m.x + w, m.y + m.h + grow);
    ctx.closePath();
  }

  function on(e, s, L, fx) {
    const V = mirrorLayout(L);
    const mid = (spot) => middle(V.mirrors[spot] ?? V.mirrors.up);
    const words = (text, color, big = 1) => fx.popup(text, L.w / 2, V.text + V.size * 0.3, { size: V.size * 1.25 * big, color, stroke: P.night, font: theme.font.display, weight: 900, life: 0.9, slam: big > 1, rise: 18 });
    if (e.type === 'leap') {
      streak = { from: e.from, to: e.to, t: 0 };
    } else if (e.type === 'trade') {
      // everything in them moves along
      const [a, b] = e.pair;
      for (const of of [seen, night, cracks]) [of[a], of[b]] = [of[b], of[a]];
      move = { pair: e.pair, t: 0, dur: s.trading };
    } else if (e.type === 'wound') {
      const p = mid(e.spot);
      cracks[e.spot] = { t: 0, big: true, seed: s.lies * 13 + 5 };
      claw.lunge = 1;
      wound = 1;
      fx.shards(p.x, p.y, { count: 14 + 8 * e.pot, color: P.light, speed: 330 + 40 * e.pot, size: 8 });
      fx.popup(`−${e.amount}`, p.x, p.y - V.size, { size: V.size * (1.3 + 0.35 * e.pot), color: P.brass, stroke: P.night, font: theme.font.display, weight: 900, life: 1, slam: true });
      words(e.brave ? 'JUST IN TIME!' : 'YOU FOOLED IT', e.brave ? P.brass : P.bone, e.brave ? 1.1 : 0.85);
    } else if (e.type === 'close') {
      /* the words come with the wound */
    } else if (e.type === 'hurt') {
      hurt = 1;
      const spot = e.spot ?? s.at;
      const p = mid(spot);
      if (e.why !== 'slow') {
        cracks[spot] = { t: 0, big: true, seed: s.hits * 17 + 3 };
        fx.shards(p.x, p.y, { count: 22, color: P.light, speed: 340, size: 7 });
      }
      bite = { spot: e.why === 'burst' ? spot : s.at, t: 0 };
      words({ missed: 'IT WASN’T THERE', dark: 'IT WASN’T THERE', fake: 'A FALSE ONE', burst: 'THE GLASS BROKE', slow: 'TOO SLOW', wrong: 'NOT THERE' }[e.why] ?? 'CAUGHT', P.bone, 0.95);
      fx.popup(e.spared ? SPARED : `−${e.amount}`, p.x, p.y - V.size, { size: V.size * 1.1, color: P.blood, stroke: P.night, weight: 700, life: 0.9 });
    } else if (e.type === 'heal') {
      const m = V.mirrors[s.at]; // at its feet, away from what it cost you
      fx.popup(`+${e.amount}`, m.x + m.w * 0.3, m.y + m.h * 0.66, { size: V.size * 1.1, color: P.blood, stroke: P.night, weight: 700, life: 0.9 });
    } else if (e.type === 'weak') words('HOLD LONGER', P.boneShade, 0.8);
    else if (e.type === 'warn') cracks[e.spot] = { t: 0, big: false, seed: s.lies * 5 + 2 };
    else if (e.type === 'angry') fx.shake(0.8);
    else if (e.type === 'final') {
      claw.lunge = 1;
      wound = 1;
      for (const m of ORDER) {
        cracks[m] = { t: 0, big: true, seed: m.length * 31 };
        const p = mid(m);
        fx.shards(p.x, p.y, { count: 34, color: P.light, speed: 560, size: 10 });
      }
    }
  }

  function update(dt, { L, s, dt: gdt, calm }) {
    const V = mirrorLayout(L);
    if (move && ((move.t += gdt) >= move.dur || s.trading <= 0)) move = null;
    const aim = s.phase === 'hold' ? s.aim : s.struck;
    const rest = L.tall ? { x: L.w * 0.5, y: L.h * 1.02 } : { x: L.w * 0.2, y: L.h * 0.97 }; // out of the way of the words
    const to = aim ? { x: V.mirrors[aim].x, y: V.mirrors[aim].y + V.mirrors[aim].h * 0.8 } : rest;
    if (claw.x === null) Object.assign(claw, rest);
    claw.x = ease(claw.x, to.x, dt, calm ? 60 : 19);
    claw.y = ease(claw.y, to.y, dt, calm ? 60 : 19);
    claw.size = ease(claw.size, s.phase === 'hold' ? 0.72 + 0.13 * s.pot : 0.7, dt, 10);
    claw.lunge = Math.max(0, claw.lunge - dt * 3.4);
    for (const m of ORDER) {
      const lit = !s.dark || m === s.aim; // your claw is the only light
      const real = s.at === m && s.leaping <= 0;
      const here = s.phase === 'last' ? 1 : real && (lit || s.glimpse > 0) ? 1 : lit && s.fakes.includes(m) ? 1 : 0;
      seen[m] = ease(seen[m], here, dt, here ? 26 : s.dark ? 12 : 30);
      night[m] = ease(night[m], lit ? 0 : 1, dt, lit ? 24 : 14);
      const c = cracks[m];
      if (c) {
        c.t += dt;
        if (c.t > (c.big ? 0.75 : 0.6) && !s.won) cracks[m] = null;
      }
    }
    if (streak && (streak.t += dt) > 0.22) streak = null;
    if (bite && (bite.t += dt) > 0.5) bite = null;
    hurt = Math.max(0, hurt - dt * 2);
    wound = Math.max(0, wound - dt * 2);
    clear = ease(clear, s.phase === 'last' ? 1 : 0, dt, 6);
  }

  function paintHall(L, V, dpr) {
    const key = `${L.w}x${L.h}@${dpr}`;
    if (key === hallKey) return;
    hallKey = key;
    hall = document.createElement('canvas');
    hall.width = Math.round(L.w * dpr);
    hall.height = Math.round(L.h * dpr);
    const c = hall.getContext('2d');
    c.scale(dpr, dpr);
    const { w, h } = L;
    const wall = c.createLinearGradient(0, 0, 0, V.floor);
    wall.addColorStop(0, P.bgDeep);
    wall.addColorStop(0.55, P.bg);
    wall.addColorStop(1, '#0c221e');
    c.fillStyle = wall;
    c.fillRect(0, 0, w, h);
    // panels and pillars
    const step = Math.max(70, w / 9);
    for (let x = (w / 2) % step; x < w + step; x += step) {
      const g = c.createLinearGradient(x - step * 0.14, 0, x + step * 0.14, 0);
      g.addColorStop(0, alpha(P.velvetLight, 0));
      g.addColorStop(0.5, alpha(P.velvetLight, 0.28));
      g.addColorStop(1, alpha(P.velvetLight, 0));
      c.fillStyle = g;
      c.fillRect(x - step * 0.14, 0, step * 0.28, V.floor);
    }
    // the floor: black and green squares that run into the dark
    const fy = V.floor;
    const vy = V.floor - h * 0.32;
    c.fillStyle = P.bgDeep;
    c.fillRect(0, fy, w, h - fy);
    const rows = 7;
    const cols = 18;
    const yOf = (i) => vy + (fy - vy) * (1 / (1 - i / (rows + 2.2)));
    for (let i = 0; i < rows; i++) {
      const y0 = yOf(i);
      const y1 = yOf(i + 1);
      const k0 = (y0 - vy) / (fy - vy);
      const k1 = (y1 - vy) / (fy - vy);
      const tw = w / 9;
      for (let j = -cols; j < cols; j++) {
        if ((i + j) % 2 === 0) continue;
        c.fillStyle = alpha(P.velvetLight, 0.3 - i * 0.02);
        c.beginPath();
        c.moveTo(w / 2 + j * tw * k0, y0);
        c.lineTo(w / 2 + (j + 1) * tw * k0, y0);
        c.lineTo(w / 2 + (j + 1) * tw * k1, y1);
        c.lineTo(w / 2 + j * tw * k1, y1);
        c.fill();
      }
    }
    const shade = c.createLinearGradient(0, fy, 0, h);
    shade.addColorStop(0, alpha(P.night, 0.1));
    shade.addColorStop(1, alpha(P.night, 0.75));
    c.fillStyle = shade;
    c.fillRect(0, fy, w, h - fy);
    // cold light from above on every mirror
    for (const m of ORDER) {
      const q = V.mirrors[m];
      const g = c.createRadialGradient(q.x, q.y + q.h * 0.4, q.w * 0.3, q.x, q.y + q.h * 0.4, q.w * 1.5);
      g.addColorStop(0, alpha(P.light, 0.22));
      g.addColorStop(1, alpha(P.light, 0));
      c.fillStyle = g;
      c.fillRect(q.x - q.w * 1.5, 0, q.w * 3, V.floor);
    }
  }

  // It: your own figure, as big as the mirror. Only the real one has the crack.
  function drawThing(ctx, m, k, real, s, time, calm) {
    if (k < 0.02) return;
    const size = m.h * 0.68;
    const leaning = real && s.lean ? 1 : 0;
    const angry = s.stage > 0 && !calm ? Math.sin(time * 31) * 0.006 * s.stage : 0;
    ctx.save();
    ctx.globalAlpha = Math.min(1, k * 1.5);
    const sway = calm ? 0 : Math.sin(time * 1.6 + m.x) * 0.025;
    const x = m.x + leaning * m.w * 0.06 * (calm ? 1 : Math.sin(time * 40));
    const y = m.y + m.h * 0.6;
    drawPlayer(ctx, x, y, size, P, { lean: sway + angry, sy: 1 - 0.07 * leaning - 0.2 * (real ? wound : 0), sx: 1 + 0.05 * leaning, hurt: real ? wound : 0, tint: P.blood });
    const feet = y + size * 0.55;
    ctx.translate(x, feet);
    ctx.rotate(sway + angry);
    // your eyes, but red
    ctx.fillStyle = P.blood;
    ctx.beginPath();
    ctx.ellipse(-0.08 * size, -0.98 * size, 0.045 * size, 0.055 * size, 0, 0, Math.PI * 2);
    ctx.ellipse(0.08 * size, -0.98 * size, 0.045 * size, 0.055 * size, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = P.ink;
    ctx.lineWidth = Math.max(1.5, size * 0.014);
    ctx.beginPath();
    ctx.arc(0, -0.95 * size, 0.1 * size, 0.25, Math.PI - 0.25); // it smiles
    ctx.stroke();
    if (real) {
      ctx.lineWidth = Math.max(2.5, size * 0.026);
      ctx.lineJoin = 'miter';
      ctx.beginPath();
      [[0.05, -1.2], [0.0, -1.1], [0.07, -1.04], [-0.01, -0.93], [0.06, -0.84], [-0.02, -0.7], [0.07, -0.56], [0.0, -0.4]].forEach(([a, b], i) => (i ? ctx.lineTo(a * size, b * size) : ctx.moveTo(a * size, b * size)));
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBreaks(ctx, m, c, s) {
    const p = middle(m);
    const grow = c.big ? clamp01(c.t / 0.07) : clamp01(c.t / 0.5);
    const reach = Math.hypot(m.w, m.h) * 0.55 * grow;
    let seed = c.seed;
    const rnd = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };
    ctx.strokeStyle = c.big ? alpha(P.light, 0.95) : P.brass;
    ctx.lineWidth = c.big ? 2.5 : 3;
    ctx.beginPath();
    const n = c.big ? 13 : 8;
    for (let i = 0; i < n; i++) {
      let a = (i / n) * Math.PI * 2 + rnd() * 0.4;
      let x = p.x;
      let y = p.y;
      ctx.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        a += (rnd() - 0.5) * 0.6;
        x += Math.cos(a) * reach * 0.27;
        y += Math.sin(a) * reach * 0.27;
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
    if (s.won) {
      ctx.fillStyle = alpha(P.night, 0.75 * clamp01(c.t * 1.5));
      ctx.fillRect(m.x - m.w, m.y - 10, m.w * 2, m.h + 20);
    }
  }

  // Where a mirror is now. While two change places one goes past in front, the other behind it.
  function placeOf(V, name, tall) {
    const m = V.mirrors[name];
    if (!move || !move.pair.includes(name)) return { ...m, front: 0 };
    const i = move.pair.indexOf(name);
    const from = V.mirrors[move.pair[1 - i]];
    const u = clamp01(move.t / move.dur);
    const k = u * u * (3 - 2 * u);
    const side = i ? 1 : -1;
    const bow = Math.sin(Math.PI * k) * side;
    const big = 1 + 0.12 * bow;
    const [w, h] = [m.w * big, m.h * big];
    const flat = Math.abs(from.y - m.y) < m.h * 0.3; // side by side they pass over and under, else left and right
    const x = from.x + (m.x - from.x) * k + (flat ? 0 : bow * m.w * 0.28);
    const y = from.y + (m.y - from.y) * k + (flat ? bow * m.h * (tall ? 0.16 : 0.14) : 0);
    return { ...m, x, y: y + (m.h - h) / 2, w, h, front: side };
  }

  function draw(ctx, { L, s, dpr, time, calm, phase, touch, help }) {
    const V = mirrorLayout(L);
    paintHall(L, V, dpr);
    ctx.drawImage(hall, 0, 0, L.w, L.h);
    const holding = s.phase === 'hold';
    const now = Object.fromEntries(ORDER.map((name) => [name, placeOf(V, name, L.tall)]));
    for (const name of [...ORDER].sort((a, b) => now[a].front - now[b].front)) {
      const m = now[name];
      const aimed = holding && s.aim === name;
      // the frame
      arch(ctx, m, m.w * 0.07);
      ctx.fillStyle = aimed ? P.brass : '#8fb0a6';
      ctx.fill();
      arch(ctx, m, m.w * 0.035);
      ctx.fillStyle = P.night;
      ctx.fill();
      ctx.save();
      arch(ctx, m);
      ctx.clip();
      const g = ctx.createLinearGradient(m.x - m.w / 2, m.y, m.x + m.w / 2, m.y + m.h);
      g.addColorStop(0, '#2f5f58');
      g.addColorStop(0.45, '#173a35');
      g.addColorStop(1, '#0a1f1c');
      ctx.fillStyle = g;
      ctx.fillRect(m.x - m.w / 2, m.y, m.w, m.h);
      if (night[name] > 0.01) {
        ctx.fillStyle = alpha('#020807', 0.86 * night[name]);
        ctx.fillRect(m.x - m.w / 2, m.y, m.w, m.h);
      }
      if (aimed) {
        ctx.fillStyle = alpha(P.brass, 0.1 + 0.035 * s.pot);
        ctx.fillRect(m.x - m.w / 2, m.y, m.w, m.h);
      }
      drawThing(ctx, m, seen[name], s.phase !== 'last' && s.at === name, s, time, calm);
      // it stands deep in the glass: dark at the feet, and very dark in the last question
      const deep = ctx.createLinearGradient(0, m.y + m.h * 0.3, 0, m.y + m.h);
      deep.addColorStop(0, alpha(P.bgDeep, 0.55 * clear));
      deep.addColorStop(1, alpha(P.bgDeep, 0.78));
      ctx.fillStyle = deep;
      ctx.fillRect(m.x - m.w / 2, m.y, m.w, m.h);
      // glints on the glass
      ctx.fillStyle = alpha(P.light, 0.09);
      ctx.beginPath();
      ctx.moveTo(m.x - m.w * 0.5, m.y + m.h * 0.42);
      ctx.lineTo(m.x + m.w * 0.18, m.y);
      ctx.lineTo(m.x + m.w * 0.36, m.y);
      ctx.lineTo(m.x - m.w * 0.5, m.y + m.h * 0.56);
      ctx.fill();
      if (cracks[name]) drawBreaks(ctx, m, cracks[name], s);
      ctx.restore();
    }

    for (const name of ORDER) {
      const m = V.mirrors[name]; // the words belong to the place, not to the mirror
      const aimed = holding && s.aim === name;
      // your way: how often you ran there in the acts before
      const n = habits?.[name] ?? 0;
      const size = Math.max(12, V.size * (0.5 + 0.16 * clear));
      ctx.font = `700 ${Math.round(size)}px ${theme.font.body}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const label = clear > 0.5 ? (L.tall ? `YOU RAN HERE ${n}×` : `YOU RAN HERE ${n} TIMES`) : act.ways[name];
      const ly = m.y + m.h + m.w * 0.07 + size * 0.85;
      const lw = ctx.measureText(label).width + size;
      ctx.fillStyle = clear > 0.5 ? P.night : alpha(P.night, 0.6);
      ctx.fillRect(m.x - lw / 2, ly - size * 0.75, lw, size * 1.5);
      ctx.fillStyle = clear > 0.5 ? P.brass : aimed ? P.brass : P.bone;
      ctx.fillText(label, m.x, ly + 1);
    }

    // it leaps from glass to glass
    if (streak) {
      const a = middle(V.mirrors[streak.from]);
      const b = middle(V.mirrors[streak.to]);
      const k = clamp01(streak.t / 0.16);
      ctx.strokeStyle = alpha(P.bone, 0.8 * (1 - streak.t / 0.22));
      ctx.lineWidth = V.mirrors.up.w * 0.16 * (1 - k * 0.6);
      ctx.lineCap = 'round';
      const x0 = a.x + (b.x - a.x) * Math.max(0, k - 0.5);
      const y0 = a.y + (b.y - a.y) * Math.max(0, k - 0.5);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k);
      ctx.stroke();
    }

    // your claw
    if (claw.x !== null && phase !== 'intro') {
      const size = V.hand * claw.size;
      const shake = holding && !calm ? Math.sin(time * 66) * size * 0.006 * s.pot : 0;
      const y = claw.y - claw.lunge * V.mirrors.up.h * 0.3;
      if (holding) {
        const g = ctx.createRadialGradient(claw.x, y, 0, claw.x, y, size * 1.15);
        g.addColorStop(0, alpha(P.brass, 0.14 + 0.09 * s.pot));
        g.addColorStop(1, alpha(P.brass, 0));
        ctx.fillStyle = g;
        ctx.fillRect(claw.x - size * 1.2, y - size * 1.2, size * 2.4, size * 2.4);
      }
      drawClaw(ctx, claw.x + shake, y, size, Math.PI, P, { spread: 1.3 - 0.35 * claw.lunge });
    }

    // its own claw comes out of the glass
    if (bite) {
      const a = middle(V.mirrors[bite.spot]);
      const k = Math.sin(Math.PI * clamp01(bite.t / 0.5));
      drawClaw(ctx, a.x + (L.w / 2 - a.x) * k * 0.6, a.y + (V.text - a.y) * k * 0.7, V.hand * (0.8 + 0.7 * k), ((L.w / 2 - a.x) / L.w) * -0.9, { ...P, bone: P.blood, boneShade: P.blood }, { alpha: Math.min(1, k * 2) });
    }
    if (hurt > 0.01) {
      ctx.fillStyle = alpha(P.blood, hurt * 0.1);
      ctx.fillRect(0, 0, L.w, L.h);
    }

    // what it believes
    if (phase === 'play' && !help) {
      const here = holding && s.aim === s.at && s.leaping <= 0;
      let text = null;
      let color = P.bone;
      if (holding && here && s.known !== s.aim) {
        shout(ctx, L.w / 2, V.text, 'STRIKE!', V.size * 1.35, P);
      } else if (holding && s.held > 0) {
        const warn = s.warned;
        text = warn ? 'THE GLASS IS BREAKING!' : move ? 'FOLLOW IT…' : s.known === s.aim ? `IT BELIEVES YOU: ${act.ways[s.aim]}` : 'IT WATCHES YOUR CLAW…';
        color = warn ? P.brass : P.bone;
      } else if (s.phase === 'wait') text = touch ? 'PRESS AND HOLD AN EMPTY MIRROR' : 'HOLD AN ARROW: PICK AN EMPTY MIRROR';
      else if (s.phase === 'last') text = 'WHERE WOULD YOU RUN?';
      if (text) {
        let size = V.size * 0.74;
        ctx.font = `700 ${Math.round(size)}px ${theme.font.body}`;
        const tw = ctx.measureText(text).width;
        if (tw > L.w - 24) ctx.font = `700 ${Math.floor((size * (L.w - 24)) / tw)}px ${theme.font.body}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = P.night;
        ctx.lineWidth = 5;
        ctx.strokeText(text, L.w / 2, V.text);
        ctx.fillStyle = color;
        ctx.fillText(text, L.w / 2, V.text);
      }
    }
  }

  return {
    on,
    update,
    draw,
    // The mirror under (or nearest to) your finger.
    pick(x, y, L) {
      const V = mirrorLayout(L);
      let best = null;
      let least = Infinity;
      for (const name of ORDER) {
        const m = V.mirrors[name];
        const dx = Math.max(0, Math.abs(x - m.x) - m.w / 2);
        const dy = Math.max(0, Math.abs(y - (m.y + m.h / 2)) - m.h / 2);
        const d = Math.hypot(dx, dy) + Math.hypot(x - m.x, y - (m.y + m.h / 2)) * 0.001;
        if (d < least) {
          least = d;
          best = name;
        }
      }
      return least < V.mirrors.up.w * 0.8 ? best : null;
    },
    helpY: (L) => mirrorLayout(L).text,
  };
}
