// Screen shake, flashes, floating text and shards. Respects reduced motion:
// no shake, softer flashes, shards that fade in place instead of flying.
// shakeOn: the player's "Screen shake" setting.

import { theme } from '../theme.js';

export function createEffects({ reducedMotion = () => false, shakeOn = () => true } = {}) {
  let trauma = 0;
  let time = 0;
  let flash = null;
  const popups = [];
  const shards = [];
  const offset = { x: 0, y: 0 };

  return {
    shake(amount) {
      if (reducedMotion() || !shakeOn()) return;
      trauma = Math.min(1, trauma + amount);
    },

    flash(color, strength = 0.4, duration = 0.25) {
      flash = { color, strength: reducedMotion() ? strength * 0.4 : strength, t: 0, duration };
    },

    // slam: starts huge and crashes down to size (for betrayal damage). stroke: outline colour.
    // maxWidth: the text never grows wider than this (a slam starts big: it must still fit).
    popup(text, x, y, { color = theme.color.bone, size = 22, life = 0.9, rise = 40, weight = 700, font, slam = false, stroke, maxWidth = Infinity } = {}) {
      const calm = reducedMotion();
      popups.push({ text, x, y, color, size, life, rise: calm ? 0 : rise, weight, font, slam: slam && !calm, stroke, maxWidth, t: 0 });
    },

    shards(x, y, { count = 12, color = theme.color.bone, speed = 260, size = 6 } = {}) {
      const calm = reducedMotion();
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = calm ? 0 : speed * (0.4 + Math.random() * 0.8);
        shards.push({
          x,
          y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v - (calm ? 0 : speed * 0.3),
          rot: Math.random() * 6.28,
          spin: calm ? 0 : (Math.random() - 0.5) * 14,
          size: size * (0.5 + Math.random()),
          color,
          t: 0,
          life: 0.6 + Math.random() * 0.5,
        });
      }
    },

    update(dt) {
      time += dt;
      trauma = Math.max(0, trauma - dt * 1.6);
      const s = trauma * trauma * 26;
      offset.x = s * Math.sin(time * 71.3) * Math.cos(time * 17.1);
      offset.y = s * Math.sin(time * 53.7 + 1.3);

      if (flash) {
        flash.t += dt;
        if (flash.t >= flash.duration) flash = null;
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        popups[i].t += dt;
        if (popups[i].t >= popups[i].life) popups.splice(i, 1);
      }
      for (let i = shards.length - 1; i >= 0; i--) {
        const p = shards[i];
        p.t += dt;
        p.vy += 900 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.spin * dt;
        if (p.t >= p.life) shards.splice(i, 1);
      }
    },

    get offset() {
      return offset;
    },

    drawWorld(ctx, width = Infinity) {
      for (const p of shards) {
        ctx.globalAlpha = 1 - p.t / p.life;
        ctx.fillStyle = p.color;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.beginPath();
        ctx.moveTo(-p.size, -p.size * 0.4);
        ctx.lineTo(p.size * 0.8, -p.size * 0.6);
        ctx.lineTo(p.size * 0.2, p.size * 0.7);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const p of popups) {
        const k = p.t / p.life;
        const pop = Math.min(1, p.t / 0.08);
        const scale = p.slam ? (p.t < 0.11 ? 2.3 - 1.3 * easeIn(p.t / 0.11) : 1 + 0.06 * Math.exp(-(p.t - 0.11) * 18)) : 0.7 + 0.3 * pop;
        ctx.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
        if (p.slam && p.t < 0.11) ctx.globalAlpha *= 0.4 + 0.6 * (p.t / 0.11);
        const family = p.font ?? theme.font.display;
        let px = Math.round(p.size * scale);
        ctx.font = `${p.weight} ${px}px ${family}`;
        const fit = Math.min(p.maxWidth, width - 16);
        const tw = ctx.measureText(p.text).width;
        if (tw > fit) {
          px = Math.floor((px * fit) / tw);
          ctx.font = `${p.weight} ${px}px ${family}`;
        }
        // keep text on screen
        const half = ctx.measureText(p.text).width / 2 + 8;
        const x = Math.min(Math.max(p.x, half), width - half);
        const y = p.y - p.rise * easeOut(k);
        if (p.stroke) {
          ctx.lineJoin = 'round';
          ctx.strokeStyle = p.stroke;
          ctx.lineWidth = Math.max(3, p.size * 0.12);
          ctx.strokeText(p.text, x, y);
        }
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, x, y);
      }
      ctx.globalAlpha = 1;
    },

    drawScreen(ctx, w, h) {
      if (!flash) return;
      ctx.globalAlpha = flash.strength * (1 - flash.t / flash.duration);
      ctx.fillStyle = flash.color;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
    },

    clear() {
      trauma = 0;
      flash = null;
      popups.length = 0;
      shards.length = 0;
    },
  };
}

const easeOut = (t) => 1 - (1 - t) * (1 - t);
const easeIn = (t) => t * t * t;
