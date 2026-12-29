// Act X on screen: its words, hints, tips and poster, and the ending's layout. (The rules: you.test.js)
import { describe, expect, it } from 'vitest';
import level from '../src/levels/level-10.js';
import level1 from '../src/levels/level-01.js';
import level9 from '../src/levels/level-09.js';
import { createFight } from '../src/engine/fight.js';
import { createRng } from '../src/engine/rng.js';
import { createTutorial } from '../src/ui/tutorial.js';
import { fightTip, MARKS, stripSummary } from '../src/ui/coach.js';
import { posterText } from '../src/ui/resultScreen.js';
import { sceneWords, turning } from '../src/render/scenes.js';
import { meterWords } from '../src/render/hud.js';
import { endingLayout, ENDING } from '../src/ui/endingScreen.js';
import { bots, playFight } from './bots.js';

describe('Act X: whose claw it is, in words', () => {
  const run = { role: 'run', of: 2, told: 0, mirrored: false };
  it('says how many lies, and which one is next', () => {
    expect(sceneWords(level, { ...run, of: 1 })).toMatchObject({ title: 'IT HAS THE CLAW', card: 'TELL IT ONE LIE', line: 'Tell it lie.' });
    expect(sceneWords(level, run)).toMatchObject({ card: 'TELL IT TWO LIES', line: 'Tell it lie 1 of 2.' });
    expect(sceneWords(level, { ...run, of: 3, told: 2 }).line).toBe('Tell it lie 3 of 3.');
    expect(sceneWords(level, { ...run, role: 'claw' })).toMatchObject({ title: 'THE CLAW IS YOURS', name: 'YOUR CLAW', line: 'It will tell your lie 1 of 2.' });
    expect(sceneWords(level, { ...run, role: 'claw', of: 3, mirrored: true })).toMatchObject({ title: "IT'S YOUR REFLECTION", card: 'LEFT IS RIGHT' });
    expect(sceneWords(level1, { role: null })).toBeNull();
  });
  it('the change of scene is over before the clock starts', () => {
    expect(turning({ phase: 'swap', phaseTime: 0, phaseDur: 1.4 })).toBe(0);
    expect(turning({ phase: 'swap', phaseTime: 0.8, phaseDur: 1.4 })).toBe(1);
    expect(turning({ phase: 'dodge', phaseTime: 0, phaseDur: 2 })).toBe(1);
  });
  it('the meter says when it may lie, but never when it does', () => {
    const m = { shown: 0.7, threshold: 0.55, ready: 0.65, mine: true };
    expect(meterWords(m)).toBe('ITS HABIT · STRIKE THERE');
    expect(meterWords({ ...m, watch: true })).toBe('MAY LIE · WATCH ITS FACE');
  });
});

describe('Act X: the first fight', () => {
  // the hints of a whole fight: [hint, holding, turn]
  function hints(name, seed) {
    const tut = createTutorial(level, {});
    const fight = createFight(level, { seed });
    const move = bots[name].make();
    const rng = createRng(seed);
    const out = [];
    while (!fight.state.over) {
      const turn = fight.startTurn();
      const text = tut.next(turn);
      if (text) out.push({ text, hold: tut.holding, turn });
      fight.resolve(move({ ...turn, rng }));
    }
    return { out, owed: tut.owed };
  }
  it('stops the clock once for each new idea, and names the right spot', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const { out, owed } = hints('knowsItself', seed);
      const held = out.filter((h) => h.hold);
      expect(held).toHaveLength(4);
      expect(held[0].text).toBe(`Now strike. It repeats you: ${held[0].turn.guess.toUpperCase()}.`);
      expect(held[1].turn.lying).toBe(true);
      expect(held[1].text).toContain(`Strike ${held[1].turn.goes.toUpperCase()}.`);
      expect(held[2].turn.role).toBe('run');
      expect(held[2].text).not.toContain(held[2].turn.seen[0].toUpperCase());
      expect(held[3].turn.mirrored).toBe(true);
      expect(owed).toBe(false);
    }
  });
  it("comes back next time if you didn't reach the mirror", () => {
    const { owed } = hints('sameLie', 3);
    expect(owed).toBe(true);
  });
  it('hints stay short enough for a phone', () => {
    for (const s of level.tutorial) expect(s.text.length).toBeLessThanOrEqual(36);
  });
});

