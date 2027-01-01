// The daily challenge on the roofs and in the mirrors (src/show/daily.js, actOfDay in acts.js), and the rules
// GLASS and THIRSTY there (strainOf in twists.js). Act I and the counting of days: replay.test.js.

import { describe, expect, it } from 'vitest';
import { actOfDay, foeOf, getAct, noteFor } from '../src/show/acts.js';
import { CHASE, createChase, WAYS } from '../src/show/chase.js';
import { challengeOf, DAILY_BOSSES, SINCE } from '../src/show/daily.js';
import { createMirror, MIRROR, MIRRORS } from '../src/show/mirror.js';
import { withPower } from '../src/show/powers.js';
import { FOES, HARDER } from '../src/show/run.js';
import { FITS, TWIST, TWISTS } from '../src/show/twists.js';
import { games, players } from '../dev/players.mjs';

const DT = 1 / 60;
const until = (g, test) => {
  const seen = [];
  for (let i = 0; i < 3000 && !g.state.over && !test(g.state); i++) {
    g.update(DT);
    seen.push(...g.events());
  }
  return seen;
};
const days = Array.from({ length: 120 }, (_, i) => challengeOf(SINCE + i));
const dayWith = (boss, twist) => days.find((c) => c.boss === boss && c.twists[0] === twist) ?? { ...days.find((c) => c.boss === boss), twists: [twist] };

// Plays by what can be seen, and writes down everything that happens.
function chaseLog(g) {
  const log = [];
  for (let i = 0; i < 4000 && !g.state.over; i++) {
    const s = g.state;
    if (s.phase === 'come' && !s.way && s.clock - s.t <= s.window * 0.5) g.press(WAYS.find((w) => !s.claws.includes(w) && w !== s.closed && s.pot >= 3) ?? s.guess);
    else if (s.phase === 'leap' && s.clock - s.t <= s.window * 0.5) g.press('up');
    g.update(DT);
    log.push(...g.events());
  }
  return log;
}
function mirrorLog(g) {
  const log = [];
  for (let i = 0; i < 4000 && !g.state.over && g.state.phase !== 'last'; i++) {
    const s = g.state;
    if (s.phase === 'wait' && s.leaping <= 0) g.hold(MIRRORS.find((m) => m !== s.at));
    else if (s.phase === 'hold' && s.pot >= 3 && s.leaping <= 0 && s.trading <= 0 && s.trades <= 0 && s.at !== s.aim) {
      g.hold(s.at);
      g.letGo();
    }
    g.update(DT);
    log.push(...g.events());
  }
  return log;
}

describe('which fight', () => {
  it('the days before it changed stay as they were', () => {
    const old = Array.from({ length: 6 }, (_, i) => challengeOf(20814 + i));
    expect(old.map((c) => c.boss)).toEqual(['twins', 'conductor', 'twins', 'conductor', 'counter', 'actor']);
    for (const c of old) expect(c.act).toBe(1);
    expect(challengeOf(20818)).toMatchObject({ boss: 'counter', twists: ['thirsty'], power: 'standin' });
    expect(challengeOf(20819)).toMatchObject({ boss: 'actor', twists: ['blind'], power: 'standin' });
    expect(challengeOf(SINCE - 1).boss).not.toBe(challengeOf(SINCE).boss);
  });

  it('from then on every fight of the three acts, once in six days', () => {
    expect([...DAILY_BOSSES].sort()).toEqual(['counter', ...FOES].sort());
    for (let i = 0; i < days.length; i += 6) expect(new Set(days.slice(i, i + 6).map((c) => c.boss)).size).toBe(6);
    for (const c of days) {
      expect(c.act).toBe(HARDER[c.boss] ?? 1);
      expect(actOfDay(c)).toMatchObject({ id: c.act, kicker: 'DAILY CHALLENGE', name: foeOf(c.boss)?.name ?? 'The Claw', twists: c.twists });
    }
  });

  it('the note has four lines, with the rule of the day first', () => {
    for (const boss of ['chase', 'mirror']) {
      for (const twist of FITS[boss]) {
        const act = actOfDay(dayWith(boss, twist));
        for (const touch of [true, false]) expect(noteFor(act, touch).join(' ')).not.toMatch(/undefined|[{}]/);
        expect(act.note).toEqual([TWISTS[twist].note(), ...getAct(act.id).note]);
        expect(act.note).toHaveLength(4);
      }
    }
  });
});

