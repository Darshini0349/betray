// Where the player is in the story, kept in the save (save.data.show). Pure: no storage here.
//   act     the act to play next: 1, 2, 3, or 4 when the story is over
//   moves   how often you went each way in the acts you won: the boss remembers this in the next one
//   best    the hardest lie, close the close calls, tries how often you started each act

export const LAST_ACT = 3;

export const freshRun = () => ({ act: 1, moves: {}, best: 0, close: 0, lies: 0, tries: {}, lost: {}, taught: {} });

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
