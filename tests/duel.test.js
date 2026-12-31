// PLAY A FRIEND: the rules, two phones kept the same, and the connection between them.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDuel, DUEL, handOf, judge, SPOTS } from '../src/duel/rules.js';
import { createMatch, VERSION } from '../src/duel/match.js';
import { createLink, HELPERS, isCode, randomCode, WAIT } from '../src/duel/link.js';
import { createRng } from '../src/engine/rng.js';

const DT = 1 / 60;
const until = (d, ok, max = 60) => {
  for (let t = 0; t < max && !ok(d.state); t += DT) d.update(DT);
  expect(Boolean(ok(d.state))).toBe(true);
};

describe('the rules of the duel', () => {
  it('same spot is a hit, another spot gets away, and gold is worth more', () => {
    expect(judge('left', 'left', 'left')).toEqual({ hit: true, points: DUEL.hit });
    expect(judge('up', 'left', 'left')).toEqual({ hit: false, points: DUEL.gold });
    expect(judge('up', 'left', 'down')).toEqual({ hit: false, points: DUEL.away });
  });

  it('you swap sides after six turns, then take turns if it is level', () => {
    const list = Array.from({ length: 16 }, (_, n) => handOf(n, 'guest'));
    expect(list.slice(0, 6).every((s) => s === 'guest')).toBe(true);
    expect(list.slice(6, 12).every((s) => s === 'host')).toBe(true);
    expect(list.slice(12)).toEqual(['guest', 'host', 'guest', 'host']);
  });

  it('your pick counts at once, and both show in the moment the second one is in', () => {
    const d = createDuel({ seed: 3, side: 'host', first: 'guest' });
    until(d, (s) => s.phase === 'choose');
    d.press('left');
    expect(d.state).toMatchObject({ mine: 'left', phase: 'choose', last: null });
    d.press('right'); // changing your mind is not allowed
    expect(d.state.mine).toBe('left');
    d.receive(0, 'left');
    expect(d.state).toMatchObject({ phase: 'rest', me: 0, friend: DUEL.hit });
    expect(d.state.last).toMatchObject({ hit: true, yours: false });
  });

  it('you see that your friend has picked, but not what', () => {
    const d = createDuel({ seed: 3, side: 'host', first: 'guest' });
    until(d, (s) => s.phase === 'choose');
    d.receive(0, 'down');
    expect(d.state).toMatchObject({ ready: true, last: null, phase: 'choose' });
    expect(JSON.stringify(d.events())).not.toContain('down');
  });

  it('too slow: it picks for you', () => {
    const d = createDuel({ seed: 3, random: () => 0.99 });
    until(d, (s) => s.mine);
    expect(d.state.mine).toBe(SPOTS[3]);
    expect(d.events().find((e) => e.type === 'pick')).toMatchObject({ slow: true });
  });

  it('level after twelve turns goes on, and ends as a draw at the latest after 24', () => {
    const d = createDuel({ seed: 5 });
    const hit = () => {
      until(d, (s) => s.phase === 'choose' || s.phase === 'over');
      if (d.state.over) return;
      const { n } = d.state;
      d.press('up');
      d.receive(n, 'up');
    };
    for (let i = 0; i < 12; i++) hit(); // six hits each
    expect(d.state).toMatchObject({ over: false, me: 18, friend: 18 });
    for (let i = 0; i < 12; i++) hit();
    until(d, (s) => s.phase === 'over');
    expect(d.state).toMatchObject({ over: true, won: null, n: 23 });
  });

  it('is fair: two players who pick anything win equally often', () => {
    const rng = createRng(9);
    let host = 0;
    let all = 0;
    for (let i = 0; i < 1500; i++) {
      const row = () => Array.from({ length: 24 }, () => rng.pick(SPOTS));
      const d = createDuel({ seed: i + 1, first: 'guest', picks: { host: row(), guest: row() } });
      if (d.state.won === null) continue;
      all += 1;
      host += d.state.won ? 1 : 0;
    }
    expect(all).toBeGreaterThan(1450);
    expect(Math.abs(host / all - 0.5)).toBeLessThan(0.05);
  });
});

