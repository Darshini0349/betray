// The tip on the result poster: one or two short sentences about the fight you just played.
// Pure text (no DOM), so it's easy to read and test.
//
//   fightTip({ level, won, stats, history }) -> "Your best lie was 63%. Repeat one direction until 80%, then switch."
//
// level.coach picks the advice: 'counter' (Act I, the default) or 'doubter' (Act II, where
// waiting for 80% is the trap: it expects the lie by then) or 'actor' (Act III: watch its eyes)
// or 'critic' (Act IV: never tell the same lie twice, so change your habit)
// or 'director' (Act V: all of it at once, and don't wait past the pin)
// or 'prompter' (Act VII: take turns, a lie about the place and then about the time)
// or 'twins' (Act VIII: hold, split them, then dance while they crash)
// or 'understudy' (Act IX: plan for the next mask; it names the mask that cost you the most)
// or 'you' (Act X: know your own lies, in order; it names what cost you the most)
// or 'conductor' (Act VI: a song of three, broken as soon as it's sure, landing inside the song).

import { theme } from '../theme.js';
import { mirror } from '../engine/directions.js';

export const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
const pct = (c) => `${Math.round(c * 100)}%`;

// 'main': the act's own lesson. 'basics': how to fool it at all.
export function advice(level, kind = 'main') {
  if (level.coach === 'doubter') {
    return kind === 'basics' ? "Repeat one direction, then switch as soon as it's sure." : 'When it says Expects a lie, repeat your habit.';
  }
  if (level.coach === 'actor') {
    return kind === 'basics' ? "Repeat one direction, then switch once it's sure." : 'If its eyes are on you, go into the claw.';
  }
  if (level.coach === 'critic') {
    return kind === 'basics' ? "Repeat one direction, then switch once it's sure." : 'After 2 lies, teach it a new habit.';
  }
  if (level.coach === 'director') {
    return kind === 'basics' ? "Repeat one direction, then switch once it's sure." : 'After 2 lies, teach it a new habit.';
  }
  if (level.coach === 'conductor') {
    return kind === 'basics' ? "Repeat a song of 3 moves. Once it's sure, skip a note." : 'Play your song twice, then backwards.';
  }
  if (level.coach === 'prompter') {
    return kind === 'basics' ? "Repeat one move at one time. Once it's sure, change one of them." : 'Take turns: lie about the place, then the time.';
  }
  if (level.coach === 'twins') {
    return kind === 'basics' ? 'Repeat a move about 5 times, then step away twice.' : 'Hold about 5 times, split them, then keep them crashing.';
  }
  if (level.coach === 'understudy') {
    return kind === 'basics' ? "Repeat one direction, then switch once it's sure." : 'Tell one lie again and again, and save a new one for the Critic.';
  }
  if (level.coach === 'you') {
    return kind === 'basics' ? "Repeat one direction, then switch once it's sure." : 'It tells your lies back in the same order. Say them in your head.';
  }
  return `Repeat one direction until ${pct(theme.fight.readyLine)}, then switch.`;
}

// Act X: which mistake cost you the most health? Missing its smile, forgetting the order, forgetting
// the mirror, striking too soon, or an old lie.
function youTip({ won, history, reads, tail }) {
  const sum = (fn) => {
    const hits = history.filter(fn);
    return { n: hits.length, cost: hits.reduce((s, h) => s + h.playerDamage, 0) };
  };
  // you struck where it would go without the mirror
  const flipped = (h) => h.mirrored && h.move && h.move !== h.goes && mirror(h.move) === h.goes;
  const fooled = (h) => h.outcome === 'fooled' && !flipped(h);
  const slips = [
    [sum((h) => fooled(h) && h.move === h.guess), (k) => `You missed its smile ${times(k)}. When it smiles, strike where you lied.`],
    [sum((h) => fooled(h) && h.move !== h.guess), (k) => `You mixed up your lies ${times(k)}. It tells them in the order you did.`],
    [sum((h) => (h.outcome === 'fooled' || h.outcome === 'early') && flipped(h)), (k) => `You forgot the mirror ${times(k)}. In it, LEFT is RIGHT.`],
    [sum((h) => h.outcome === 'early' && !flipped(h)), (k) => `You struck too soon ${times(k)}. Wait until it smiles at you.`],
    [sum((h) => h.outcome === 'seen'), (k) => `You used an old lie ${times(k)}. Don't run to an eye.`],
  ].sort((a, b) => b[0].cost - a[0].cost);
  const [worst, say] = slips[0];
  if (won) return worst.n === 0 ? "You knew every lie you told. That's how it's done." : say(worst.n);
  if (worst.cost >= 18) return say(worst.n);
  return `It read you ${times(reads)}. ${tail}`;
}

