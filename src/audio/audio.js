// All sounds are made live with Web Audio: no files.
//   const audio = createAudio({ muted, volume });
//   audio.unlock()            // call from a key press or tap (browsers require a gesture)
//   audio.play('betrayal', { k: 0.6 })
//   audio.music(tune.beat({ ... }))   // the notes of one beat (music.js)
//   audio.duck()                      // the music makes room for a hit, and the tense sound stops: you have acted
//                                     // duck({ to: 0 }): silence, until the next beat. duck({ to: 1 }): only the tense sound stops
//
// Sound names: windup, dash, hit (READ), swat (NOT FOOLED), betrayal, timeout,
//              heartbeat, scratch, win, lose, click, knock (a closed spot, Act VI),
//              shed, clack (Act IX: a mask falls, the next one is on)
// The three acts (src/show): beat (the drum), close (you got away),
//              smash, angry, leapt, glass, crackle, grow, whoosh, step

// How each layer of the music sounds. cut: everything brighter than this is taken away (one filter for the whole layer).
const LAYERS = {
  bass: { type: 'triangle', attack: 0.012, cut: 1000 }, // (not darker: a phone can't play the low part)
  box: { type: 'triangle', attack: 0.003 },
  run: { type: 'sawtooth', attack: 0.006, cut: 750 }, // the Chase
  strings: { type: 'sawtooth', attack: 0.008, cut: 2400 },
  hum: { type: 'triangle', attack: 0.15, cut: 900 }, // the Mirror
  bells: { type: 'sine', attack: 0.002 },
  dread: { type: 'sawtooth', attack: 0.1, cut: 2200 },
};

