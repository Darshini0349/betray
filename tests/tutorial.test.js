import { describe, expect, it } from 'vitest';
import { createTutorial } from '../src/ui/tutorial.js';
import { meterWords } from '../src/render/hud.js';
import level1 from '../src/levels/level-01.js';
import level2 from '../src/levels/level-02.js';
import level3 from '../src/levels/level-03.js';
import level4 from '../src/levels/level-04.js';
import level5 from '../src/levels/level-05.js';
import level6 from '../src/levels/level-06.js';
import level7 from '../src/levels/level-07.js';
import level8 from '../src/levels/level-08.js';
import level9 from '../src/levels/level-09.js';
import { createFight } from '../src/engine/fight.js';
import { createRng } from '../src/engine/rng.js';
import { bots } from './bots.js';

const turn = (n, confidence, extra = {}) => ({ turn: n, confidence, guess: 'left', habit: 'left', doubting: false, ...extra });

describe('tutorial hints', () => {
  it('Level 1 reads as before: left, again, then go another way once it is sure', () => {
    let done = 0;
    const t = createTutorial(level1, { onDone: () => done++ });
    expect(t.next(turn(1, 0.25))).toBe('Dodge left.');
    expect(t.next(turn(2, 0.625))).toBe("Again. It's learning.");
    expect(t.next(turn(3, 0.5))).toBe("Again. It's learning."); // waiting until it's sure
    expect(t.next(turn(4, 0.6))).toBe("Now it's sure. Go another way.");
    expect(done).toBe(1);
    expect(t.next(turn(5, 0.8))).toBeNull();
  });

  it('Level 1 stops nagging after turn 7 if it never gets sure', () => {
    const t = createTutorial(level1);
    t.next(turn(1, 0.25));
    t.next(turn(2, 0.3));
    for (let n = 3; n <= 7; n++) expect(t.next(turn(n, 0.3))).toBe("Again. It's learning.");
    expect(t.next(turn(8, 0.3))).toBeNull();
    expect(t.active).toBe(false);
  });

  it('Level 2 waits quietly for its first sure doubt, then names your habit', () => {
    let done = 0;
    const t = createTutorial(level2, { onDone: () => done++ });
    expect(t.next(turn(1, 0.25))).toBe('Teach it a habit, like before.');
    expect(t.next(turn(2, 0.625))).toBe("It's sure. Lie to it.");
    expect(t.next(turn(3, 0.6))).toBeNull(); // no wait text: quiet
    expect(t.next(turn(4, 0.47, { doubting: true, guess: 'up' }))).toBeNull(); // an unsure doubt doesn't count
    expect(t.next(turn(5, 0.71, { doubting: true, guess: 'up' }))).toBe('It expects a lie. Go LEFT again.');
    expect(done).toBe(1);
  });

  it('Level 3 names the pin, then stops the clock on the first fake', () => {
    let done = 0;
    const t = createTutorial(level3, { onDone: () => done++ });
    expect(t.next(turn(1, 0.25))).toBe('Teach it a habit, like before.');
    expect(t.next(turn(2, 0.625))).toBe("It's sure. Go another way.");
    expect(t.next(turn(3, 0.446, { pin: 0.625 }))).toBe('See the pin? It knows when you run.');
    expect(t.next(turn(4, 0.59, { pin: 0.625 }))).toBeNull(); // quiet
    expect(t.next(turn(5, 0.67, { pin: 0.625, watch: true }))).toBeNull(); // a real claw: no giveaway
    expect(t.holding).toBe(false);
    expect(t.owed).toBe(true);
    expect(t.next(turn(6, 0.72, { pin: 0.625, watch: true, fake: true }))).toBe('Its eyes are on you. Go LEFT!');
    expect(t.holding).toBe(true);
    expect(t.owed).toBe(false);
    expect(done).toBe(1);
    expect(t.next(turn(7, 0.7, { fake: true }))).toBeNull();
    expect(t.holding).toBe(false);
  });

  it("Level 3's first fake is explained even if you ignored the hints before it", () => {
    const t = createTutorial(level3);
    t.next(turn(1, 0.25));
    for (let n = 2; n <= 12; n++) t.next(turn(n, 0.4)); // never sure: the hints go quiet
    expect(t.next(turn(13, 0.4))).toBeNull();
    expect(t.owed).toBe(true);
    expect(t.next(turn(20, 0.8, { pin: 0.8, watch: true, fake: true }))).toBe('Its eyes are on you. Go LEFT!');
  });

  it('Level 4 stops the clock on the first eye, then names a way out for your new habit', () => {
    let done = 0;
    const t = createTutorial(level4, { onDone: () => done++ });
    expect(t.next(turn(1, 0.25, { seen: [] }))).toBe('Teach it a habit, like before.');
    expect(t.next(turn(2, 0.625, { seen: [] }))).toBe("It's sure. Go another way.");
    expect(t.next(turn(3, 0.5, { seen: ['up'] }))).toBeNull(); // not sure: no eye on the floor yet
    expect(t.owed).toBe(true);
    expect(t.next(turn(4, 0.63, { seen: ['up'] }))).toBe('See the eye? That lie is used up.');
    expect(t.holding).toBe(true);
    expect(t.owed).toBe(false);
    expect(t.next(turn(5, 0.7, { seen: ['up'] }))).toBeNull();
    expect(t.holding).toBe(false);
    expect(t.next(turn(6, 0.6, { seen: ['up', 'right'] }))).toBe('Now make DOWN your new habit.');
    expect(done).toBe(1);
  });

  it('Level 4 never names a way out when there is none', () => {
    const t = createTutorial(level4);
    t.next(turn(1, 0.25));
    t.next(turn(2, 0.625));
    t.next(turn(3, 0.63, { seen: ['up'] }));
    expect(t.next(turn(4, 0.63, { seen: ['up', 'right', 'down'] }))).toBeNull();
  });

  it('Level 5 stops the clock the first time the meter reaches the pin, even on a fake', () => {
    for (const fake of [false, true]) {
      let done = 0;
      const t = createTutorial(level5, { onDone: () => done++ });
      expect(t.next(turn(1, 0.25))).toBe('Teach it a habit, like before.');
      expect(t.next(turn(2, 0.625))).toBe("It's sure. Go another way.");
      expect(t.next(turn(3, 0.5, { pin: 0.625 }))).toBeNull();
      expect(t.owed).toBe(true);
      expect(t.next(turn(4, 0.63, { pin: 0.625, watch: true, fake }))).toBe('Red nails hit harder. Watch its eyes.'); // the same words either way
      expect(t.holding).toBe(true);
      expect(t.owed).toBe(false);
      expect(done).toBe(1);
    }
  });

  it('Level 6 leads you through the song, then through two lies, on a real fight', () => {
    const songs = ['left', 'right', 'up'];
    for (let seed = 1; seed <= 20; seed++) {
      let done = 0;
      const t = createTutorial(level6, { onDone: () => done++ });
      const fight = createFight(level6, { seed });
      const step = (move) => {
        const hint = t.next(fight.startTurn());
        const held = t.holding;
        return [hint, held, fight.resolve(move).outcome];
      };
      expect(step('left').slice(0, 2)).toEqual(['Make a song. Start with LEFT.', false]);
      expect(step('right').slice(0, 2)).toEqual(['Your last spot is closed. Go RIGHT.', true]);
      expect(step('up')[0]).toBe('Now go UP.');
      for (const note of [...songs, 'left']) expect(step(note)[0]).toBe(`Same song again: ${note.toUpperCase()}.`);
      expect(step('up')).toEqual(['It expects RIGHT next. Go UP!', true, 'betrayal']);
      expect(step('right')).toEqual(['It still knows your song. Go RIGHT!', false, 'betrayal']);
      expect(done).toBe(1);
    }
  });

  it('Level 6 never sends you to the closed spot or into the claw, whatever you do', () => {
    const all = ['left', 'right', 'up', 'down'];
    for (let seed = 1; seed <= 200; seed++) {
      const t = createTutorial(level6);
      const fight = createFight(level6, { seed });
      let k = seed;
      while (!fight.state.over) {
        const turn = fight.startTurn();
        const told = t.next(turn)?.match(/Go (LEFT|RIGHT|UP|DOWN)|again: (LEFT|RIGHT|UP|DOWN)/i);
        const dir = (told?.[1] ?? told?.[2])?.toLowerCase();
        if (dir) expect(dir).not.toBe(turn.closed);
        if (dir && told.input.endsWith('!')) expect(dir).not.toBe(turn.guess);
        k = (k * 7 + 3) % 101;
        fight.resolve(all.filter((d) => d !== turn.closed)[k % 3]);
      }
    }
  });

  it('Level 7 teaches a lie about the place, then one about the time, on a real fight', () => {
    for (let seed = 1; seed <= 20; seed++) {
      let done = 0;
      const t = createTutorial(level7, { onDone: () => done++ });
      const fight = createFight(level7, { seed });
      const step = (move, at) => {
        const hint = t.next(fight.startTurn());
        return [hint, t.holding, t.waiting, fight.resolve(move, at).outcome];
      };
      expect(step('left', 'early')[0]).toBe('Go LEFT, straight away.');
      expect(step('left', 'early').slice(0, 3)).toEqual(['Again: LEFT, EARLY.', false, null]);
      expect(step('up', 'early')).toEqual(["It's sure. Go another way!", true, null, 'betrayal']);
      for (let i = 0; i < 2; i++) expect(step('left', 'early').slice(0, 3)).toEqual(['Win it back: LEFT, EARLY.', false, null]);
      expect(t.owed).toBe(true);
      // the clock runs to the tick, then stops until you move
      expect(step('left', 'late')).toEqual(['It expects EARLY. Wait for the tick.', false, 'Now go LEFT!', 'betrayal']);
      expect(t.owed).toBe(false);
      expect(step('left', 'early')).toEqual(['Take turns: place, then time.', false, null, expect.anything()]);
      expect(done).toBe(1);
    }
  });

  it('Level 7 also works for someone who always waits: the clock stops in the right half', () => {
    const t = createTutorial(level7);
    const fight = createFight(level7, { seed: 3 });
    const step = (move, at) => {
      const hint = t.next(fight.startTurn());
      return [hint, t.holding, t.waiting, fight.resolve(move, at).outcome];
    };
    step('down', 'late');
    expect(step('down', 'late')[0]).toBe('Again: DOWN, LATE.');
    expect(step('up', 'late')).toEqual(["It's sure. Wait for the tick.", false, "It's sure. Go another way!", 'betrayal']);
    step('down', 'late');
    step('down', 'late');
    expect(step('down', 'early')).toEqual(['It expects LATE. Go DOWN now!', true, null, 'betrayal']);
  });

  it('Level 8 teaches hold, split, crash on a real fight, and never points at a claw', () => {
    for (let seed = 1; seed <= 20; seed++) {
      let done = 0;
      const t = createTutorial(level8, { onDone: () => done++ });
      const fight = createFight(level8, { seed });
      const step = (move) => {
        const hint = t.next(fight.startTurn());
        return [hint, t.holding, fight.resolve(move).outcome];
      };
      expect(step('left')[0]).toBe('Go LEFT, again and again.');
      for (let i = 0; i < 4; i++) expect(step('left')).toEqual(['Again: LEFT.', false, 'read']);
      expect(step('up')).toEqual(['Both are sure. Step away!', true, 'split']);
      expect(step('right')).toEqual(['They disagree. Go RIGHT!', true, 'betrayal']); // free of LEFT and UP
      expect(step('left').slice(0, 2)).toEqual(['Again: hold 5 times, split, crash!', false]);
      expect(done).toBe(1);
      expect(step('left')[0]).toBeNull(); // from here the meter's own words take over
    }
  });

  it('Level 9 teaches: a lie makes a mask fall, the new one has its own rule, and the Critic saw it all', () => {
    let critics = 0;
    for (let seed = 1; seed <= 30; seed++) {
      let done = 0;
      const t = createTutorial(level9, { onDone: () => done++ });
      const fight = createFight(level9, { seed });
      const step = (move) => {
        const turn = fight.startTurn();
        const hint = t.next(turn);
        return [hint, t.holding, fight.resolve(move, 'early').outcome];
      };
      expect(step('left')[0]).toBe('Repeat one way. Go LEFT.');
      expect(step('up')).toEqual(["It's sure. Lie, and the mask falls!", true, 'betrayal']);
      const bot = bots.plansAhead.make();
      const rng = createRng(seed);
      let first = true;
      while (!fight.state.over) {
        const turn = fight.startTurn();
        const hint = t.next(turn);
        if (first) expect([hint, t.holding]).toEqual([`New rule: ${level9.masks[turn.part].remind}`, true]);
        else if (hint) {
          critics += 1;
          expect(turn.part).toBe('critic');
          const [, way] = hint.match(/^It saw your old lies\. Go (\w+)!$/);
          expect([...turn.seen, turn.guess]).not.toContain(way.toLowerCase());
          expect(done).toBe(1);
        }
        first = false;
        fight.resolve(...bot({ ...turn, rng }));
      }
      expect(t.owed).toBe(done === 0); // it lost before the Critic came on: the hints come back next time
    }
    expect(critics).toBeGreaterThan(20);
  });

  it('is off when that level was already played', () => {
    expect(createTutorial(level2, { on: false }).next(turn(1, 0.25))).toBeNull();
  });
});