// Act IX: which mask cost you the most? Each has its own mistake.
function understudyTip({ level, won, history, tail }) {
  const th = level.rules.betrayalThreshold;
  const n = (part, fn) => history.filter((h) => h.part === part && fn(h)).length;
  const sureRead = (h) => h.outcome === 'read' && h.confidence >= th;
  const slips = [
    [n('critic', (h) => h.outcome === 'seen'), (k) => `The Critic had seen ${k === 1 ? 'one' : k} of your lies. Save a new one for it.`],
    [n('actor', (h) => h.outcome === 'tricked'), (k) => `The Actor tricked you ${times(k)}. If its eyes are on you, go into the claw.`],
    [n('doubter', (h) => h.doubting && sureRead(h)), (k) => `The Doubter saw your lie coming ${times(k)}. When it expects one, repeat your habit.`],
    [n('conductor', sureRead), (k) => `The Conductor hit you ${times(k)} when it was sure. Go another way sooner.`],
    [n('prompter', sureRead), (k) => `The Prompter hit you ${times(k)} when it was sure. Change the place or the time.`],
  ].sort((a, b) => b[0] - a[0]);
  const [worst, say] = slips[0];
  if (won) return worst === 0 ? "Every mask fell for it. That's how it's done." : say(worst);
  if (worst >= 2) return say(worst);
  const soon = history.filter((h) => h.outcome === 'unfooled').length;
  if (soon >= 5) return `It wasn't fooled ${times(soon)}. Wait until it's sure, then lie.`;
  return worst === 1 ? say(1) : tail;
}

// Act VIII: which part went wrong? The hold, the split, or the dance.
function twinsTip({ level, won, history, reads, tail }) {
  const th = level.rules.betrayalThreshold;
  const n = (fn) => history.filter(fn).length;
  const splits = n((h) => h.outcome === 'split');
  if (splits === 0) return `You never split them. ${advice(level, 'basics')}`;
  if (n((h) => h.outcome === 'betrayal') === 0) return `You split them ${times(splits)}, but they never crashed. Next, go where neither claw is.`;
  const comedy = n((h) => h.outcome === 'read' && h.by === 'second'); // you repeated your last move
  const home = n((h) => h.outcome === 'read' && h.by === 'first' && h.confidence >= th); // you went back too soon
  if (won) return comedy > 0 ? `Comedy still caught you ${times(comedy)}. It's always on your last move.` : "Comedy never caught you. That's how it's done.";
  const early = n((h) => h.outcome === 'split' && h.confidence < level.readyLine - 0.04);
  const late = n((h) => h.outcome === 'unfooled');
  const worst = Math.max(comedy, home, early, late - 1); // (one "not fooled" is normal)
  if (worst >= 2) {
    if (comedy === worst) return `Comedy caught you ${times(comedy)}. It's always on your last move.`;
    if (early === worst) return `You split them too early ${times(early)}. Hold about 5 times first.`;
    if (home === worst) return `You went back ${times(home)} while they could still crash. Keep dancing.`;
    return "You kept running when Tragedy wasn't sure. Go back and hold.";
  }
  return `They hit you ${times(reads)}. ${tail}`;
}

