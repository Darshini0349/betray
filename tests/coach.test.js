import { describe, it, expect } from 'vitest';
import { fightTip } from '../src/ui/coach.js';
import level1 from '../src/levels/level-01.js';
import level2 from '../src/levels/level-02.js';
import level3 from '../src/levels/level-03.js';
import level4 from '../src/levels/level-04.js';
import level5 from '../src/levels/level-05.js';
import level6 from '../src/levels/level-06.js';
import level7 from '../src/levels/level-07.js';
import level8 from '../src/levels/level-08.js';
import level9 from '../src/levels/level-09.js';

const best = (c) => ({ confidence: c, guess: 'left', move: 'up', turn: 4 });
const base = { lies: 4, believed: 2, reads: 8, timeouts: 0, bluffs: 0 };
const h = (outcome, confidence, extra = {}) => ({ turn: 1, outcome, confidence, guess: 'left', move: outcome === 'read' ? 'left' : 'up', doubting: false, ...extra });

describe('the tip on the poster comes from your fight', () => {
  it('Act I: names your best lie and the 80% line', () => {
    const tip = fightTip({ level: level1, won: false, stats: { ...base, bestLie: best(0.63) } });
    expect(tip).toBe('Your best lie was 63%. Repeat one direction until 80%, then switch.');
  });

  it('a random first-turn "lie" at 25% counts as never fooling it', () => {
    const tip = fightTip({ level: level1, won: false, stats: { ...base, lies: 1, believed: 0, reads: 39, bestLie: best(0.25) } });
    expect(tip).toBe('It read you 39 times, and you never fooled it. Repeat one direction until 80%, then switch.');
  });

  it('a win says something new (the best lie is already on the card)', () => {
    const tip = fightTip({ level: level1, won: true, stats: { ...base, reads: 12, bestLie: best(0.86) } });
    expect(tip).toBe("It still read you 12 times. Switch as soon as it passes 80% and you'll take fewer hits.");
  });

  it('too slow comes first, and points at the slower timer', () => {
    const tip = fightTip({ level: level1, won: false, stats: { ...base, timeouts: 4, bestLie: best(0.9) } });
    expect(tip).toMatch(/^You were too slow 4 times\./);
    expect(tip).toMatch(/Slower timer/);
  });

  it('Act I: waiting far past 80% gets "switch sooner"', () => {
    const history = [h('read', 0.87), h('read', 0.9), h('read', 0.88), h('betrayal', 0.86)];
    const tip = fightTip({ level: level1, won: false, stats: { ...base, bestLie: best(0.86) }, history });
    expect(tip).toBe('It read you 3 times when it was over 85% sure. Switch as soon as it passes 80%.');
  });

  it('Act II: walking into its expected lie is called out', () => {
    const doubt = { doubting: true, guess: 'up', move: 'up' };
    const history = [h('read', 0.71, doubt), h('read', 0.6, doubt), h('betrayal', 0.7)];
    const tip = fightTip({ level: level2, won: false, stats: { ...base, bestLie: best(0.7) }, history });
    expect(tip).toBe('It expected your lie twice, and you went right into it. When it says Expects a lie, repeat your habit.');
  });

  it('Act II: a win with bluffs says so, and never says "wait for 80%"', () => {
    const tip = fightTip({ level: level2, won: true, stats: { ...base, bluffs: 3, bestLie: best(0.71) }, history: [h('betrayal', 0.71, { doubting: true })] });
    expect(tip).toBe('You bluffed it 3 times: it never saw your habit coming.');
    expect(fightTip({ level: level2, won: false, stats: { ...base, lies: 0, believed: 0, bestLie: null } })).not.toMatch(/80%/);
  });

  const act3 = { ...base, tricked: 0, caught: 0, bestLie: best(0.8) };
  it('Act III: being tricked points at its eyes', () => {
    const tip = fightTip({ level: level3, won: false, stats: { ...act3, tricked: 3 } });
    expect(tip).toBe('It tricked you 3 times. If its eyes are on you, go into the claw.');
  });

  it('Act III: always running at the same point is called out', () => {
    const history = [h('betrayal', 0.81), h('betrayal', 0.78), h('betrayal', 0.8), h('read', 0.7)];
    expect(fightTip({ level: level3, won: false, stats: act3, history })).toBe('You always ran near 80%. Run earlier sometimes.');
  });

  it('Act III: a win says how you handled the fakes (the count is already on the card)', () => {
    expect(fightTip({ level: level3, won: true, stats: { ...act3, caught: 2 } })).toBe("It never tricked you. That's how it's done.");
    expect(fightTip({ level: level3, won: true, stats: { ...act3, caught: 2, tricked: 1 } })).toBe('It still tricked you once. Watch its eyes.');
  });

  const act4 = { ...base, seen: 0, bestLie: best(0.8) };
  it('Act IV: running to an eye comes first', () => {
    expect(fightTip({ level: level4, won: false, stats: { ...act4, seen: 3 } })).toBe("It had seen 3 of your lies before. Don't run to an eye.");
  });

  it('Act IV: one habit for the whole fight is called out', () => {
    const one = [h('betrayal', 0.8), h('betrayal', 0.78), h('read', 0.8)];
    expect(fightTip({ level: level4, won: false, stats: act4, history: one })).toBe('You kept one habit, and it only has 3 lies. After 2 lies, teach it a new habit.');
    const two = [...one, h('betrayal', 0.78, { guess: 'up', move: 'left' })];
    expect(fightTip({ level: level4, won: false, stats: act4, history: two })).toBe('It read you 8 times. After 2 lies, teach it a new habit.');
  });

  it('Act IV: a win says if it caught an old lie', () => {
    expect(fightTip({ level: level4, won: true, stats: act4 })).toBe("You never told the same lie twice. That's how it's done.");
    expect(fightTip({ level: level4, won: true, stats: { ...act4, seen: 1 } })).toBe('It still caught an old lie. Watch for the eyes.');
  });

  const act5 = { ...base, seen: 0, tricked: 0, caught: 0, bestLie: best(0.8) };
  const bite = h('read', 0.8, { watch: true });
  it('Act V: a loss names what cost you most', () => {
    expect(fightTip({ level: level5, won: false, stats: { ...act5, tricked: 2 }, history: [bite, bite] })).toBe('It tricked you twice. If its eyes are on you, go into the claw.');
    expect(fightTip({ level: level5, won: false, stats: { ...act5, tricked: 1 }, history: [bite, bite, bite] })).toBe('Red nails hit you 3 times. If the claw is real, run to a new spot.');
    expect(fightTip({ level: level5, won: false, stats: { ...act5, seen: 2 }, history: [h('read', 0.6)] })).toBe("It had seen 2 of your lies before. Don't run to an eye.");
    expect(fightTip({ level: level5, won: false, stats: { ...act5, lies: 0, believed: 0, bestLie: null } })).toMatch(/never fooled it\. Repeat one direction/);
  });

  it('Act V: a win says what you still missed', () => {
    expect(fightTip({ level: level5, won: true, stats: { ...act5, tricked: 1, seen: 1 } })).toBe('It still tricked you once. Watch its eyes.');
    expect(fightTip({ level: level5, won: true, stats: { ...act5, seen: 2 } })).toBe('It still caught 2 old lies. Watch the floor.');
    expect(fightTip({ level: level5, won: true, stats: act5 })).toBe("No tricks, no old lies. That's how it's done.");
  });

  const act6 = { ...base, bestLie: best(0.64) };
  const tip6 = (won, history, over = {}) => fightTip({ level: level6, won, stats: { ...act6, ...over }, history });
  const lie = h('betrayal', 0.64);
  it('Act VI: a loss says if you waited, strayed from your song, or lied too soon', () => {
    const sure = h('read', 0.6);
    expect(tip6(false, [sure, sure, sure, lie, h('read', 0.33)])).toBe("It hit you 3 times when it was sure. Skip a note as soon as it's sure.");
    expect(tip6(false, [lie, h('read', 0.33), lie, h('read', 0.33)])).toBe('Twice, your lie landed outside your song. Land on a spot it knows.');
    expect(tip6(false, [lie, ...Array(5).fill(h('unfooled', 0.54))])).toBe('You changed your song before it was sure. Play it twice first.');
    expect(tip6(false, [lie, lie, lie])).toBe('It read you 8 times. Play your song twice, then backwards.');
    expect(tip6(false, [], { lies: 0, believed: 0, bestLie: null })).toMatch(/never fooled it\. Repeat a song of 3 moves/);
  });

  it('Act VI: a win says what you still missed', () => {
    expect(tip6(true, [h('read', 0.6), lie])).toBe('It still hit you once when it was sure. Skip a note sooner.');
    expect(tip6(true, [h('read', 0.54), lie])).toBe("You broke every note it was sure of. That's how it's done.");
  });

  const tip7 = (won, history, over = {}) => fightTip({ level: level7, won, stats: { ...act6, ...over }, history });
  const cue = (outcome, move, at, confidence = 0.6) => h(outcome, confidence, { guess: 'left', when: 'early', move, at });
  const [place, time, both, hit] = [cue('betrayal', 'up', 'early'), cue('betrayal', 'left', 'late'), cue('betrayal', 'up', 'late'), cue('read', 'left', 'early')];
  it('Act VII: a loss says which half of the plan was missing', () => {
    expect(tip7(false, [both, both, hit, hit, hit])).toBe('Twice, you changed the place and the time. Change only one.');
    expect(tip7(false, [place, time, hit, hit, hit])).toBe("It hit you 3 times when it was sure. Lie as soon as it's sure.");
    expect(tip7(false, [place, time, ...Array(5).fill(cue('unfooled', 'up', 'early', 0.5))])).toBe('You lied before it was sure. Repeat your move first.');
    expect(tip7(false, [place, place, place])).toBe('You only lied about the place. Lie about the time too.');
    expect(tip7(false, [time, time])).toBe('You only lied about the time. Lie about the place too.');
    expect(tip7(false, [place, time])).toBe('It read you 8 times. Take turns: lie about the place, then the time.');
    expect(tip7(false, [], { lies: 0, believed: 0, bestLie: null })).toMatch(/never fooled it\. Repeat one move at one time/);
  });

  it('Act VII: a win says what you still missed', () => {
    expect(tip7(true, [place, time, hit])).toBe('It still hit you once when it was sure. Lie a little sooner.');
    expect(tip7(true, [place, time])).toBe("You lied every time it was sure. That's how it's done.");
  });

  const tip8 = (won, history) => fightTip({ level: level8, won, stats: act6, history });
  const twin = (outcome, confidence = 0.64, by = null) => h(outcome, confidence, { by });
  const [split, crash, byComedy, byTragedy] = [twin('split', 0.78), twin('betrayal'), twin('read', 0.6, 'second'), twin('read', 0.6, 'first')];
  it('Act VIII: a loss says which part went wrong: the hold, the split or the dance', () => {
    expect(tip8(false, [byTragedy])).toBe('You never split them. Repeat a move about 5 times, then step away twice.');
    expect(tip8(false, [split, split])).toBe('You split them twice, but they never crashed. Next, go where neither claw is.');
    expect(tip8(false, [split, crash, byComedy, byComedy])).toBe("Comedy caught you twice. It's always on your last move.");
    expect(tip8(false, [split, crash, byTragedy, byTragedy, byTragedy])).toBe('You went back 3 times while they could still crash. Keep dancing.');
    expect(tip8(false, [twin('split', 0.66), twin('split', 0.6), crash])).toBe('You split them too early twice. Hold about 5 times first.');
    expect(tip8(false, [split, crash, ...Array(4).fill(twin('unfooled', 0.5))])).toBe("You kept running when Tragedy wasn't sure. Go back and hold.");
    expect(tip8(false, [split, crash])).toBe('They hit you 8 times. Hold about 5 times, split them, then keep them crashing.');
  });

  it('Act VIII: a win says if Comedy still caught you', () => {
    expect(tip8(true, [split, crash, byComedy])).toBe("Comedy still caught you once. It's always on your last move.");
    expect(tip8(true, [split, crash])).toBe("Comedy never caught you. That's how it's done.");
  });

  const tip9 = (won, history, over = {}) => fightTip({ level: level9, won, stats: { ...act6, ...over }, history });
  const on = (part, outcome, extra = {}) => h(outcome, 0.7, { part, ...extra });
  it('Act IX: a loss names the mask that cost you the most', () => {
    const [seen, trick, walked, sung, cued] = [on('critic', 'seen'), on('actor', 'tricked'), on('doubter', 'read', { doubting: true }), on('conductor', 'read'), on('prompter', 'read')];
    expect(tip9(false, [seen, seen, trick])).toBe('The Critic had seen 2 of your lies. Save a new one for it.');
    expect(tip9(false, [seen, trick, trick])).toBe('The Actor tricked you twice. If its eyes are on you, go into the claw.');
    expect(tip9(false, [walked, walked, walked])).toBe('The Doubter saw your lie coming 3 times. When it expects one, repeat your habit.');
    expect(tip9(false, [sung, sung])).toBe('The Conductor hit you twice when it was sure. Go another way sooner.');
    expect(tip9(false, [cued, cued])).toBe('The Prompter hit you twice when it was sure. Change the place or the time.');
    expect(tip9(false, Array(5).fill(on('counter', 'unfooled')))).toBe("It wasn't fooled 5 times. Wait until it's sure, then lie.");
    expect(tip9(false, [on('counter', 'read')])).toBe('Tell one lie again and again, and save a new one for the Critic.');
    expect(tip9(false, [], { lies: 0, believed: 0, bestLie: null })).toMatch(/never fooled it\. Repeat one direction/);
  });

  it('Act IX: a win says what you still missed', () => {
    expect(tip9(true, [on('critic', 'seen')])).toBe('The Critic had seen one of your lies. Save a new one for it.');
    expect(tip9(true, [on('counter', 'betrayal')])).toBe("Every mask fell for it. That's how it's done.");
  });

  it('Act III: never fooling it goes back to basics', () => {
    const tip = fightTip({ level: level3, won: false, stats: { ...act3, lies: 0, believed: 0, bestLie: null } });
    expect(tip).toBe("It read you 8 times, and you never fooled it. Repeat one direction, then switch once it's sure.");
  });
});