// Two matches and the wires between them. `cut` loses messages like a broken connection does.
function pair({ random = createRng(4).next } = {}) {
  const wire = { cut: false, log: [] };
  const box = { host: [], guest: [] };
  const make = (side) =>
    createMatch({
      side,
      random,
      send(m) {
        wire.log.push(m);
        if (!wire.cut) box[side === 'host' ? 'guest' : 'host'].push(JSON.parse(JSON.stringify(m)));
      },
    });
  const m = { host: make('host'), guest: make('guest') };
  const flow = () => {
    for (let i = 0; i < 6; i++) for (const s of ['host', 'guest']) box[s].splice(0).forEach((x) => m[s].receive(x));
  };
  const open = () => {
    m.host.opened();
    m.guest.opened();
    flow();
  };
  const step = (seconds = DT) => {
    for (let t = 0; t < seconds; t += DT) {
      for (const s of ['host', 'guest']) {
        m[s].update(DT);
        m[s].events();
      }
      flow();
    }
  };
  // Both pick something in every turn until it's over.
  const play = (rng = createRng(8)) => {
    for (let i = 0; i < 60 * 200 && !(m.host.state.duel.state.phase === 'over' && m.guest.state.duel.state.phase === 'over'); i++) {
      for (const s of ['host', 'guest']) if (rng.next() < 0.05) m[s].press(rng.pick(SPOTS));
      step();
    }
  };
  return { m, wire, open, step, play, flow };
}
const same = ({ m }) => {
  const [a, b] = [m.host.state.duel.state, m.guest.state.duel.state];
  expect([a.me, a.friend, a.gold]).toEqual([b.friend, b.me, b.gold]);
  return [a, b];
};

describe('two phones stay the same', () => {
  it('a whole game: same gold spots, same score, one winner', () => {
    const p = pair();
    p.open();
    expect(p.m.guest.state.duel.state.role).toBe('hand');
    expect(p.m.host.state.duel.state.role).toBe('runner');
    p.play();
    const [a, b] = same(p);
    expect(a.phase).toBe('over');
    expect(a.won).toBe(b.won === null ? null : !b.won);
    expect(a.me + a.friend).toBeGreaterThan(11);
  });

  it('a broken connection loses nothing: the picks are sent again', () => {
    const p = pair();
    p.open();
    p.step(DUEL.roles + 0.1);
    p.wire.cut = true;
    p.m.host.press('left');
    p.m.guest.press('up');
    p.step(0.5);
    expect(p.m.host.state.duel.state).toMatchObject({ phase: 'choose', mine: 'left', ready: false });
    p.wire.cut = false;
    p.open();
    expect(p.m.host.state.duel.state.phase).toBe('rest');
    same(p);
    p.play();
    same(p);
  });

  it('a guest who reloads the page is back in the same turn', () => {
    const p = pair();
    p.open();
    for (let i = 0; i < 60 * 14; i++) {
      p.m.host.press('left');
      p.m.guest.press('up');
      p.step();
    }
    const { n } = p.m.host.state.duel.state;
    expect(n).toBeGreaterThan(3);
    const fresh = [];
    const again = createMatch({ side: 'guest', send: (x) => fresh.push(x) });
    p.wire.log.length = 0;
    p.m.host.opened();
    again.receive(JSON.parse(JSON.stringify(p.wire.log.at(-1))));
    expect(again.state.duel.state.n).toBeGreaterThanOrEqual(n);
    expect(again.state.duel.state.me + again.state.duel.state.friend).toBe(p.m.host.state.duel.state.me + p.m.host.state.duel.state.friend);
  });

  it('PLAY AGAIN needs both, and the other one is the Hand first', () => {
    const p = pair();
    p.open();
    p.play();
    const old = p.m.host.state.duel;
    p.m.guest.again();
    p.step();
    expect(p.m.host.state).toMatchObject({ friendAgain: true, again: false });
    expect(p.m.host.state.duel).toBe(old);
    p.m.host.again();
    p.step();
    expect(p.m.host.state.duel).not.toBe(old);
    expect(p.m.host.state.duel.state.role).toBe('hand');
    expect(p.m.guest.state.duel.state.role).toBe('runner');
    expect(p.m.host.state.wins.me + p.m.host.state.wins.friend).toBeLessThanOrEqual(1);
    p.play();
    same(p);
  });

  it('drops anything odd that arrives', () => {
    const p = pair();
    p.open();
    const { seed } = p.wire.log.find((m) => m.t === 'sync');
    const before = JSON.stringify(p.m.host.state.duel.state);
    for (const bad of [null, 7, 'x', [], {}, { t: 'pick' }, { t: 'pick', seed, n: -1, d: 'up' }, { t: 'pick', seed, n: 1e9, d: 'up' }, { t: 'pick', seed, n: 0, d: '<b>' }, { t: 'pick', seed: 1, n: 0, d: 'up' }, { t: 'hello', v: VERSION, seed, picks: 'no' }, { t: 'sync', v: VERSION, seed: 5 }]) p.m.host.receive(bad);
    expect(JSON.stringify(p.m.host.state.duel.state)).toBe(before);
    p.m.guest.receive({ t: 'sync', v: VERSION, seed: -4 });
    p.m.guest.receive({ t: 'sync', v: VERSION, seed, host: { length: 9 }, guest: [5, null, {}] });
    same(p);
  });

  it('says so when one of you has an older copy of the game', () => {
    const p = pair();
    p.m.guest.receive({ t: 'sync', v: VERSION + 1, seed: 5 });
    expect(p.m.guest.state).toMatchObject({ old: true, duel: null });
  });
});