export function fightTip({ level, won, stats, history = [] }) {
  const th = level.rules.betrayalThreshold;
  const ready = theme.fight.readyLine;
  const doubter = level.coach === 'doubter';
  const actor = level.coach === 'actor';
  const critic = level.coach === 'critic';
  const director = level.coach === 'director';
  const count = (fn) => history.filter(fn).length;

  const reads = stats.reads ?? count((h) => h.outcome === 'read');
  const timeouts = stats.timeouts ?? count((h) => h.outcome === 'timeout');
  const lies = stats.lies ?? count((h) => h.move && h.move !== h.guess);
  const believed = stats.believed ?? count((h) => h.outcome === 'betrayal');
  const best = stats.bestLie?.confidence ?? 0; // its surest guess you broke, fooled or not
  const doubts = count((h) => h.doubting && h.confidence >= th); // it expected a lie, and was sure
  const walkedIn = count((h) => h.doubting && h.confidence >= th && h.move === h.guess);
  const bluffs = stats.bluffs ?? count((h) => h.doubting && h.outcome === 'betrayal');
  const lateReads = count((h) => h.outcome === 'read' && h.confidence >= ready + 0.05);
  const tail = advice(level);

  if (timeouts >= 3) {
    return `You were too slow ${times(timeouts)}. Move as soon as the guess shows, or turn on Slower timer in Settings.`;
  }
  if (level.coach === 'twins') return twinsTip({ level, won, history, reads, tail });
  if (doubter && walkedIn >= 2) {
    return `It expected your lie ${times(walkedIn)}, and you went right into it. ${tail}`;
  }
  const tricked = stats.tricked ?? count((h) => h.outcome === 'tricked');
  if (actor && !won && tricked > 0) return `It tricked you ${times(tricked)}. ${tail}`;
  const seen = stats.seen ?? count((h) => h.outcome === 'seen');
  if (director && !won) {
    // what cost the most: running from fakes, or waiting in a real claw past the pin
    const bites = count((h) => h.outcome === 'read' && h.watch);
    const lost = tricked * level.rules.tricked;
    if (tricked > 0 && lost >= bites * level.rules.bite) return `It tricked you ${times(tricked)}. If its eyes are on you, go into the claw.`;
    if (bites >= 2 && believed > 0) return `Red nails hit you ${times(bites)}. If the claw is real, run to a new spot.`;
  }
  if ((critic || director) && !won && seen >= 2) return `It had seen ${seen} of your lies before. Don't run to an eye.`;
  // A "lie" at 25% (its first, random guess) isn't really a lie: treat it as never lying.
  if (lies === 0 || (believed === 0 && best < 0.4)) {
    return `It read you ${times(reads)}, and you never fooled it. ${advice(level, 'basics')}`;
  }
  if (believed === 0) return `Your lies came too soon: it was only ${pct(best)} sure. ${advice(level, 'basics')}`;

  if (level.coach === 'understudy') return understudyTip({ level, won, history, tail });
  if (level.coach === 'you') return youTip({ won, history, reads, tail });

  if (level.coach === 'conductor') {
    const sureReads = count((h) => h.outcome === 'read' && h.confidence >= th); // it was sure, and you let it hit you
    if (won) return sureReads > 0 ? `It still hit you ${times(sureReads)} when it was sure. Skip a note sooner.` : "You broke every note it was sure of. That's how it's done.";
    // a lie that landed on a spot it knows nothing about: your next lie has to start from nothing
    const strayed = history.filter((h, i) => h.outcome === 'betrayal' && history[i + 1]?.confidence < 0.45).length;
    if (sureReads >= 3 && sureReads >= strayed) return `It hit you ${times(sureReads)} when it was sure. Skip a note as soon as it's sure.`;
    if (strayed >= 2) return `${times(strayed)[0].toUpperCase()}${times(strayed).slice(1)}, your lie landed outside your song. Land on a spot it knows.`;
    if (count((h) => h.outcome === 'unfooled') >= 5) return "You changed your song before it was sure. Play it twice first.";
    return `It read you ${times(reads)}. ${tail}`;
  }

  if (level.coach === 'prompter') {
    const sureReads = count((h) => h.outcome === 'read' && h.confidence >= th); // it was sure, and you let it hit you
    const worked = history.filter((h) => h.outcome === 'betrayal');
    const both = worked.filter((h) => h.move !== h.guess && h.at !== h.when).length;
    const placeLies = worked.filter((h) => h.move !== h.guess).length;
    const timeLies = worked.filter((h) => h.at !== h.when).length;
    if (won) return sureReads > 0 ? `It still hit you ${times(sureReads)} when it was sure. Lie a little sooner.` : "You lied every time it was sure. That's how it's done.";
    if (both >= 2) return `${times(both)[0].toUpperCase()}${times(both).slice(1)}, you changed the place and the time. Change only one.`;
    if (sureReads >= 3) return `It hit you ${times(sureReads)} when it was sure. Lie as soon as it's sure.`;
    if (count((h) => h.outcome === 'unfooled') >= 5) return "You lied before it was sure. Repeat your move first.";
    if (placeLies >= 2 && timeLies === 0) return 'You only lied about the place. Lie about the time too.';
    if (timeLies >= 2 && placeLies === 0) return 'You only lied about the time. Lie about the place too.';
    return `It read you ${times(reads)}. ${tail}`;
  }

  if (doubter) {
    if (doubts > 0 && bluffs === 0) return `It expected a lie ${times(doubts)}, but you never bluffed. ${tail}`;
    // (a win already shows the best lie in big numbers: the tip says something new)
    if (won) return bluffs > 0 ? `You bluffed it ${times(bluffs)}: it never saw your habit coming.` : `You won without a bluff. ${tail}`;
    return `It read you ${times(reads)}. ${tail}`;
  }

  if (actor) {
    const caught = stats.caught ?? count((h) => h.fake && h.outcome === 'betrayal');
    if (won) {
      if (tricked > 0) return `It still tricked you ${times(tricked)}. Watch its eyes.`;
      return caught > 0 ? "It never tricked you. That's how it's done." : `You won without catching a fake. ${tail}`;
    }
    const ran = history.filter((h) => h.outcome === 'betrayal' && !h.fake).map((h) => h.confidence);
    if (ran.length >= 3 && Math.max(...ran) - Math.min(...ran) <= 0.06) {
      const usual = ran.reduce((a, b) => a + b, 0) / ran.length;
      return `You always ran near ${Math.round(usual * 20) * 5}%. Run earlier sometimes.`;
    }
    return `It read you ${times(reads)}. ${tail}`;
  }

  if (director && won) {
    if (tricked > 0) return `It still tricked you ${times(tricked)}. Watch its eyes.`;
    return seen > 0 ? `It still caught ${seen === 1 ? 'an old lie' : `${seen} old lies`}. Watch the floor.` : "No tricks, no old lies. That's how it's done.";
  }
  if (critic || director) {
    if (won) return seen > 0 ? `It still caught ${seen === 1 ? 'an old lie' : `${seen} old lies`}. Watch for the eyes.` : "You never told the same lie twice. That's how it's done.";
    // every lie that worked was told from the same habit: three is all it has
    const habits = new Set(history.filter((h) => h.outcome === 'betrayal' && !h.fake).map((h) => h.guess)).size;
    if (habits === 1 && believed >= 2) return `You kept one habit, and it only has 3 lies. ${tail}`;
    if (best < 0.7) return `Your best lie was only ${pct(best)}. Repeat your habit a little longer.`;
    return `It read you ${times(reads)}. ${tail}`;
  }

  if (best < ready) return `Your best lie was ${pct(best)}. ${tail}`;
  if (lateReads >= 3) {
    return `It read you ${times(lateReads)} when it was over ${pct(ready + 0.05)} sure. Switch as soon as it passes ${pct(ready)}.`;
  }
  if (won) {
    return reads >= 6
      ? `It still read you ${times(reads)}. Switch as soon as it passes ${pct(ready)} and you'll take fewer hits.`
      : `It only read you ${times(reads)}. That's how it's done.`;
  }
  return `Your best lie was ${pct(best)}, but it read you ${times(reads)}. ${tail}`;
}

