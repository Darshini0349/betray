import { describe, expect, it } from 'vitest';
import { getLevel, levels, MAP_SLOTS } from '../src/levels/index.js';
import { createFight } from '../src/engine/fight.js';

describe('level list', () => {
  it('has 10 slots, and all ten acts are real', () => {
    expect(levels).toHaveLength(MAP_SLOTS);
    expect(levels.map((l) => l.name)).toEqual(['The Counter', 'The Doubter', 'The Actor', 'The Critic', 'The Director', 'The Conductor', 'The Prompter', 'The Twins', 'The Understudy', 'You']);
    for (const l of levels) expect(l.comingSoon).toBeFalsy();
    expect(getLevel(11)).toBeNull();
  });

  it('every real level has everything a fight needs', () => {
    for (const level of levels.filter((l) => !l.comingSoon)) {
      for (const key of ['id', 'name', 'brain', 'hp', 'rules', 'timing', 'theme', 'intro', 'note', 'tutorial', 'look']) {
        expect(level, `level ${level.id} is missing ${key}`).toHaveProperty(key);
      }
      const brain = level.brain(level.brainParams, { pick: (l) => l[0] });
      for (const fn of ['predict', 'learn', 'reset', 'memory']) expect(typeof brain[fn]).toBe('function');
      const fight = createFight(level, { seed: 1 });
      expect(fight.startTurn().timeLimit).toBe(level.timing.start);
    }
  });
});
