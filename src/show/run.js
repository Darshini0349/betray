// Where the player is in the story, kept in the save (save.data.show). Pure: no storage here.
//   act     the act to play next: 1, 2, 3, or 4 when the story is over
//   moves   how often you went each way in the acts you won: the boss remembers this in the next one
//   best    the hardest lie, close the close calls, tries how often you started each act
//   level   how hard the next fight is, -1 to 1 (fair.js). null: not measured yet
//   diary   your last moves, one letter each (profile.js): what kind of player you are
//   bosses  the other bosses of Act I: { actor: { won, tries, lost, best, taught, rank } }. They change nothing in the story.
//           rank: the hardest fight you won against it, 1 to 3 (twists.js)
//           also { chase, mirror }: the harder fights of Acts II and III. Their fight I is the one in the story
//   power   the power you take into a fight (powers.js). null: the first you have, 'none': no power
//   daily   the daily challenge (daily.js)
//   life    ONE LIFE: { best }, the most bosses you fooled in one run (oneLife.js)

export const LAST_ACT = 3;
export const BOSSES = ['conductor', 'actor', 'twins']; // in the order NEXT BOSS brings them
export const HARDER = { chase: 2, mirror: 3 }; // acts of the story with fights II and III: their name and number
export const FOES = [...BOSSES, ...Object.keys(HARDER)]; // everything in run.bosses

export const freshRun = () => ({ act: 1, moves: {}, best: 0, close: 0, lies: 0, tries: {}, lost: {}, taught: {}, bosses: {}, level: null, diary: '', power: null, daily: null, life: null });

export const readRun = (data) => ({ ...freshRun(), ...(data?.show ?? {}) });

export const isOpen = (run, act) => act <= Math.max(1, run.act);

// The ways you went, added up over the acts before this one.
export function habitsBefore(run, act) {
  const sum = { left: 0, right: 0, up: 0, down: 0 };
  for (const [n, moves] of Object.entries(run.moves)) {
    if (Number(n) >= act) continue;
    for (const way in sum) sum[way] += moves?.[way] ?? 0;
  }
  return sum;
}

const plus = (counts, act) => ({ ...counts, [act]: (counts[act] ?? 0) + 1 });

export function afterAct(run, act, s) {
  const next = {
    ...run,
    best: Math.max(run.best, s.best),
    tries: plus(run.tries, act),
    lost: s.won ? { ...run.lost, [act]: 0 } : plus(run.lost, act),
  };
  if (!s.won) return next;
  next.act = Math.max(run.act, act + 1);
  next.close = run.close + s.close;
  next.lies = run.lies + s.lies;
  if (s.moves) next.moves = { ...run.moves, [act]: { ...s.moves } };
  return next;
}

// After two losses in a row the act may be played slower (the player chooses it).
export const SLOWER = 1.25;
export const mayGoSlower = (run, act) => (run.lost[act] ?? 0) >= 2;

// The other bosses of Act I. lost counts the losses in a row, as for the acts.
const NEW_BOSS = { won: 0, tries: 0, lost: 0, best: 0, taught: false, rank: 0 };
export function bossRun(run, boss) {
  const b = { ...NEW_BOSS, ...run.bosses?.[boss] };
  if (!b.rank && (b.won > 0 || run.act > HARDER[boss])) b.rank = 1; // beaten before there were three fights, or in the story
  return b;
}
export const isRankOpen = (run, boss, rank) => rank <= bossRun(run, boss).rank + 1;
export const bossesOpen = (run) => run.act > 1;
export const bossMayGoSlower = (run, boss) => bossRun(run, boss).lost >= 2;

export function afterBoss(run, boss, s, rank = 1) {
  const b = bossRun(run, boss);
  const now = { ...b, tries: b.tries + 1, best: Math.max(b.best, s.best), won: b.won + (s.won ? 1 : 0), lost: s.won ? 0 : b.lost + 1, rank: s.won ? Math.max(b.rank, rank) : b.rank };
  return { ...run, bosses: { ...run.bosses, [boss]: now } };
}

export const taughtBoss = (run, boss) => ({ ...run, bosses: { ...run.bosses, [boss]: { ...bossRun(run, boss), taught: true } } });

// The next one you haven't beaten, after this one first. Null: you beat them all.
export function nextBoss(run, boss) {
  const from = BOSSES.indexOf(boss) + 1;
  return [...BOSSES.slice(from), ...BOSSES.slice(0, from)].find((id) => !bossRun(run, id).won) ?? null;
}

// The next harder fight of an act of the story, if there is one: { act, boss, rank }.
function nextOf(run, id) {
  const { rank } = bossRun(run, id);
  return rank >= 1 && rank < 3 ? { act: HARDER[id], boss: id, rank: rank + 1 } : null;
}

// What comes after a won fight. On the roofs: the next one there. Else first every boss once, then their
// fights II, then III, and then the roofs. Null: nothing left.
export function nextFight(run, boss) {
  if (HARDER[boss] && nextOf(run, boss)) return nextOf(run, boss);
  const fresh = nextBoss(run, boss);
  if (fresh) return { boss: fresh, rank: 1 };
  const from = Math.max(0, BOSSES.indexOf(boss));
  const all = [...BOSSES.slice(from), ...BOSSES.slice(0, from)].map((id) => ({ boss: id, rank: bossRun(run, id).rank + 1 }));
  return all.filter((f) => f.rank <= 3).sort((a, b) => a.rank - b.rank)[0] ?? Object.keys(HARDER).map((id) => nextOf(run, id)).find(Boolean) ?? null;
}