// The strip of marks under the poster's first line: one per turn.
export const MARKS = {
  read: { word: 'read', shape: 'dot' }, // it guessed right: you were hit
  unfooled: { word: 'not fooled', shape: 'ring' }, // you lied, it wasn't sure
  betrayal: { word: 'betrayed', shape: 'diamond' }, // you lied, it believed you
  timeout: { word: 'too slow', shape: 'bar' },
  tricked: { word: 'tricked', shape: 'triangle' }, // you ran from an empty claw (Acts III, V)
  seen: { word: 'seen', shape: 'cross' }, // you used that lie already (Acts IV, V)
  split: { word: 'split', shape: 'split' }, // the Twins agreed and you stepped away (Act VIII)
  strike: { word: 'hit', shape: 'square' }, // your claw, on its habit (Act X)
  caught: { word: 'caught', shape: 'star' }, // ... on its lie
  fooled: { word: 'fooled', shape: 'down' }, // ... it lied, and you struck somewhere else
  early: { word: 'too soon', shape: 'half' }, // ... it didn't lie yet
};
export const markWord = (outcome, level) => (level?.twins && outcome === 'betrayal' ? 'crash' : MARKS[outcome].word);

export function stripSummary(history, level) {
  const n = (o) => history.filter((h) => h.outcome === o).length;
  const parts = Object.entries(MARKS)
    .map(([o]) => [n(o), markWord(o, level)])
    .filter(([k]) => k > 0)
    .map(([k, word]) => `${k} ${word}`);
  return `Turn by turn: ${parts.join(', ')}.`;
}
