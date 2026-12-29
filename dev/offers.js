// Dev-only: the help offer on real posters, for measuring and photographing.
//   const { offerPoster, measure } = await import('/dev/offers.js');
import { getLevel } from '/src/levels/index.js';
import { bots, playFight } from '/tests/bots.js';

export const LOSERS = { 1: 'followThenBreak', 2: 'doubleBluff', 3: 'missesSome', 4: 'random', 5: 'random', 6: 'singsBadly', 7: 'cueBadly', 8: 'dancesBadly', 9: 'plansBadly', 10: 'knowsBadly' };
export const KINDS = {
  'weaker boss?': { won: false, record: { wins: 0, plays: 12, lostInRow: 12 } },
  'lost with help': { won: false, helped: true, record: { wins: 0, plays: 12, lostInRow: 12 } },
  'won with help': { won: true, helped: true, record: { wins: 1, plays: 12, helpedWins: 1 } },
};

// Shows the poster of a long fight (the longest of twelve has the most marks).
export function offerPoster(A, id, kind) {
  const level = getLevel(id);
  let f = null;
  for (let seed = 1; seed <= 12; seed++) {
    const g = playFight(level, bots[LOSERS[id]], seed);
    if (!f || g.history.length > f.history.length) f = g;
  }
  A.go('result', { level, stats: f.stats, history: f.history, ...KINDS[kind] }, { instant: true });
  A.step(1);
  document.getAnimations().forEach((a) => a.finish());
}

// How far each poster is from the top curtain (negative: it covers it).
export function measure(A) {
  const drape = Math.max(44, innerHeight * 0.075);
  const out = {};
  for (const id of Object.keys(LOSERS))
    for (const kind of Object.keys(KINDS)) {
      offerPoster(A, Number(id), kind);
      const el = document.querySelector('.poster');
      out[`${id} ${kind}`] = [Math.round(innerHeight - drape - el.offsetHeight), el.offsetHeight];
    }
  return out;
}
