import { describe, expect, it } from 'vitest';
import { createUpdater, isNewer } from '../src/ui/update.js';

const OLD = '2026-12-31T10:00:00.000Z';
const NEW = '2026-12-31T11:00:00.000Z';

function phone({ online = NEW, free = true, memory = new Map() } = {}) {
  const p = { online, free, time: 0, restarts: 0, asked: 0 };
  p.updater = createUpdater({
    built: OLD,
    ask: async () => {
      p.asked += 1;
      if (!p.online) throw new Error('no internet');
      return p.online;
    },
    free: () => p.free,
    restart: () => (p.restarts += 1),
    memory: memory && { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v) },
    now: () => p.time,
  });
  return p;
}

describe('the game updates itself', () => {
  it('starts again when a newer version is online, and not otherwise', async () => {
    const p = phone();
    await p.updater.check();
    expect(p.restarts).toBe(1);
    for (const online of [OLD, '2026-12-31T09:00:00.000Z', 'nonsense', 7, null]) {
      const q = phone({ online });
      await q.updater.check();
      expect(q.restarts).toBe(0);
    }
    expect(isNewer(null, NEW)).toBe(false);
    expect(isNewer(OLD, undefined)).toBe(false);
  });

  it('never in a fight: it waits for the title', async () => {
    const p = phone({ free: false });
    await p.updater.check();
    p.updater.step();
    expect(p.restarts).toBe(0);
    p.free = true;
    p.updater.step();
    p.updater.step();
    expect(p.restarts).toBe(1);
  });

  it('once per version, never in a circle, even if the old page comes back', async () => {
    const memory = new Map();
    for (let i = 0; i < 5; i++) {
      const p = phone({ memory });
      await p.updater.check();
      expect(p.restarts).toBe(i === 0 ? 1 : 0);
    }
    const later = phone({ memory, online: '2026-12-31T12:00:00.000Z' });
    await later.updater.check();
    expect(later.restarts).toBe(1);
  });

  it('keeps playing without internet, and without a memory it never starts again by itself', async () => {
    const p = phone({ online: null });
    await p.updater.check();
    expect(p.restarts).toBe(0);
    p.online = NEW; // internet again, and the player comes back later
    p.time = 30_000;
    await p.updater.check();
    expect(p.restarts).toBe(1);
    const q = phone({ memory: null });
    await q.updater.check();
    q.updater.step();
    expect(q.restarts).toBe(0);
  });

  it('does not ask again and again when you switch apps quickly', async () => {
    const p = phone({ online: OLD });
    for (let i = 0; i < 10; i++) {
      p.time += 1000;
      await p.updater.check();
    }
    expect(p.asked).toBe(1);
  });
});
