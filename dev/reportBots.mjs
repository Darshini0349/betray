// Prints the fight reports of a few test players, to read them like a person would.
// Run: node dev/reportBots.mjs
import { games, players } from './players.mjs';
import { costWords, fightReport, highlight, shortLine, sumUp, tellTurn } from '../src/show/report.js';
const NAMES = { chase: { left: 'LEFT', up: 'JUMP', right: 'RIGHT' }, mirror: { left: 'LEFT', up: 'MIDDLE', right: 'RIGHT' } };
const plain = { left: 'LEFT', up: 'UP', right: 'RIGHT', down: 'DOWN' };
for (const [name, play] of Object.entries(games)) {
  for (const who of ['beginner', 'good']) {
    const s = play(players[who], 7);
    const act = { chase: 2, mirror: 3 }[name] ?? 1;
    const they = name === 'twins';
    const r = fightReport(s, { act });
    const i = highlight(r.turns);
    console.log(`${name}, ${who}: ${s.won ? 'won' : 'lost'} · ${shortLine(r, { they })}
   ${sumUp(r, { they })}  lies ${r.lies.worked} of ${r.lies.of}, hardest ${r.best}, close calls ${r.close}
   expected ${Object.entries(r.places).map(([p, n]) => `${p} ${n}`).join(', ')} · top ${r.top}
   cost ${r.cost.map((c) => `${costWords(c.why)} ${c.amount}`).join(', ')} · together ${r.cost.reduce((a, c) => a + c.amount, 0)} of ${100 - Math.round(s.you)}
   ${r.turns.length ? tellTurn(r.turns[i], i + 1, NAMES[name] ?? plain, { hunt: r.hunt, they }) : ''}`);
  }
}
