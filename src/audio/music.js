// THE MUSIC OF A FIGHT, written in code: no files. It has no clock of its own. The drum in showScreen.js asks for
// every beat, says what is happening, and gets the notes of that beat. So music and drum can never drift apart.
//
//   const tune = createTune(1);            // the act
//   tune.beat({ gap: 0.6, stage, pot, sure, soft })   // [{ layer, f, when, dur, peak }]: seconds, Hz
//   tune.dread(0.4)                        // only the tense sound, for when it starts between two beats
//
// Every act has its own tune, but all three tell you the same things:
//   low     always there. More notes when the boss gets furious
//   high    one more note in every beat for every step your lie gets stronger
//   dread   high and tight, two notes that don't fit together: NOW. It sounds the same in every act, so you know it
//
// The layers (bass, box, run, strings, hum, bells, dread) are in audio.js: how each of them sounds.

const BEATS = 4; // beats per chord
const QUARTERS = [[], [0], [0, 2], [0, 2, 3], [0, 1, 2, 3]]; // when the high notes come, per step of the pot

// How loud. (A hit is 0.4 to 0.6.)
export const MIX = { bass: 0.17, second: 0.08, box: 0.07, run: 0.17, strings: 0.11, hum: 0.11, fifth: 0.07, bells: 0.05, dread: 0.06 };

// Chords in half tones from the root. Every tune ends on the one that wants to go back to the first.
// low(at, stage)   the low notes of beat `at` of the chord: [when, step of the chord, how long, how loud], in beats
// high.notes(at)   which steps of the chord, in the order they are added
// high.mirrored    this beat is played backwards
const WALK = [0, 2, 3, 2];
const BOX = [[1, 3, 2, 4], [3, 2, 4, 1], [2, 4, 3, 5], [4, 3, 2, 3]];
const CLIMB = [[0, 1, 2, 3], [1, 2, 3, 4], [2, 3, 4, 5], [5, 4, 3, 1]];
const GLASS = [[0, 2, 1, 3], [2, 4, 3, 5]];

const TUNES = {
  // Act I, the dark theatre. A slow walk and a music box: A minor, A minor, F, E
  1: {
    root: 110,
    chords: [[0, 3, 7], [0, 3, 7], [-4, 0, 3], [-5, -1, 2]],
    low: (at, stage) => [['bass', 0, WALK[at], 0.95, MIX.bass], ...(stage > 1 ? [['bass', 0.5, WALK[at] + 3, 0.45, MIX.second]] : [])],
    high: { layer: 'box', up: 24, ring: 0.4, loud: MIX.box, notes: (at) => BOX[at] },
  },
  // Act II, the roofs. It runs: low, high, low, high, and strings that climb. D minor, D minor, B flat, C
  2: {
    root: 146.83,
    chords: [[0, 3, 7], [0, 3, 7], [-4, 0, 3], [-2, 2, 5]],
    low: (at, stage) => [
      ['run', 0, 0, 0.6, MIX.run],
      ['run', 0.5, 3, 0.4, MIX.run * 0.7],
      ...(stage > 0 ? [['run', 0.75, 2, 0.22, MIX.run * 0.6]] : []),
      ...(stage > 1 ? [['run', 0.25, 0, 0.22, MIX.run * 0.6]] : []),
    ],
    high: { layer: 'strings', up: 12, ring: 0.24, loud: MIX.strings, notes: (at) => CLIMB[at] },
  },
  // Act III, the mirror. A long, hollow hum and glass bells: two beats forwards, then the same two backwards.
  // A minor again, where it began, but with a B flat that doesn't belong. Then E
  3: {
    root: 110,
    chords: [[0, 3, 7], [1, 5, 8], [0, 3, 7], [-5, -1, 2]],
    low: (at, stage) => [
      ...(at % 2 ? [] : [['hum', 0, 0, 1.95, MIX.hum], ['hum', 0, 5, 1.95, MIX.fifth]]), // (the high one is for phones: they can't play the low one)
      ...(stage > 1 && at % 2 ? [['hum', 0, 3, 0.9, MIX.fifth]] : []),
    ],
    high: { layer: 'bells', up: 36, ring: 0.8, loud: MIX.bells, notes: (at) => GLASS[at < 2 ? at : 3 - at], mirrored: (at) => at > 1 },
  },
};

const DREAD = [880 * 2 ** (-5 / 12), 880 * 2 ** (-4 / 12)]; // E and F

const hz = (root, half) => root * 2 ** (half / 12);
const step = (chord, n) => chord[n % 3] + 12 * Math.floor(n / 3); // 3: the first one again, an octave higher
const dread = (dur) => DREAD.map((f) => ({ layer: 'dread', f, when: 0, dur, peak: MIX.dread }));

export function createTune(act) {
  const tune = TUNES[act];
  if (!tune) return null;
  const { root, chords, low, high } = tune;
  let n = 0; // beats so far

  return {
    dread,
    // gap: seconds until the next beat. soft: only the low part, quietly (while you read HOW TO PLAY).
    beat({ gap, stage = 0, pot = 1, sure = false, soft = false }) {
      const chord = chords[Math.floor(n / BEATS) % chords.length];
      const at = n % BEATS;
      n += 1;
      const notes = low(at, soft ? 0 : stage).map(([layer, when, s, long, peak]) => ({ layer, f: hz(root, step(chord, s)), when: when * gap, dur: long * gap, peak: soft ? peak * 0.6 : peak }));
      if (soft) return notes;
      const steps = high.notes(at);
      const back = high.mirrored?.(at) ?? false;
      QUARTERS[Math.max(0, Math.min(QUARTERS.length - 1, pot - 1))].forEach((quarter, i) => {
        notes.push({ layer: high.layer, f: hz(root, high.up + step(chord, steps[i])), when: ((back ? 3 - quarter : quarter) * gap) / 4, dur: high.ring, peak: high.loud });
      });
      if (sure) notes.push(...dread(gap * 1.15)); // a little longer than the beat, so it doesn't stop between two
      return notes;
    },
  };
}
