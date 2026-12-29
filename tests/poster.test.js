import { describe, it, expect } from 'vitest';
import { posterText, times } from '../src/ui/resultScreen.js';
import level from '../src/levels/level-01.js';
import level2 from '../src/levels/level-02.js';
import level3 from '../src/levels/level-03.js';
import level4 from '../src/levels/level-04.js';
import level7 from '../src/levels/level-07.js';
import level8 from '../src/levels/level-08.js';
import level9 from '../src/levels/level-09.js';

const stats = (over) => ({ lies: 5, believed: 3, reads: 6, timeouts: 0, bluffs: 0, bestLie: { confidence: 0.87, guess: 'left', move: 'up', turn: 9 }, ...over });
const turn = (outcome, confidence = 0.7, extra = {}) => ({ turn: 1, outcome, confidence, guess: 'left', move: outcome === 'read' ? 'left' : 'up', doubting: false, ...extra });

describe('result poster words', () => {
  it('says once and twice, not "1 times"', () => {
    expect(times(1)).toBe('once');
    expect(times(2)).toBe('twice');
    expect(times(5)).toBe('5 times');
  });

  it('uses sentence case for the small lines, and shows the record', () => {
    const t = posterText({ level, won: true, stats: stats(), record: { wins: 1, plays: 2 } });
    expect(t.kicker).toBe('Act I · The Counter');
    expect(t.verdict).toBe('You win.');
    expect(t.record).toBe('Won 1 of 2');
  });

  it('shows the best lie it believed on a win', () => {
    const t = posterText({ level, won: true, stats: stats(), record: { wins: 1, plays: 2 } });
    expect(t.title).toBe('IT BELIEVED YOU');
    expect(t.lies).toBe('You lied 5 times. It believed you 3 times.');
    expect(t.best.big).toBe('87%');
    expect(t.best.line).toBe("sure you'd go LEFT. You went UP.");
  });

  it('never calls an unbelieved lie the "best lie", and the tip says why', () => {
    const t = posterText({
      level,
      won: false,
      stats: stats({ lies: 1, believed: 0, bestLie: { confidence: 0.48, guess: 'left', move: 'up', turn: 1 } }),
    });
    expect(t.best).toBeNull();
    expect(t.tip).toBe('Your lies came too soon: it was only 48% sure. Repeat one direction until 80%, then switch.');
    expect(t.lies).toBe('You lied once. It believed you never.');
  });

  it('handles a fight with no lies at all', () => {
    const t = posterText({ level, won: false, stats: stats({ lies: 0, believed: 0, bestLie: null }) });
    expect(t.lies).toBe('You never lied to it.');
    expect(t.verdict).toBe('You lose.');
  });

  it('has one strip mark per turn, and a summary in words', () => {
    const history = [turn('read'), turn('read'), turn('unfooled', 0.4), turn('betrayal', 0.81), turn('timeout')];
    const t = posterText({ level, won: false, stats: stats(), history });
    expect(t.strip).toEqual(['read', 'read', 'unfooled', 'betrayal', 'timeout']);
    expect(t.stripLabel).toBe('Turn by turn: 2 read, 1 not fooled, 1 betrayed, 1 too slow.');
  });

  it('Act III counts caught fakes apart from lies, and marks the tricks', () => {
    const history = [turn('betrayal', 0.8), turn('tricked', 0.8), turn('betrayal', 0.8, { fake: true, move: 'left' })];
    const t = posterText({ level: level3, won: true, stats: stats({ lies: 2, believed: 1, caught: 1, tricked: 1 }), history });
    expect(t.kicker).toBe('Act III · The Actor');
    expect(t.lies).toBe('You lied twice. It believed you once. You caught its act once.');
    expect(t.strip).toEqual(['betrayal', 'tricked', 'betrayal']);
    expect(t.stripLabel).toBe('Turn by turn: 2 betrayed, 1 tricked.');
  });

  it('Act IV marks the lies it had seen before', () => {
    const history = [turn('betrayal', 0.8), turn('seen', 0.8), turn('read', 0.8)];
    const t = posterText({ level: level4, won: false, stats: stats({ lies: 2, believed: 1, seen: 1 }), history });
    expect(t.kicker).toBe('Act IV · The Critic');
    expect(t.stripLabel).toBe('Turn by turn: 1 read, 1 betrayed, 1 seen.');
  });

  it('Act II has its own kicker and tips', () => {
    const t = posterText({ level: level2, won: false, stats: stats({ lies: 0, believed: 0, bestLie: null }) });
    expect(t.kicker).toBe('Act II · The Doubter');
    expect(t.tip).toMatch(/as soon as it's sure/);
  });

  it('Act VII: the best lie names the time, and only what you changed', () => {
    const line = (move, at) => {
      const bestLie = { confidence: 0.64, guess: 'left', when: 'early', move, at, turn: 5 };
      return posterText({ level: level7, won: true, stats: { lies: 3, believed: 3, reads: 0, timeouts: 0, bestLie } }).best.line;
    };
    expect(line('left', 'late')).toBe("sure you'd go LEFT, EARLY. You went LATE.");
    expect(line('up', 'early')).toBe("sure you'd go LEFT, EARLY. You went UP.");
    expect(line('up', 'late')).toBe("sure you'd go LEFT, EARLY. You went UP, LATE.");
  });

  it('Act IX counts the masks that fell: one for each lie that landed or fake you walked into', () => {
    const lies = (over) => posterText({ level: level9, won: false, stats: stats({ lies: 5, believed: 3, ...over }) }).lies;
    expect(lies({ caught: 2 })).toBe('You lied 5 times. 5 masks fell.');
    expect(lies({ believed: 1 })).toBe('You lied 5 times. One mask fell.');
    expect(lies({ lies: 0, believed: 0 })).toBe('You never lied to it. No mask fell.');
    expect(posterText({ level: level9, won: true, stats: stats() })).toMatchObject({ kicker: 'Act IX · The Understudy', title: 'IT BELIEVED YOU' });
  });

  it('Act VIII says THEY, counts splits and crashes, and names both guesses', () => {
    const history = [turn('read', 0.7), turn('split', 0.78), turn('betrayal', 0.64)];
    const bestLie = { confidence: 0.64, guess: 'left', second: { guess: 'up', confidence: 0.58 }, move: 'down', turn: 7 };
    const make = (won, over) => posterText({ level: level8, won, stats: { lies: 1, believed: 1, splits: 1, reads: 1, timeouts: 0, bestLie, ...over }, history });
    const t = make(true, {});
    expect(t).toMatchObject({ kicker: 'Act VIII · The Twins', titleTop: 'THEY BELIEVED', lies: 'You split them once. They crashed once.' });
    expect(t.best).toMatchObject({ label: 'Best crash', line: 'Tragedy said LEFT, Comedy said UP. You went DOWN.' });
    expect(t.stripLabel).toBe('Turn by turn: 1 read, 1 crash, 1 split.');
    expect(make(false, { believed: 0 })).toMatchObject({ titleTop: 'THEY KNEW', lies: 'You split them once. They never crashed.' });
    expect(make(false, { believed: 0, splits: 0 }).lies).toBe('You never split them.');
  });
});
