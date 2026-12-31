// How often do different players win? Run: node dev/showBots.mjs
import { games, players } from './players.mjs';
const N = 400;
for (const [name, play] of Object.entries(games)) {
  console.log(name);
  for (const [who, p] of Object.entries(players)) {
    if (p.never && name === 'mirror') continue;
    let w = 0, t = 0, close = 0, lies = 0, hits = 0, best = 0;
    for (let i = 0; i < N; i++) { const s = play(p, i * 7 + 1); w += s.won; t += s.time; close += s.close; lies += s.lies; hits += s.hits; best += s.best; }
    console.log(`  ${who.padEnd(8)} wins ${(100 * w / N).toFixed(0).padStart(3)}%  ${(t / N).toFixed(0)}s  close ${(close / N).toFixed(1)}  lies ${(lies / N).toFixed(1)}  hits ${(hits / N).toFixed(1)}  best ${(best / N).toFixed(0)}`);
  }
}