describe('meter words (never colour alone)', () => {
  it('says what it is thinking', () => {
    expect(meterWords({ shown: 0.4, threshold: 0.55 })).toBe('UNSURE');
    expect(meterWords({ shown: 0.7, threshold: 0.55 })).toBe('SURE');
    expect(meterWords({ shown: 0.8, threshold: 0.55, ready: 0.8 })).toBe('READY TO BETRAY');
    expect(meterWords({ shown: 0.9, threshold: 0.55, ready: 0.8, doubting: true })).toBe("EXPECTS A LIE · DON'T LIE");
    expect(meterWords({ shown: 0.71, threshold: 0.55, doubting: true })).toBe("EXPECTS A LIE · DON'T LIE");
    expect(meterWords({ shown: 0.47, threshold: 0.55, doubting: true })).toBe('EXPECTS A LIE');
  });

  it('Act VI is READY as soon as it is sure (waiting loses there)', () => {
    expect(meterWords({ shown: 0.54, threshold: 0.55, ready: level6.readyLine })).toBe('UNSURE');
    expect(meterWords({ shown: 0.57, threshold: 0.55, ready: level6.readyLine })).toBe('READY TO BETRAY');
  });

  it('Act VII is READY as soon as it is sure too', () => {
    expect(meterWords({ shown: 0.57, threshold: 0.55, ready: level7.readyLine })).toBe('READY TO BETRAY');
  });

  it('Act IX is READY at 74%, and as soon as it is sure on the masks that never get there', () => {
    const say = (part, shown) => meterWords({ shown, threshold: 0.55, ready: level9.masks[part].readyLine ?? level9.readyLine });
    expect(say('counter', 0.73)).toBe('SURE');
    expect(say('counter', 0.78)).toBe('READY TO BETRAY');
    for (const part of ['prompter', 'conductor']) expect(say(part, 0.57)).toBe('READY TO BETRAY');
  });

  it('Act VIII says when to hold, when to split them, and when they can crash', () => {
    const say = (shown, twins) => meterWords({ shown, threshold: 0.55, ready: level8.readyLine, twins });
    expect(say(0.72, 'agree')).toBe('THEY AGREE · HOLD');
    expect(say(0.78, 'agree')).toBe('STEP AWAY · SPLIT THEM');
    expect(say(0.64, 'apart')).toBe('READY TO BETRAY');
    expect(say(0.5, 'apart')).toBe('UNSURE · GO BACK');
  });

  it('never says READY when it has seen every way out', () => {
    expect(meterWords({ shown: 0.82, threshold: 0.55, spent: true })).toBe('SEEN THEM ALL · NEW HABIT');
    expect(meterWords({ shown: 0.6, threshold: 0.55, spent: true })).toBe('SEEN THEM ALL · NEW HABIT');
    expect(meterWords({ shown: 0.5, threshold: 0.55, spent: true })).toBe('UNSURE');
  });

  it('with no way out left past the pin, it still says to watch its eyes (it may be a fake)', () => {
    expect(meterWords({ shown: 0.82, threshold: 0.55, spent: true, watch: true })).toBe('ALL SEEN · WATCH ITS EYES');
    expect(meterWords({ shown: 0.82, threshold: 0.55, spent: true, watch: true, fake: true })).toBe('ALL SEEN · WATCH ITS EYES');
  });

  it('from the pin on it says to watch its eyes, and never says which claw is fake', () => {
    expect(meterWords({ shown: 0.7, threshold: 0.55, watch: true })).toBe('SURE? WATCH ITS EYES');
    expect(meterWords({ shown: 0.82, threshold: 0.55, watch: true })).toBe('READY? WATCH ITS EYES');
    expect(meterWords({ shown: 0.82, threshold: 0.55, watch: true, fake: true })).toBe('READY? WATCH ITS EYES');
  });
});