describe('Act X: the poster', () => {
  const at = (o, h = {}) => ({ outcome: o, playerDamage: 20, bossDamage: 0, confidence: 0.7, guess: 'left', move: 'up', goes: 'up', mirrored: false, ...h });
  const won = [at('betrayal'), at('caught')];
  const tip = (history, w = false) =>
    fightTip({ level, won: w, stats: { lies: 2, believed: 2, reads: 4, timeouts: 0, seen: 0, bestLie: { confidence: 0.7 } }, history: [...won, ...history] });

  it('has its own headlines', () => {
    const f = playFight(level, bots.knowsItself, 1);
    const t = posterText({ level, won: true, stats: f.stats, history: f.history });
    expect(t.title).toBe('YOU KNEW YOU');
    expect(t.titleTop).toBe('YOU KNEW');
    expect(t.lies).toMatch(/^You lied \d+ times\. It told \d+ back\. You caught them all\.$/);
    expect(t.best.label).toBe('Best lie');
    const l = posterText({ level, won: false, stats: { ...f.stats, catches: 1, fooled: 0, lies: 1 } });
    expect(l.title).toBe('YOU FOOLED YOU');
    expect(l.lies).toBe('You lied once. It told one back, and you caught it.');
    expect(posterText({ level: level9, won: true, stats: { ...f.stats, caught: 0 } }).title).toBe('IT BELIEVED YOU');
  });
  it('names the mistake that cost the most', () => {
    expect(tip([], true)).toMatch(/You knew every lie/);
    expect(tip([at('fooled', { move: 'left' })])).toMatch(/missed its smile once/);
    expect(tip([at('fooled', { move: 'down' })])).toMatch(/mixed up your lies once/);
    expect(tip([at('fooled', { move: 'left', guess: 'down', goes: 'right', mirrored: true })])).toMatch(/forgot the mirror once/);
    expect(tip([at('early', { playerDamage: 11, move: 'down', goes: 'left' }), at('early', { playerDamage: 11, move: 'up', goes: 'left' })])).toMatch(/struck too soon twice/);
    expect(tip([at('seen', { playerDamage: 11 }), at('seen', { playerDamage: 11 })])).toMatch(/old lie twice/);
    expect(tip([])).toMatch(/^It read you 4 times\. It tells your lies back/);
  });
  it('every result has its own shape', () => {
    const shapes = Object.values(MARKS).map((m) => m.shape);
    expect(new Set(shapes).size).toBe(shapes.length);
    const f = playFight(level, bots.knowsBadly, 5);
    for (const h of f.history) expect(MARKS[h.outcome], h.outcome).toBeDefined();
    expect(stripSummary([at('strike'), at('caught'), at('fooled'), at('early')], level)).toBe('Turn by turn: 1 hit, 1 caught, 1 fooled, 1 too soon.');
  });
});

describe('the ending', () => {
  it('takes about five seconds, in order', () => {
    const t = [ENDING.out, ENDING.on, ENDING.down, ENDING.worn, ENDING.title, ENDING.done];
    expect([...t].sort((a, b) => a - b)).toEqual(t);
    expect(ENDING.done).toBeLessThan(6.5);
  });
  it.each([[1440, 900], [1024, 600], [844, 390], [390, 844], [320, 568]])('fits %i x %i', (w, h) => {
    const L = endingLayout(w, h);
    expect(L.title + L.word * 1.15).toBeLessThan(L.head.cy - L.head.r);
    expect(L.title - L.word * 0.6).toBeGreaterThan(Math.max(44, h * 0.065));
    expect(L.body.y + L.size * 0.7).toBeLessThan(h);
  });
});