describe('the same for everyone', () => {
  const [me, you] = [{ left: 30, right: 2, up: 5, down: 1 }, { left: 0, right: 3, up: 40, down: 9 }];

  it('the Chase doesn’t know you yet, and gives no help', () => {
    for (const twist of FITS.chase) {
      const act = actOfDay(dayWith('chase', twist));
      const log = chaseLog(act.start({ slow: 1, harm: 1, habits: me }));
      expect(log.length).toBeGreaterThan(30);
      expect(chaseLog(act.start({ slow: 1, harm: 0.6, habits: you }))).toEqual(log);
    }
  });

  it('the Mirror leaps alike for everyone, and only its last question is about you', () => {
    for (const twist of FITS.mirror) {
      const act = actOfDay(dayWith('mirror', twist));
      const [a, b] = [act.start({ slow: 1, harm: 1, habits: me }), act.start({ slow: 1, harm: 0.6, habits: you })];
      const log = mirrorLog(a);
      expect(log.length).toBeGreaterThan(30);
      expect(mirrorLog(b)).toEqual(log);
      expect([a.state.favourite, b.state.favourite]).toEqual(['left', 'up']);
    }
  });

  it('in the story the Mirror still leaps the way you ran', () => {
    const logs = [me, you].map((habits) => mirrorLog(createMirror({ seed: 3, habits })));
    expect(logs[0]).not.toEqual(logs[1]);
  });

  it('a mistake costs everyone the same, also who gets help in the story', () => {
    for (const [boss, cost] of [['chase', CHASE.crash], ['mirror', MIRROR.waits]]) {
      const act = actOfDay(dayWith(boss, 'thirsty'));
      for (const harm of [0.5, 1, 1.2]) {
        const g = act.start({ slow: 1, harm, habits: me });
        expect(until(g, (s) => s.hits > 0).find((e) => e.type === 'hurt').amount).toBe(cost);
      }
    }
  });

  it('a slower timer still counts', () => {
    const start = (slow) => actOfDay(dayWith('chase', 'pair')).start({ slow });
    const clock = (g) => (until(g, (s) => s.phase === 'come'), g.state.clock);
    expect(clock(start(1.5))).toBeCloseTo(clock(start(1)) * 1.5);
  });
});

