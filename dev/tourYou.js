// Dev-only: Act X on one picture, saved to docs/screens/<name>.png: both scenes, every result with the
// claw in your hand, the changes of scene, the mirror, and both ends.
//   await (await import('/dev/tourYou.js')).tourYou(window.__betray, 'tmp-you', { cols: 4 });
import { createAct } from '/dev/act.js';
import { createRng } from '/src/engine/rng.js';
import { bots, playFight } from '/tests/bots.js';

export async function tourYou(A, name, { cols = 4, width = 700, only = null } = {}) {
  await document.fonts.ready;
  const a = await createAct(A, 10);
  const shots = [];
  const said = [];
  const now = () => A.screen.debug();
  const snap = (label) => {
    A.step(0);
    const c = document.createElement('canvas');
    c.width = width;
    c.height = Math.round((width * innerHeight) / innerWidth);
    c.getContext('2d').drawImage(A.stage.canvas, 0, 0, c.width, c.height);
    shots.push(c);
    said.push(label);
  };
  const wanted = (label) => !only || only.includes(label);
  const find = (pred, hints = false) => a.want(pred, 'knowsItself', !hints);
  const seek = (label, pred, hints = false) => {
    if (wanted(label)) snap(find(pred, hints) ? label : `${label}: none`);
  };
  // the same moment, then a key, and a picture on the hit
  const hit = (label, pred, move) => {
    if (!wanted(label)) return;
    const t = find(pred);
    if (move(t)) a.press(move(t));
    else while (now().phase === 'dodge') A.step(1 / 60);
    for (let i = 0; i < 10; i++) A.step(1 / 60);
    snap(label);
  };
  const swap = (label, pred, move) => {
    if (!wanted(label)) return;
    a.press(move(find(pred)));
    while (now().phase === 'strike') A.step(1 / 60);
    for (const p of [0.12, 0.4, 0.9]) {
      while (now().phase === 'swap' && now().phaseTime / now().phaseDur < p) A.step(1 / 60);
      snap(`${label} ${p}`);
    }
  };
  const free = (t) => ['up', 'down', 'right', 'left'].find((d) => d !== t.guess && !t.seen.includes(d));
  const claw = (t) => t.role === 'claw';

  if (wanted('intro')) {
    A.go('fight', { level: a.level }, { instant: true });
    for (let i = 0; i < 20; i++) A.step(1 / 60);
    snap('intro');
  }
  seek('hint 1', (t) => t.turn === 1, true);
  seek('hint lie', (t) => t.confidence >= 0.55, true);
  seek('hint claw', claw, true);
  seek('hint it lies', (t) => t.lying, true);
  seek('hint eye', (t) => t.round === 2 && t.seen?.length === 1 && t.confidence >= 0.55, true);
  seek('hint mirror', (t) => t.mirrored, true);
  seek('run', (t) => t.round === 2 && t.told === 1 && t.confidence > 0.6);
  seek('claw', (t) => claw(t) && t.round === 2 && !t.watch && t.confidence > 0.5);
  seek('may lie', (t) => claw(t) && t.round === 2 && t.watch && !t.lying);
  seek('lies', (t) => t.lying && t.round === 2);
  seek('mirror', (t) => t.mirrored && t.told === 1 && !t.lying);
  seek('mirror lies', (t) => t.mirrored && t.lying);
  hit('strike', (t) => claw(t) && t.round === 2 && !t.lying, (t) => t.goes);
  hit('caught', (t) => t.lying && t.round === 2, (t) => t.goes);
  hit('fooled', (t) => t.lying && t.round === 2, (t) => t.guess);
  hit('too soon', (t) => claw(t) && !t.lying && t.round === 2, (t) => t.spots.find((d) => d !== t.guess));
  hit('too slow', (t) => claw(t) && t.round === 2, () => null);
  swap('to claw', (t) => t.role === 'run' && t.round === 1 && t.confidence >= 0.65, free);
  swap('to run', (t) => t.lying && t.round === 1, (t) => t.goes);
  swap('to mirror', (t) => t.role === 'run' && t.round === 3 && t.told === 2 && t.confidence >= 0.65, free);
  for (const [label, bot, who] of [['win', 'knowsItself', 'player'], ['loss', 'knowsBadly', 'boss']]) {
    if (!wanted(label)) continue;
    for (let s = 1; s < 80; s++) {
      const lv = { ...a.level, brain: (params) => a.level.brain(params, createRng(s)) };
      const f = playFight(lv, bots[bot], s);
      if (f.winner !== who || f.history.at(-1).role !== 'claw') continue;
      a.start(true, lv);
      for (const h of f.history) a.quick(h.move);
      while (now().phase === 'strike') A.step(1 / 60);
      for (let i = 0; i < 60; i++) A.step(1 / 60);
      snap(label);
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
