// The music of a fight (src/audio/music.js) and the part of the sound engine that plays it (src/audio/audio.js).

import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAudio } from '../src/audio/audio.js';
import { createTune } from '../src/audio/music.js';
import { actAgain, actAgainst, actOfDay, getAct } from '../src/show/acts.js';
import { LINE, showsSure } from '../src/show/shared.js';

const GAP = 0.6;
const ACTS = [1, 2, 3];
const LOW = { 1: 'bass', 2: 'run', 3: 'hum' };
const HIGH = { 1: 'box', 2: 'strings', 3: 'bells' };
const count = (notes, layer) => notes.filter((n) => n.layer === layer).length;
const bars = (n, opts = {}, act = 1) => {
  const tune = createTune(act);
  return Array.from({ length: n }, () => tune.beat({ gap: GAP, ...opts }));
};

describe.each(ACTS)('the tune of act %i', (act) => {
  it('adds one high note for every step of your lie', () => {
    for (let pot = 1; pot <= 5; pot++) for (const notes of bars(16, { pot }, act)) expect(count(notes, HIGH[act])).toBe(pot - 1);
    expect(count(bars(1, { pot: 9 }, act)[0], HIGH[act])).toBe(4); // never more than it knows
    expect(count(bars(1, { pot: 0 }, act)[0], HIGH[act])).toBe(0);
  });

  it('plays the tense sound only when it is the moment', () => {
    for (const notes of bars(16, { pot: 5, stage: 2 }, act)) expect(count(notes, 'dread')).toBe(0);
    for (const notes of bars(16, { sure: true }, act)) expect(count(notes, 'dread')).toBe(2);
    expect(createTune(act).dread(0.3).every((n) => n.layer === 'dread' && n.dur === 0.3 && n.when === 0)).toBe(true);
  });

  it('has more low notes when the boss is furious', () => {
    const low = [0, 2].map((stage) => bars(16, { stage }, act).reduce((n, b) => n + count(b, LOW[act]), 0));
    expect(low[1]).toBeGreaterThan(low[0]);
  });

  it('is only the low part, quietly, while you read', () => {
    const quiet = bars(16, { soft: true, pot: 5, stage: 2, sure: true }, act);
    const calm = bars(16, {}, act);
    quiet.forEach((notes, i) => {
      expect(notes.map((n) => n.f)).toEqual(calm[i].map((n) => n.f));
      notes.forEach((n, k) => expect(n.peak).toBeLessThan(calm[i][k].peak));
    });
    expect(quiet.flat().every((n) => n.layer === LOW[act])).toBe(true);
  });

  it('every note starts inside its own beat, can be heard, and is quieter than a hit', () => {
    for (const gap of [0.6, 0.47, 0.37]) {
      for (const n of bars(64, { gap, pot: 5, stage: 2, sure: true }, act).flat()) {
        expect(n.when).toBeGreaterThanOrEqual(0);
        expect(n.when).toBeLessThan(gap);
        expect(n.dur).toBeGreaterThan(0.07);
        expect(n.f).toBeGreaterThan(60);
        expect(n.f).toBeLessThan(3000);
        expect(n.peak).toBeLessThan(0.2);
      }
    }
  });

  it('goes round: after four chords it starts again', () => {
    const f = bars(32, { pot: 5 }, act).map((b) => b.map((n) => n.f));
    expect(f.slice(0, 16)).toEqual(f.slice(16));
    expect(new Set([0, 4, 8, 12].map((i) => f[i][0])).size).toBe(3);
  });

  it('two fights never share their place in the tune', () => {
    const a = createTune(act);
    const b = createTune(act);
    for (let i = 0; i < 9; i++) a.beat({ gap: GAP });
    expect(b.beat({ gap: GAP })).toEqual(createTune(act).beat({ gap: GAP }));
  });
});

