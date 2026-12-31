// What does the player analysis (src/show/profile.js) make of the test players? Four fights each, 150 of each kind.
// Run: node dev/typeBots.mjs     stays = how often the kind is still the same after one more fight
import { games, newSong, players } from './players.mjs';
import { analyse, remember } from '../src/show/profile.js';
const N = 150;
const who = { ...players, patient: { sd: 0.05, react: 0.3, pot: 5, slip: 0 }, hasty: { sd: 0.1, react: 0.35, pot: 2, slip: 0.05, hasty: 0.6 } };
for (const [name, play] of Object.entries(games)) {
  if (name === 'mirror') continue; // no diary: there you hold the claw
  console.log(name);
  for (const [id, p] of Object.entries(who)) {
    if (!players[id]) players[id] = p; // (the claw's player is found by name)
    const types = {};
    let same = 0, moves = 0, sw = 0, rest = 0, tries = 0, wait = 0, early = 0, pat = 0;
    for (let i = 0; i < N; i++) {
      let run = { diary: '' };
      p.song = newSong(); // one person, one song
      const add = (k) => { const s = play(p, i * 31 + k); run = remember(run, name === 'chase' ? { act: 2 } : { act: 1, boss: name }, s.path); };
      for (let k = 0; k < 4; k++) add(k);
      const a = analyse(run.diary);
      add(4);
      same += analyse(run.diary).type === a.type;
      types[a.type] = (types[a.type] ?? 0) + 1;
      moves += a.moves; sw += a.switches ?? 0; rest += a.restless ?? 0; tries += a.tries; wait += a.wait ?? 0; early += a.early; pat += a.pattern ? 1 : 0;
    }
    const f = (v, d = 2) => (v / N).toFixed(d).padStart(5);
    console.log(`  ${id.padEnd(8)} ${Object.entries(types).sort((a, b) => b[1] - a[1]).map(([t, n]) => `${t} ${Math.round((100 * n) / N)}%`).join('  ').padEnd(46)} stays ${Math.round((100 * same) / N)}%  moves ${f(moves, 0)} switch ${f(sw)} without a lie ${f(rest)} tries ${f(tries)} wait ${f(wait)} early ${f(early)} pattern ${f(pat)}`);
  }
}