// A pretend PeerJS and its meeting service. It behaves like version 1.5.5 in everything link.js relies on.
function world() {
  const known = new Map(); // id -> { peer, token }
  const w = { down: false, mute: false, calls: 0, offers: 0, lines: [], peers: [] };
  const later = (ms, fn) => setTimeout(fn, ms);
  class Events {
    all = {};
    on(type, fn) {
      (this.all[type] ??= []).push(fn);
    }
    emit(type, data) {
      this.all[type]?.forEach((fn) => fn(data));
    }
  }
  class Line extends Events {
    constructor(peer, options) {
      super();
      Object.assign(this, { peer, open: false, closed: false, other: null, peerConnection: { remoteDescription: null }, ...options });
      w.lines.push(this);
    }
    send(m) {
      if (!this.open) throw new Error('not open');
      const { other } = this;
      if (!w.mute) later(2, () => other.open && other.emit('data', JSON.parse(JSON.stringify(m))));
    }
    close() {
      if (this.closed) return;
      this.closed = true;
      this.open = false;
      this.emit('close');
      if (this.other) later(5, () => this.other.close());
    }
  }
  w.Peer = class extends Events {
    constructor(id, { token, config }) {
      super();
      this.config = config;
      Object.assign(this, { id, name: id, token, disconnected: false, destroyed: false });
      w.peers.push(this);
      this.dial();
    }
    dial() {
      w.calls += 1;
      later(10, () => {
        if (this.disconnected) return;
        if (w.down) return this.welcomed ? this.disconnect() : this.destroy();
        const old = known.get(this.name);
        if (old && old.token !== this.token) {
          this.emit('error', { type: 'unavailable-id' });
          return this.destroy();
        }
        known.set(this.name, { peer: this, token: this.token });
        this.welcomed = true;
        if (!old) this.emit('open', this.name); // the real one says nothing if it still knows you
      });
    }
    connect(room, options) {
      if (this.disconnected) return undefined;
      const mine = new Line(room, options);
      w.offers += 1;
      later(5, () => {
        const there = known.get(room)?.peer;
        if (!there || there.asleep) return later(5000, () => this.emit('error', { type: 'peer-unavailable' }));
        const theirs = new Line(this.name, options);
        mine.other = theirs;
        theirs.other = mine;
        mine.peerConnection.remoteDescription = theirs.peerConnection.remoteDescription = {};
        there.emit('connection', theirs);
        if (w.blocked) return later(8000, () => mine.close());
        later(20, () => {
          for (const l of [theirs, mine]) {
            if (l.closed) continue;
            l.open = true;
            l.emit('open');
          }
        });
      });
      return mine;
    }
    disconnect() {
      if (this.disconnected) return;
      this.disconnected = true;
      if (!w.forgetful && known.get(this.name)?.peer === this) known.delete(this.name);
      this.emit('disconnected');
    }
    reconnect() {
      if (!this.disconnected || this.destroyed) throw new Error('cannot reconnect');
      this.disconnected = false;
      this.asleep = false;
      this.dial();
    }
    destroy() {
      if (this.destroyed) return;
      this.disconnect();
      this.destroyed = true;
      this.emit('close');
      for (const l of w.lines) if (!l.closed && (l.peer === this.name || l.other?.peer === this.name)) l.close();
    }
  };
  w.breakLine = () => w.lines.forEach((l) => l.close());
  w.join = (side, code, deps = {}) => {
    const got = [];
    const states = [];
    const link = createLink({ side, code, onMessage: (m) => got.push(m), onChange: (s) => states.push(s), deps: { load: async () => w.Peer, page: null, ...deps } });
    return { link, got, states };
  };
  return w;
}

