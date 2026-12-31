// Does fair difficulty (src/show/fair.js) do its job? Every test player plays 24 fights in a row, 150 of each.
// Run: node dev/fairBots.mjs [game ...]     normal = the same player without it
import { games, players } from './players.mjs';
import { afterFight, easeFor, levelFor } from '../src/show/fair.js';
import { afterAct, freshRun } from '../src/show/run.js';
const N = 150, FIGHTS = 24;
const only = process.argv.slice(2);
const pct = (list) => `${Math.round((100 * list.filter(Boolean).length) / list.length)}%`.padStart(4);
const mean = (list) => (list.reduce((a, b) => a + b, 0) / list.length).toFixed(2).padStart(5);
for (const [name, play] of Object.entries(games)) {
  if (only.length && !only.includes(name)) continue;
  console.log(name);
  for (const [who, p] of Object.entries(players)) {
    if (p.never) continue;
    const plain = [], first = [], later = [], levels = [];
    for (let i = 0; i < N; i++) {
      let run = freshRun();
      for (let k = 0; k < FIGHTS; k++) {
        const seed = i * 101 + k * 7 + 1;
        if (k < 6) plain.push(play(p, seed).won);
        const used = levelFor(run, { act: 1 });
        const { time, harm } = easeFor(used);
        const s = play(p, seed, { slow: time, harm });
        (k < 4 ? first : k >= 10 ? later : []).push(s.won);
        if (k >= 10) levels.push(used);
        run = afterFight(afterAct(run, 1, s), s, { used });
      }
    }
    console.log(`  ${who.padEnd(8)} normal ${pct(plain)}   fights 1-4 ${pct(first)}   fights 11-24 ${pct(later)}   level then ${mean(levels)}`);
  }
}
