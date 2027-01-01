// How much harder are fights II and III, how much do the powers help, and is every daily challenge fair?
// Run: node dev/rankBots.mjs [games per number] [only: won, rule, power or day]
import { games, players } from './players.mjs';
import { BOSSES } from '../src/show/run.js';
import { FITS, twistNames, twistsOf } from '../src/show/twists.js';
import { POWERS } from '../src/show/powers.js';
import { challengeOf, SINCE } from '../src/show/daily.js';

const N = Number(process.argv[2]) || 300;
const part = (name) => !process.argv[3] || process.argv[3] === name;
const who = ['masher', 'careful', 'beginner', 'novice', 'okay', 'good'];
const wins = (name, opts) => who.map((p) => {
  let n = 0;
  for (let i = 0; i < N; i++) n += games[name](players[p], i + 1, opts).won ? 1 : 0;
  return `${Math.round((100 * n) / N)}%`.padStart(9);
}).join('');
const line = (words, text) => console.log(words.padEnd(38) + text);

line('wins', who.map((p) => p.padStart(9)).join(''));
if (part('won')) for (const boss of [...BOSSES, 'chase', 'mirror']) for (const rank of [1, 2, 3]) line(`${boss} ${'I'.repeat(rank)} ${twistNames(twistsOf(boss, rank))}`, wins(boss, { twists: twistsOf(boss, rank) }));
if (part('rule')) console.log('\nevery rule by itself');
if (part('rule')) for (const [boss, list] of Object.entries(FITS)) for (const t of list) line(`${boss} + ${t}`, wins(boss, { twists: [t] }));
if (part('power')) console.log('\nwith a power');
if (part('power')) for (const name of Object.keys(games)) for (const { id } of POWERS) line(`${name} + ${id}`, wins(name, { power: id }));
// As the daily plays them: the Chase doesn't know you yet, and the Mirror leaps alike for everyone.
const ALIKE = { chase: { habits: {} }, mirror: { same: true } };
if (part('day')) console.log('\nthe first 18 days with all three acts');
if (part('day')) for (let day = SINCE; day < SINCE + 18; day++) {
  const c = challengeOf(day);
  line(`${new Date(day * 864e5).toISOString().slice(0, 10)} ${c.boss} ${c.twists} (${c.power})`, wins(c.boss, { twists: c.twists, power: c.power, ...ALIKE[c.boss] }));
}