describe('GLASS and THIRSTY on the roofs and in the mirrors', () => {
  const crash = (g) => until(g, (s) => s.hits > 0).filter((e) => e.type === 'hurt' || e.type === 'heal');
  const wait = crash; // the Mirror comes for you when you wait

  it('without them nothing changes', () => {
    expect(chaseLog(createChase({ seed: 6, twists: [] }))).toEqual(chaseLog(createChase({ seed: 6 })));
    expect(mirrorLog(createMirror({ seed: 6, twists: [] }))).toEqual(mirrorLog(createMirror({ seed: 6 })));
  });

  it('GLASS: you and it, everything hurts half again as much', () => {
    expect(crash(createChase({ seed: 1, twists: ['glass'] }))[0].amount).toBe(Math.round(CHASE.crash * TWIST.glass));
    expect(wait(createMirror({ seed: 1, twists: ['glass'] }))[0].amount).toBe(Math.round(MIRROR.waits * TWIST.glass));
    for (const [make, log] of [[createChase, chaseLog], [createMirror, mirrorLog]]) {
      const first = (twists) => log(make({ seed: 6, twists })).find((e) => e.type === 'wound');
      const [plain, glass] = [first([]), first(['glass'])];
      expect(glass.pot).toBe(plain.pot);
      expect(Math.abs(glass.amount - plain.amount * TWIST.glass)).toBeLessThanOrEqual(1);
    }
  });

  it('THIRSTY: a mistake gives it health back, never more than it had', () => {
    for (const make of [createChase, createMirror]) {
      const g = make({ seed: 1, twists: ['thirsty'] });
      g.state.boss = 50;
      expect(crash(g).map((e) => e.type)).toEqual(['hurt', 'heal']);
      expect(g.state.boss).toBe(50 + TWIST.heal[1]);
      const full = make({ seed: 1, twists: ['thirsty'] });
      expect(crash(full).map((e) => e.type)).toEqual(['hurt']);
      expect(full.state.boss).toBe(100);
      const plain = make({ seed: 1 });
      plain.state.boss = 50;
      crash(plain);
      expect(plain.state.boss).toBe(50);
    }
  });

  it('THIRSTY: nothing when your STAND-IN took the hit, and nothing once you are beaten', () => {
    const g = withPower(createChase({ seed: 1, twists: ['thirsty'] }), 'standin', 1);
    g.state.boss = 50;
    g.power.use();
    expect(crash(g)).toMatchObject([{ type: 'hurt', amount: 0, spared: true }]);
    expect(g.state.boss).toBe(50);
    const last = createChase({ seed: 1, twists: ['thirsty'] });
    Object.assign(last.state, { boss: 50, you: 5 });
    expect(crash(last).map((e) => e.type)).toEqual(['hurt']);
    expect(last.state).toMatchObject({ over: true, won: false, boss: 50 });
  });
});

describe('help for who never saw the act', () => {
  it('the Chase: names the only free way, and never sends you into a claw or a closed way', () => {
    const chase = getAct(2);
    const base = { lies: 0, phase: 'come', way: null, guess: 'left', sure: 0.7, pot: 2, clock: 1, t: 0.7, window: 0.3, closed: null };
    expect(chase.teach({ ...base, claws: ['left'] }).text).toContain('Go another way!');
    expect(chase.teach({ ...base, claws: ['left', 'up'] })).toEqual({ text: 'It’s sure of LEFT. Only RIGHT is free!', hold: true });
    expect(chase.teach({ ...base, claws: ['left', 'up'], closed: 'right' }).text).toBe('It thinks LEFT. Wait…');
    expect(chase.teach({ ...base, claws: ['left', 'up'], closed: 'right', t: 0.9 })).toEqual({ text: 'NOW! LEFT!', hold: true });
  });

  it('the Mirror: waits until the mirrors stand still', () => {
    const mirror = getAct(3);
    const base = { lies: 0, phase: 'hold', aim: 'left', known: 'left', at: 'up', pot: 3, held: 1, leaping: 0, trading: 0, trades: 0 };
    expect(mirror.teach(base, true)).toEqual({ text: 'Slide to MIDDLE, where it hides!', hold: true });
    expect(mirror.teach({ ...base, trading: 0.2 }, true)).toMatchObject({ hold: false });
    expect(mirror.teach({ ...base, trades: 1 }, true)).toMatchObject({ hold: false });
  });
});

describe('fair', () => {
  // 120 fights each, as the daily plays them.
  it('a good player beats every one, a weaker one sometimes, and pressing anything never does', () => {
    const alike = { chase: { habits: {} }, mirror: { same: true } };
    for (const boss of ['chase', 'mirror']) {
      for (const twist of FITS[boss]) {
        const rate = (who) => {
          let n = 0;
          for (let seed = 1; seed <= 120; seed++) n += games[boss](players[who], seed, { twists: [twist], ...alike[boss] }).won ? 1 : 0;
          return n / 120;
        };
        expect(rate('good')).toBeGreaterThan(0.75);
        expect(rate('novice')).toBeGreaterThan(0.2);
        expect(rate('masher')).toBeLessThan(0.04);
      }
    }
  }, 30000);
});