describe('three different tunes', () => {
  const shape = (act) => bars(16, { pot: 5 }, act).map((b) => b.map((n) => `${Math.round(n.f)}@${n.when.toFixed(2)}`).join(' '));

  it('no two acts share an instrument or a single beat', () => {
    const used = ACTS.map((act) => new Set(bars(16, { pot: 5, stage: 2 }, act).flat().map((n) => n.layer)));
    expect(new Set(used.flatMap((u) => [...u])).size).toBe(used.reduce((n, u) => n + u.size, 0));
    for (const [a, b] of [[1, 2], [1, 3], [2, 3]]) expect(shape(a).filter((x) => shape(b).includes(x))).toEqual([]);
  });

  it('but NOW sounds the same in all of them', () => {
    expect(createTune(2).dread(0.3)).toEqual(createTune(1).dread(0.3));
    expect(createTune(3).dread(0.3)).toEqual(createTune(1).dread(0.3));
  });

  it('the Chase runs: two low notes in every beat, then three, then four', () => {
    for (const stage of [0, 1, 2]) for (const b of bars(16, { stage }, 2)) expect(count(b, 'run')).toBe(2 + stage);
  });

  it('the Mirror plays two beats, and then the same two backwards', () => {
    for (let pot = 2; pot <= 5; pot++) {
      const all = bars(16, { gap: 1, pot }, 3).map((b) => b.filter((n) => n.layer === 'bells').map((n) => [n.when, Math.round(n.f)]));
      for (let bar = 0; bar < 4; bar++) {
        const at = all.slice(bar * 4, bar * 4 + 4);
        const forwards = at.slice(0, 2).flatMap((b, i) => b.map(([when, f]) => [i + when, f]));
        const backwards = at.slice(2).flatMap((b, i) => b.map(([when, f]) => [1.75 - i - when, f]));
        const sort = (list) => list.map(([t, f]) => `${t} ${f}`).sort();
        expect(sort(backwards)).toEqual(sort(forwards));
      }
    }
  });

  it('there is no fourth act', () => expect(createTune(4)).toBe(null));
});

describe('the tune of Act I, as it was liked', () => {
  it('walks like this', () => {
    expect(bars(16).map((b) => Math.round(b[0].f))).toEqual([110, 165, 220, 165, 110, 165, 220, 165, 87, 131, 175, 131, 82, 123, 165, 123]);
  });

  it('always has exactly one bass note on the beat', () => {
    for (const notes of bars(32)) expect(notes.filter((n) => n.layer === 'bass' && n.when === 0)).toHaveLength(1);
  });
});

describe('the music never says more than the screen', () => {
  it('sure means: the golden edges show too', () => {
    const act = getAct(1);
    expect(showsSure(act, { sure: LINE })).toBe(true);
    expect(showsSure(act, { sure: LINE - 0.01 })).toBe(false);
  });
  it('NO METER: never, its face has to tell you', () => {
    expect(showsSure({ ...getAct(1), twists: ['blind'] }, { sure: 1 })).toBe(false);
    expect(showsSure({ twists: ['blind'], gold: () => true }, { sure: 1 })).toBe(false);
  });
  it('a boss with its own rule keeps it: the Actor’s fake stays secret', () => {
    const actor = actAgainst('actor', 1);
    expect(showsSure(actor, { sure: 1, watch: false })).toBe(true);
    expect(showsSure(actor, { sure: 1, watch: true })).toBe(false);
  });

  const come = { phase: 'come', way: null, closed: null, sure: LINE };
  it('the Chase: while a lie works, until you choose, and never with a closed way', () => {
    const { tense } = getAct(2);
    expect(tense(come)).toBe(true);
    for (const no of [{ sure: LINE - 0.01 }, { way: 'left' }, { closed: 'up' }, { phase: 'run' }, { phase: 'leap' }]) expect(tense({ ...come, ...no })).toBe(false);
  });
  it('the Mirror: while the glass is breaking and you still hold', () => {
    const { tense } = getAct(3);
    expect(tense({ phase: 'hold', warned: true })).toBe(true);
    expect(tense({ phase: 'hold' })).toBe(false); // (at the start of a fight it isn't set yet)
    expect(tense({ phase: 'rest', warned: true })).toBe(false);
  });
  it('the harder fights and the daily keep the rule of their act; Act I asks for the golden edges', () => {
    for (const id of [2, 3]) {
      expect(actAgain(id, { rank: 2 }).tense).toBe(getAct(id).tense);
      expect(actOfDay({ act: id, twists: ['glass'], seed: 1 }).tense).toBe(getAct(id).tense);
    }
    expect([getAct(1).tense, actAgainst('twins').tense]).toEqual([undefined, undefined]);
  });
});