describe('the connection', () => {
  const code = 'abcdefgh2345';
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  const wait = (ms) => vi.advanceTimersByTimeAsync(ms);

  it('makes codes nobody can guess, and knows a real one', () => {
    const codes = new Set(Array.from({ length: 200 }, () => randomCode()));
    expect(codes.size).toBe(200);
    expect([...codes].every(isCode)).toBe(true);
    for (const bad of ['', 'short', 'ABCDEFGH2345', '<script>12', null, `${code}&id=x`]) expect(isCode(bad)).toBe(false);
  });

  it('two players meet and hear each other', async () => {
    const w = world();
    const a = w.join('host', code);
    await wait(100);
    expect(a.link.state).toBe('waiting');
    expect(w.peers[0].config).toBe(HELPERS);
    const b = w.join('guest', code);
    await wait(200);
    expect([a.link.state, b.link.state]).toEqual(['open', 'open']);
    a.link.send({ t: 'hi' });
    b.link.send({ t: 'yo' });
    await wait(1500); // and the pings in between stay hidden
    expect(b.got).toEqual([{ t: 'hi' }]);
    expect(a.got).toEqual([{ t: 'yo' }]);
    a.link.close();
    b.link.close();
  });

  it('the guest may be first: it keeps asking until the host is back', async () => {
    const w = world();
    const b = w.join('guest', code);
    await wait(16000);
    expect(b.link.state).toBe('waiting');
    expect(w.offers).toBeGreaterThan(1);
    const a = w.join('host', code);
    await wait(WAIT.answer + 3000);
    expect([a.link.state, b.link.state]).toEqual(['open', 'open']);
    a.link.close();
    b.link.close();
  });

  it('the host comes back from another app: the phone had stopped the page', async () => {
    const w = world();
    let woke;
    const page = { hidden: false, addEventListener: (_, fn) => (woke = fn), removeEventListener() {} };
    const a = w.join('host', code, { page });
    await wait(100);
    w.forgetful = true; // the service hasn't noticed that the phone was gone, so it won't say hello again
    w.peers[0].asleep = true;
    vi.setSystemTime(Date.now() + 60000); // a minute in WhatsApp
    woke();
    await wait(4000);
    expect(a.link.state).toBe('waiting');
    const b = w.join('guest', code);
    await wait(1500);
    expect([a.link.state, b.link.state]).toEqual(['open', 'open']);
    a.link.close();
    b.link.close();
  });

  it('says so when two networks keep the phones apart', async () => {
    const w = world();
    w.blocked = true;
    const a = w.join('host', code);
    const b = w.join('guest', code);
    await wait(30000);
    expect(b.link.troubles).toBeGreaterThanOrEqual(2);
    expect(a.link.troubles).toBeGreaterThanOrEqual(2);
    expect(b.link.state).toBe('waiting');
    w.blocked = false;
    await wait(16000);
    expect([a.link.state, b.link.state]).toEqual(['open', 'open']);
    a.link.close();
    b.link.close();
  });

  it('a broken line is mended by itself', async () => {
    const w = world();
    const a = w.join('host', code);
    const b = w.join('guest', code);
    await wait(7000);
    expect(b.link.state).toBe('open');
    w.breakLine();
    expect([a.link.state, b.link.state]).toEqual(['away', 'away']);
    await wait(3000);
    expect([a.link.state, b.link.state]).toEqual(['open', 'open']);
    b.link.send({ t: 'back' });
    await wait(10);
    expect(a.got).toEqual([{ t: 'back' }]);
    a.link.close();
    b.link.close();
  });

  it('a friend who goes silent is away, and back as soon as they are heard', async () => {
    const w = world();
    const a = w.join('host', code);
    const b = w.join('guest', code);
    await wait(7000);
    w.mute = true;
    await wait(WAIT.silent + 1500);
    expect(a.link.state).toBe('away');
    w.mute = false;
    await wait(2500);
    expect([a.link.state, b.link.state]).toEqual(['open', 'open']);
    a.link.close();
    b.link.close();
  });

  it('a third person is told that two are playing', async () => {
    const w = world();
    const a = w.join('host', code);
    const b = w.join('guest', code);
    await wait(7000);
    const c = w.join('guest', code);
    await wait(500);
    expect(c.link.state).toBe('busy');
    expect([a.link.state, b.link.state]).toEqual(['open', 'open']);
    for (const x of [a, b, c]) x.link.close();
  });

  it('says so when the service cannot be reached, and tries again', async () => {
    const w = world();
    w.down = true;
    const a = w.join('host', code);
    await wait(5000);
    expect(a.link.state).toBe('offline');
    w.down = false;
    await wait(9000);
    expect(a.link.state).toBe('waiting');
    w.peers.at(-1).disconnect(); // the service hangs up while we wait
    await wait(3000);
    expect(a.link.state).toBe('waiting');
    expect(w.peers.at(-1).disconnected).toBe(false);
    a.link.close();
    await wait(400);
    const { calls } = w;
    await wait(20000);
    expect(w.calls).toBe(calls); // closed means closed
    expect(w.peers.at(-1).destroyed).toBe(true);
  });

  it('works out that there is no internet even for the library', async () => {
    const w = world();
    let online = false;
    const a = w.join('host', code, { load: async () => (online ? w.Peer : Promise.reject(new Error('offline'))) });
    await wait(5000);
    expect(a.link.state).toBe('offline');
    online = true;
    await wait(9000);
    expect(a.link.state).toBe('waiting');
    a.link.close();
  });

  it('an open game goes on while the service is gone', async () => {
    const w = world();
    const a = w.join('host', code);
    const b = w.join('guest', code);
    await wait(7000);
    w.down = true;
    w.peers.forEach((p) => p.disconnect());
    await wait(20000);
    expect([a.link.state, b.link.state]).toEqual(['open', 'open']);
    a.link.send({ t: 'still here' });
    await wait(10);
    expect(b.got).toEqual([{ t: 'still here' }]);
    a.link.close();
    b.link.close();
  });
});
