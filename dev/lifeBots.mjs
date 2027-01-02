// ONE LIFE: how far do the test players get, and what stops them?
// Run: node dev/lifeBots.mjs [runs per player]
import { games, players } from './players.mjs';
import { boutOf, fooledBy, newLife, nextLife } from '../src/show/oneLife.js';

const N = Number(process.argv[2]) || 300;

export function playLife(who, seed, run = { act: 4 }) {
  let life = newLife(run, seed);
  let time = 0;
  for (;;) {
    const { boss, act, twists, seed: luck, time: slow, harm, carry } = boutOf(life);
    const s = games[boss](players[who], luck, { slow, harm, twists, carry });
    time += s.time;
    if (!s.won || life.n > 60) return { fooled: fooledBy(life, s), time, boss, act, life };
    life = nextLife(life, s);
  }
}

if (process.argv[1]?.endsWith('lifeBots.mjs')) {
  const at = (list, q) => list[Math.min(list.length - 1, Math.floor(q * list.length))];
  for (const [words, run] of [['all three acts won', { act: 4 }], ['only Act I won', { act: 2 }]]) {
    console.log(`\n${words}\n${'player'.padEnd(10)}none  half got  the best 10%  most  seconds  seconds per fight`);
    for (const who of Object.keys(players)) {
      const all = Array.from({ length: N }, (_, i) => playLife(who, i + 1, run));
      const f = all.map((r) => r.fooled).sort((a, b) => a - b);
      const t = all.reduce((n, r) => n + r.time, 0) / N;
      const fights = all.reduce((n, r) => n + r.fooled + 1, 0) / N;
      console.log(`${who.padEnd(10)}${`${Math.round((100 * f.filter((n) => !n).length) / N)}%`.padStart(4)}${String(at(f, 0.5)).padStart(10)}${String(at(f, 0.9)).padStart(14)}${String(f.at(-1)).padStart(6)}${t.toFixed(0).padStart(9)}${(t / fights).toFixed(0).padStart(19)}`);
    }
  }
}