export function createAudio({ muted = false, volume = 0.8, music = true } = {}) {
  let ctx = null;
  let master = null;
  let noiseBuffer = null;
  let isMuted = muted;
  let vol = volume;
  let withMusic = music;
  let band = null; // { out, gate, ...LAYERS }: where the music's notes go. gate: only for the dread
  let hushed = false;

  function unlock() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 12;
      comp.ratio.value = 4;
      comp.attack.value = 0.003;
      comp.release.value = 0.25;
      master = ctx.createGain();
      master.gain.value = isMuted ? 0 : vol;
      master.connect(comp);
      comp.connect(ctx.destination);
      noiseBuffer = makeNoise(ctx);
      band = makeBand();
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

  const ready = () => ctx && ctx.state === 'running' && !isMuted && vol > 0;

  function applyGain() {
    if (master) master.gain.setTargetAtTime(isMuted ? 0 : vol, ctx.currentTime, 0.02);
  }

  function makeBand() {
    const out = ctx.createGain();
    out.connect(master);
    const gate = ctx.createGain();
    gate.connect(out);
    const layers = Object.entries(LAYERS).map(([name, { cut }]) => {
      const to = name === 'dread' ? gate : out;
      if (!cut) return [name, to];
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = cut;
      f.connect(to);
      return [name, f];
    });
    return { out, gate, ...Object.fromEntries(layers) };
  }
  // Goes to `to` now, whatever was planned before. back: seconds until it comes up again.
  function fade({ gain }, to, speed, back = null) {
    const now = ctx.currentTime;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(to, now, speed);
    if (back !== null) gain.setTargetAtTime(1, now + back, 0.1);
  }

  // --- building blocks -------------------------------------------------------

  function env(gainNode, t0, peak, attack, dur) {
    const g = gainNode.gain;
    g.setValueAtTime(0.0001, t0);
    g.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + attack);
    g.exponentialRampToValueAtTime(0.0001, t0 + dur);
  }

  function tone(type, f0, f1, dur, peak, { when = 0, attack = 0.005, filter, out = master } = {}) {
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t0);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
    const g = ctx.createGain();
    env(g, t0, peak, attack, dur);
    let node = osc;
    if (filter) {
      const f = ctx.createBiquadFilter();
      f.type = filter.type;
      f.frequency.value = filter.freq;
      f.Q.value = filter.Q ?? 0.7;
      node.connect(f);
      node = f;
    }
    node.connect(g);
    g.connect(out);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, peak, { when = 0, attack = 0.003, type = 'bandpass', freq = 1000, freqEnd, Q = 0.8 } = {}) {
    const t0 = ctx.currentTime + when;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t0);
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t0 + dur);
    f.Q.value = Q;
    const g = ctx.createGain();
    env(g, t0, peak, attack, dur);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t0, Math.random() * 1.5);
    src.stop(t0 + dur + 0.05);
  }

  // --- the sounds ------------------------------------------------------------

  const sounds = {
    // a porcelain clink that rises with confidence
    windup({ confidence = 0.25, doubting = false }) {
      const c = confidence;
      tone('sine', 1500 + 900 * c, 1500 + 900 * c, 0.14, 0.05);
      tone('sine', 2300 + 1300 * c, 2300 + 1300 * c, 0.09, 0.025, { when: 0.01 });
      noise(0.12, 0.025, { type: 'bandpass', freq: 2600, Q: 2 });
      // it expects a lie: a low, rising "hm?" so you can hear it too
      if (doubting) tone('triangle', 260, 400, 0.24, 0.09, { when: 0.06, filter: { type: 'lowpass', freq: 900 } });
    },
    // note: the spot's own note, in Hz (Act VI only): a soft pluck, so you hear your song
    // its: your reflection runs (Act X): lower, so you hear whose steps they are
    dash({ note, its = false } = {}) {
      if (its) {
        noise(0.1, 0.13, { type: 'bandpass', freq: 1500, freqEnd: 420, Q: 0.9 });
        return;
      }
      noise(0.09, note ? 0.07 : 0.12, { type: 'bandpass', freq: 700, freqEnd: 2600, Q: 0.9 });
      if (!note) return;
      tone('triangle', note, note, 0.5, 0.2, { attack: 0.004, filter: { type: 'lowpass', freq: 2200 } });
      tone('sine', note * 2, note * 2, 0.22, 0.05, { attack: 0.003 });
    },
    // that spot is closed: a dull double knock on wood
    knock() {
      tone('triangle', 170, 120, 0.07, 0.24, { filter: { type: 'lowpass', freq: 700 } });
      tone('triangle', 150, 105, 0.08, 0.2, { when: 0.09, filter: { type: 'lowpass', freq: 700 } });
    },
    // Act VII, the middle of the clock: a soft wooden tick. missed: its claw drops on an empty spot.
    tick({ missed = false } = {}) {
      tone('triangle', 1250, 880, 0.05, 0.2, { attack: 0.002, filter: { type: 'lowpass', freq: 2600 } });
      tone('triangle', 420, 330, 0.06, 0.12, { attack: 0.002 });
      if (missed) tone('sine', 130, 60, 0.12, 0.16, { when: 0.06 });
    },
    // READ: small and dull
    hit() {
      tone('sine', 150, 55, 0.16, 0.38);
      noise(0.07, 0.16, { type: 'lowpass', freq: 420 });
    },
    // NOT FOOLED: a swish, a slap and a low "hm-hm"
    swat() {
      noise(0.13, 0.15, { type: 'bandpass', freq: 3200, freqEnd: 700, Q: 1.2 });
      noise(0.035, 0.28, { when: 0.07, type: 'highpass', freq: 1400 });
      tone('sawtooth', 125, 108, 0.08, 0.07, { when: 0.17, filter: { type: 'lowpass', freq: 600 } });
      tone('sawtooth', 118, 100, 0.1, 0.06, { when: 0.29, filter: { type: 'lowpass', freq: 560 } });
    },
    // BETRAYAL: a deep boom, a crack and falling porcelain. k = size of the lie (0..1).
    // crash: two claws hit each other first, a hard clack (Act VIII)
    betrayal({ k = 0.5, crash = false }) {
      if (crash) {
        noise(0.03, 0.55, { type: 'bandpass', freq: 1900, Q: 1.4 });
        tone('triangle', 980, 620, 0.06, 0.3, { attack: 0.002 });
        tone('triangle', 740, 500, 0.07, 0.26, { attack: 0.002, when: 0.025 });
      }
      tone('sine', 78 - 18 * k, 26, 0.75 + 0.7 * k, 0.65 + 0.3 * k, { attack: 0.004 });
      tone('triangle', 46, 22, 0.9 + 0.6 * k, 0.28 + 0.15 * k, { attack: 0.01 });
      noise(0.14 + 0.12 * k, 0.5, { type: 'highpass', freq: 1100 });
      const ticks = 4 + Math.round(9 * k);
      for (let i = 0; i < ticks; i++) {
        noise(0.012, 0.14, { when: 0.02 + Math.random() * (0.18 + 0.2 * k), type: 'highpass', freq: 3200 });
      }
      const tings = 3 + Math.round(5 * k);
      for (let i = 0; i < tings; i++) {
        const f = 2200 + Math.random() * 3200;
        tone('sine', f, f * 0.98, 0.15 + Math.random() * 0.35, 0.045, { when: 0.08 + Math.random() * (0.3 + 0.3 * k) });
      }
    },
    // Act VIII, SPLIT!: both claws tap an empty spot, then a rising "huh?"
    split() {
      noise(0.03, 0.2, { type: 'bandpass', freq: 1500, Q: 1.2 });
      noise(0.03, 0.16, { type: 'bandpass', freq: 1150, Q: 1.2, when: 0.05 });
      tone('triangle', 392, 392, 0.12, 0.13, { when: 0.06, attack: 0.004 });
      tone('triangle', 587, 587, 0.2, 0.13, { when: 0.14, attack: 0.004 });
    },
    // Act IX: the old mask slides off and its pieces drop
    shed() {
      noise(0.28, 0.12, { type: 'bandpass', freq: 1800, freqEnd: 500, Q: 0.8 });
      [0.16, 0.23, 0.33].forEach((when, i) => tone('triangle', 620 - 90 * i, 420 - 60 * i, 0.06, 0.12, { when, attack: 0.002 }));
    },
    // ... and the next one is on: a wooden clack
    clack() {
      noise(0.025, 0.36, { type: 'bandpass', freq: 1500, Q: 1.3 });
      tone('triangle', 760, 520, 0.07, 0.3, { attack: 0.002 });
      tone('sine', 190, 120, 0.1, 0.2, { attack: 0.002 });
    },
    // Act X, your claw: a small sharp hit
    stab() {
      noise(0.03, 0.3, { type: 'bandpass', freq: 2300, Q: 1.2 });
      tone('triangle', 520, 240, 0.09, 0.24, { attack: 0.002 });
      tone('sine', 170, 70, 0.12, 0.26);
    },
    // ... it told your lie and you missed it: a thud, and a low laugh going down. k = size of the lie
    fooled({ k = 0.5 } = {}) {
      tone('sine', 120, 40, 0.3 + 0.2 * k, 0.42 + 0.2 * k);
      [0.05, 0.16, 0.28].forEach((when, i) => tone('sawtooth', 190 - 26 * i, 160 - 26 * i, 0.09, 0.09, { when, filter: { type: 'lowpass', freq: 700 } }));
    },
    // ... the claw changes hands: a slow swish from one side to the other
    pass() {
      noise(0.45, 0.13, { type: 'bandpass', freq: 500, freqEnd: 2400, Q: 1.1 });
      tone('sine', 98, 147, 0.5, 0.14, { attack: 0.05 });
    },
    // ... the stage turns over: glass, first up and then down
    flip() {
      [1320, 1760, 2350, 1760, 1320].forEach((f, i) => tone('sine', f, f, 0.4, 0.05, { when: i * 0.1, attack: 0.006 }));
      noise(0.6, 0.07, { type: 'bandpass', freq: 3200, freqEnd: 900, Q: 1.4 });
    },
    // the ending: a big switch, the stage light goes out or comes on
    light({ on = false } = {}) {
      noise(0.04, 0.4, { type: 'bandpass', freq: on ? 1100 : 700, Q: 1.2 });
      tone('sine', on ? 110 : 82, on ? 62 : 38, 0.35, 0.4);
      if (on) tone('sawtooth', 100, 100, 0.9, 0.018, { attack: 0.1, filter: { type: 'lowpass', freq: 500 } });
    },
    timeout() {
      tone('square', 92, 70, 0.28, 0.11, { filter: { type: 'lowpass', freq: 900 } });
      tone('sine', 120, 48, 0.2, 0.36);
    },
    heartbeat() {
      tone('sine', 64, 40, 0.12, 0.5, { attack: 0.008 });
      tone('sine', 58, 38, 0.12, 0.36, { when: 0.2, attack: 0.008 });
    },
    // the boss scratches a new tally mark
    scratch() {
      noise(0.07, 0.045, { type: 'bandpass', freq: 4200, freqEnd: 3000, Q: 3 });
    },
    win() {
      [196, 247, 294, 392].forEach((f, i) =>
        tone('sawtooth', f, f, 1.1 - i * 0.12, 0.07, { when: i * 0.09, attack: 0.02, filter: { type: 'lowpass', freq: 1800 } }),
      );
    },
    lose() {
      [220, 185, 147].forEach((f, i) =>
        tone('sawtooth', f, f * 0.97, 0.55, 0.07, { when: i * 0.22, attack: 0.02, filter: { type: 'lowpass', freq: 800 } }),
      );
    },
    click() {
      tone('triangle', 660, 640, 0.05, 0.06);
    },

    // --- the three acts ---
    // the drum under everything: it gets faster and fuller as the boss gets angry
    beat({ stage = 0, off = false } = {}) {
      tone('sine', off ? 92 : 74, off ? 58 : 42, 0.16, off ? 0.16 : 0.3, { attack: 0.004 });
      if (stage > 0) noise(0.03, off ? 0.07 : 0.03, { type: 'highpass', freq: 5200 });
      if (stage > 1 && !off) tone('sawtooth', 55, 52, 0.22, 0.05, { filter: { type: 'lowpass', freq: 340 } });
    },
    // a close call: a bright step, one note higher for every step of the pot
    close({ pot = 2 } = {}) {
      const f = 330 * 2 ** ([0, 0, 3, 7, 10, 12][Math.min(5, pot)] / 12);
      noise(0.12, 0.2, { type: 'bandpass', freq: 900, freqEnd: 4200, Q: 1 });
      tone('triangle', f, f, 0.34, 0.2, { attack: 0.003 });
      tone('sine', f * 2, f * 2, 0.26, 0.09, { when: 0.05, attack: 0.003 });
    },
    // it shuts on nothing
    smash({ k = 0.5 } = {}) {
      tone('sine', 110, 34, 0.3 + 0.2 * k, 0.4 + 0.25 * k, { attack: 0.003 });
      noise(0.1, 0.3, { type: 'lowpass', freq: 900 });
    },
    angry() {
      tone('sawtooth', 92, 46, 1, 0.16, { attack: 0.05, filter: { type: 'lowpass', freq: 620 } });
      tone('sawtooth', 97, 49, 1, 0.13, { attack: 0.05, filter: { type: 'lowpass', freq: 520 } });
      noise(0.8, 0.12, { attack: 0.1, type: 'bandpass', freq: 300, freqEnd: 1100, Q: 0.8 });
    },
    leapt() {
      noise(0.16, 0.1, { type: 'bandpass', freq: 1300, freqEnd: 3600, Q: 1.6 });
      tone('sine', 740, 1180, 0.13, 0.05);
    },
    glass({ k = 0.5 } = {}) {
      noise(0.09, 0.42, { type: 'highpass', freq: 2300 });
      for (let i = 0; i < 9 + 9 * k; i++) {
        const f = 2100 + Math.random() * 4200;
        tone('sine', f, f * 0.97, 0.12 + Math.random() * 0.4, 0.045, { when: Math.random() * 0.28 });
      }
      tone('sine', 120, 40, 0.3, 0.3);
    },
    crackle() {
      for (let i = 0; i < 6; i++) noise(0.012, 0.22, { when: i * 0.06 + Math.random() * 0.04, type: 'highpass', freq: 3000 });
    },
    grow({ pot = 2 } = {}) {
      const f = 98 * 2 ** (([0, 0, 3, 7, 10, 12][Math.min(5, pot)] ?? 12) / 12);
      tone('sawtooth', f, f, 0.24, 0.09, { attack: 0.01, filter: { type: 'lowpass', freq: 900 } });
    },
    whoosh() {
      noise(0.2, 0.13, { type: 'bandpass', freq: 500, freqEnd: 2300, Q: 0.9 });
    },
    step() {
      noise(0.03, 0.05, { type: 'lowpass', freq: 700 });
    },
  };

  return {
    unlock,
    play(name, opts = {}) {
      if (!ready()) return;
      try {
        sounds[name]?.(opts);
      } catch {
        /* never let a sound break the game */
      }
    },
    music(notes) {
      if (!withMusic || !notes?.length || !ready()) return;
      try {
        if (hushed) {
          hushed = false;
          fade(band.out, 1, 0.05);
        }
        if (notes.some((n) => n.layer === 'dread')) fade(band.gate, 1, 0.01);
        for (const { layer, f, when, dur, peak } of notes) tone(LAYERS[layer].type, f, f, dur, peak, { when, attack: LAYERS[layer].attack, out: band[layer] });
      } catch {
        /* never let a sound break the game */
      }
    },
    duck({ to = 0.3, hold = 0.22 } = {}) {
      if (!withMusic || !ready()) return;
      hushed = to === 0;
      fade(band.out, to, 0.012, hushed ? null : hold);
      fade(band.gate, 0, 0.02);
    },
    setMuted(m) {
      isMuted = m;
      applyGain();
    },
    setMusic(on) {
      if (withMusic && !on && band) {
        fade(band.out, 0, 0.02); // also the notes that are still to come in this beat
        hushed = true;
      }
      withMusic = on;
    },
    setVolume(v) {
      vol = Math.max(0, Math.min(1, v));
      applyGain();
    },
    get muted() {
      return isMuted;
    },
    get volume() {
      return vol;
    },
  };
}

function makeNoise(ctx) {
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}