// A sound card that only writes down what it is told.
function fakeCard() {
  const made = { osc: 0, gains: [] };
  const param = () => ({ value: 1, calls: [], setValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() { this.calls.push(['cancel']); }, setTargetAtTime(to, at) { this.calls.push([to, at]); } });
  const node = (more = {}) => ({ connect() {}, ...more });
  class Card {
    state = 'running';
    currentTime = 10;
    sampleRate = 100;
    destination = node();
    createDynamicsCompressor = () => node({ threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() });
    createGain = () => {
      const g = node({ gain: param() });
      made.gains.push(g);
      return g;
    };
    createBiquadFilter = () => node({ frequency: param(), Q: param() });
    createBuffer = (_, n) => ({ getChannelData: () => new Float32Array(n) });
    createOscillator = () => {
      made.osc += 1;
      return node({ frequency: param(), start() {}, stop() {} });
    };
  }
  vi.stubGlobal('window', { AudioContext: Card });
  return made;
}
const START = 3; // gains made at the start: everything, the music, the tense sound
const notes = (opts) => createTune(1).beat({ gap: GAP, ...opts });

describe('playing it', () => {
  afterEach(() => vi.unstubAllGlobals());
  const ready = (opts) => {
    const made = fakeCard();
    const audio = createAudio(opts);
    audio.unlock();
    expect(made.gains).toHaveLength(START);
    const [, out, gate] = made.gains;
    return { audio, made, out: out.gain.calls, gate: gate.gain.calls };
  };

  it.each(ACTS)('knows every instrument of act %i, and plays every note once', (act) => {
    const { audio, made } = ready();
    const all = bars(4, { pot: 5, stage: 2, sure: true }, act);
    all.forEach((b) => audio.music(b));
    expect(made.osc).toBe(all.flat().length);
  });

  it('is silent when music is off, sound is off, or nothing was pressed yet', () => {
    const off = ready({ music: false });
    off.audio.music(notes());
    expect(off.made.osc).toBe(0);
    off.audio.play('click'); // the other sounds stay
    expect(off.made.osc).toBe(1);

    const muted = ready({ muted: true });
    muted.audio.music(notes());
    expect(muted.made.osc).toBe(0);

    const made = fakeCard();
    const early = createAudio();
    early.music(notes());
    early.duck();
    early.setMusic(false);
    early.setMusic(true);
    expect(made.osc).toBe(0);
  });

  it('no music for an act is fine', () => {
    const { audio, made } = ready();
    audio.music(null);
    audio.music([]);
    expect(made.osc).toBe(0);
  });

  it('makes room for a hit and comes back by itself; the tense sound stays away until the next one', () => {
    const { audio, out, gate } = ready();
    audio.duck({ to: 0.3, hold: 0.2 });
    expect(out).toEqual([['cancel'], [0.3, 10], [1, 10.2]]);
    expect(gate).toEqual([['cancel'], [0, 10]]);
    audio.music(notes());
    expect(gate).toHaveLength(2);
    audio.music(notes({ sure: true }));
    expect(gate.at(-1)).toEqual([1, 10]);
  });

  it('can stop only the tense sound: you chose your way', () => {
    const { audio, out, gate } = ready();
    audio.duck({ to: 1 });
    expect(out.filter(([to]) => to !== 'cancel').every(([to]) => to === 1)).toBe(true);
    expect(gate).toEqual([['cancel'], [0, 10]]);
  });

  it('silence lasts until the next beat, and only the first beat ends it', () => {
    const { audio, out } = ready();
    audio.duck({ to: 0 });
    expect(out).toEqual([['cancel'], [0, 10]]);
    audio.music(notes());
    expect(out.slice(2)).toEqual([['cancel'], [1, 10]]);
    audio.music(notes());
    expect(out).toHaveLength(4);
  });

  it('switching it off stops it at once, and on again brings it back', () => {
    const { audio, made, out } = ready();
    audio.setMusic(true); // every change of a setting calls this: nothing happens
    expect(out).toEqual([]);
    audio.setMusic(false);
    expect(out).toEqual([['cancel'], [0, 10]]);
    audio.setMusic(false);
    audio.duck();
    audio.music(notes());
    expect([out.length, made.osc]).toEqual([2, 0]);
    audio.setMusic(true);
    audio.music(notes());
    expect(out.at(-1)).toEqual([1, 10]);
    expect(made.osc).toBe(1);
  });
});
