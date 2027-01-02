// Progress saved in localStorage. If storage is blocked (private mode), it just isn't remembered.

import { lostInRow } from '../engine/help.js';

const KEY = 'betray.save.v1';

// Settings live here too, so they're remembered: volume 0..1, music, shake and buzz (vibration) on/off, slower timer, fair difficulty.
// tutorialDone is Level 1's hints (older saves have it); `tutorials` holds the other levels'.
const fresh = () => ({ tutorialDone: false, tutorials: {}, muted: false, volume: 0.8, music: true, shake: true, buzz: true, slowTimer: false, fair: true, levels: {} });

function safeStorage() {
  try {
    const s = window.localStorage;
    s.setItem('__betray_test', '1');
    s.removeItem('__betray_test');
    return s;
  } catch {
    return null;
  }
}

export function createSave(storage = typeof window === 'undefined' ? null : safeStorage(), key = KEY) {
  let data = fresh();
  const listeners = new Set();
  try {
    const raw = storage?.getItem(key);
    if (raw) data = { ...fresh(), ...JSON.parse(raw) };
  } catch {
    data = fresh();
  }

  function write() {
    try {
      storage?.setItem(key, JSON.stringify(data));
    } catch {
      /* storage full or blocked: keep playing */
    }
  }

  return {
    get data() {
      return data;
    },
    set(patch) {
      data = { ...data, ...patch };
      write();
      listeners.forEach((fn) => fn(patch));
    },
    // Told after every set(): the account sends new progress to the database (src/account).
    onSet(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    tutorialDone(id) {
      return id === 1 ? Boolean(data.tutorialDone) : Boolean(data.tutorials?.[id]);
    },
    markTutorialDone(id) {
      if (this.tutorialDone(id)) return;
      this.set(id === 1 ? { tutorialDone: true } : { tutorials: { ...data.tutorials, [id]: true } });
    },
    levelRecord(id) {
      return data.levels[id] ?? { plays: 0, wins: 0, bestLie: 0, mostBelieved: 0 };
    },
    isUnlocked(id) {
      return id === 1 || Boolean(data.levels[id - 1]?.wins);
    },
    // helped: it was the weaker boss (see engine/help.js). A win still opens the next act.
    recordFight(id, { won, stats, helped = false }) {
      const r = { ...this.levelRecord(id) };
      r.lostInRow = won ? 0 : lostInRow(r) + 1;
      if (won && helped) r.helpedWins = (r.helpedWins ?? 0) + 1;
      r.plays += 1;
      if (won) r.wins += 1;
      r.bestLie = Math.max(r.bestLie, stats.bestLie?.confidence ?? 0);
      r.mostBelieved = Math.max(r.mostBelieved, stats.believed);
      data = { ...data, levels: { ...data.levels, [id]: r } };
      write();
      return r;
    },
    reset() {
      data = fresh();
      write();
    },
  };
}
