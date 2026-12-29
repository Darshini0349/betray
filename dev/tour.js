// Dev-only: Act IX on one picture, saved to docs/screens/<name>.png: a turn on every mask, the change
// between two masks, and the end of a win.
//   await (await import('/dev/tour.js')).tour(window.__betray, 'tmp-tour', { cols: 4 });
import { createAct } from '/dev/act.js';
import { createRng } from '/src/engine/rng.js';
import { bots, playFight } from '/tests/bots.js';

export async function tour(A, name, { cols = 4, width = 700, only = null } = {}) {
  await document.fonts.ready;
  const a = await createAct(A, 9);
  const shots = [];
  const snap = (label) => {
    A.step(0);
    const c = document.createElement('canvas');
    c.width = width;
    c.height = Math.round((width * innerHeight) / innerWidth);
    c.getContext('2d').drawImage(A.stage.canvas, 0, 0, c.width, c.height);
    shots.push(c);
    said.push(label);
  };
  const said = [];
  const seek = (label, pred, hints = false) => {
    if (only && !only.includes(label)) return;
    const t = a.want(pred, 'plansAhead', !hints);
    snap(t ? label : `${label}: none`);
  };
  seek('hint 1', (t) => t.turn === 1, true);
  seek('hint lie', (t) => t.confidence >= 0.55, true);
  seek('hint new rule', (t) => t.part !== 'counter', true);
  seek('hint critic', (t) => t.part === 'critic' && t.confidence >= 0.55 && t.seen.length > 0, true);
  seek('doubter', (t) => t.part === 'doubter' && t.doubting && t.confidence > 0.6);
  seek('actor', (t) => t.part === 'actor' && t.fake);
  seek('prompter', (t) => t.part === 'prompter' && t.confidence > 0.55);
  seek('conductor', (t) => t.part === 'conductor' && t.confidence > 0.6);
  seek('critic', (t) => t.part === 'critic' && t.confidence > 0.7 && t.seen.length > 0);
  seek('counter again', (t) => t.part === 'counter' && t.turn > 14 && t.confidence > 0.6);
  if (!only || only.includes('swap')) {
    a.want((t) => t.part === 'counter' && t.next === 'actor' && t.turn > 14 && t.confidence > 0.6, 'plansAhead');
    const t = A.screen.debug().turn;
    a.press(['left', 'right', 'up', 'down'].find((d) => d !== t.guess));
    for (let i = 0; i < 9; i++) A.step(1 / 60);
    snap('betrayed');
    while (A.screen.debug().phase === 'strike') A.step(1 / 60);
    for (const p of [0.2, 0.45, 0.9]) {
      while (A.screen.debug().phase === 'swap' && A.screen.debug().phaseTime / A.screen.debug().phaseDur < p) A.step(1 / 60);
      snap(`swap ${p}`);
    }
  }
  if (!only || only.includes('win')) {
    for (let s = 1; s < 80; s++) {
      const lv = { ...a.level, brain: (params) => a.level.brain(params, createRng(s)) };
      const f = playFight(lv, bots.plansAhead, s);
      if (f.winner !== 'player') continue;
      a.start(true, lv);
      for (const h of f.history) a.quick([h.move, h.at]);
      while (A.screen.debug().phase === 'strike') A.step(1 / 60);
      for (let i = 0; i < 30; i++) A.step(1 / 60);
      snap('win, falling');
      for (let i = 0; i < 40; i++) A.step(1 / 60);
      snap('win');
      break;
    }
  }
  const out = document.createElement('canvas');
  const [w, h] = [shots[0].width + 6, shots[0].height + 6];
  out.width = w * cols;
  out.height = h * Math.ceil(shots.length / cols);
  const g = out.getContext('2d');
  shots.forEach((c, i) => g.drawImage(c, (i % cols) * w, Math.floor(i / cols) * h));
  const b = await new Promise((r) => out.toBlob(r));
  await fetch(`/__shot?name=${name}`, { method: 'POST', body: b });
  return said;
}
