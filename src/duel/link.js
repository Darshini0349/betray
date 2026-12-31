// Connects two phones, so that they talk to each other directly (WebRTC), with the PeerJS library.
//   1. The host makes a secret code and waits under it at PeerJS's free meeting service.
//   2. The guest opens the link with that code, and the library swaps the connection details there.
//   3. From then on the phones talk to each other, encrypted, and to nobody else.
// Nothing connects, and the library isn't even loaded, before a player presses the button.
// No account, no name: the service sees the code and, like any website, the internet addresses.
// Some strict mobile networks don't let two phones reach each other. That would take a relay, and
// there's none: PeerJS's own (turn.peerjs.com) was gone on 2026-12-31. The game says so (`troubles`).
//
//   const link = createLink({ side: 'host', code, onChange(state), onMessage(object) });
//   link.state: 'connecting' the service is being called
//               'waiting'    nobody is there yet
//               'open'       you can play
//               'away'       it was open, and your friend can't be heard right now (it keeps trying)
//               'busy'       (guest) two others are already playing with this link
//               'offline'    the service can't be reached (it keeps trying)
//               'closed'
// A phone stops a page while you're in another app, for example to send the link. So everything here
// may break at any time, and both sides just try again.

export const WAIT = {
  tick: 1000,
  silent: 5000, // nothing heard for this long: your friend is away
  answer: 6000, // the guest asks again if nobody answers
  join: 14000, // ... or if an answer never became a connection
  welcome: 2500, // the service says nothing if it still knows us from before: then we're in as well
  retry: [1000, 2000, 4000, 8000], // the service hung up: call again
  asleep: 3500, // our own clock jumped: this page was stopped, not the friend
};

const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789'; // no i, l, o, 0, 1

export function randomCode(length = 12, fill = (a) => crypto.getRandomValues(a)) {
  return [...fill(new Uint32Array(length))].map((v) => LETTERS[v % LETTERS.length]).join('');
}
export const isCode = (v) => typeof v === 'string' && /^[a-z0-9]{12}$/.test(v);

// Tells a phone its own public address. The library's own list also has the two dead relays: leave them out.
export const HELPERS = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };

const loadPeer = () => import('peerjs').then((m) => m.Peer);

export function createLink({ side, code, token = randomCode(), onChange = () => {}, onMessage = () => {}, deps = {} }) {
  const { load = loadPeer, now = () => Date.now(), page = globalThis.document } = deps;
  const room = `r-${code}`;
  const me = side === 'host' ? room : `g-${randomCode()}`;

  let state = 'connecting';
  let peer = null; // our place at the meeting service
  let ready = false; // the service knows us
  let calling = false; // the library is being loaded
  let mute = false; // we're hanging up ourselves, to call again
  let fails = 0;
  let callAt = 0; // when to call the service again
  let calledAt = 0;
  let line = null; // the direct line to the friend
  let friend = null;
  let askAt = 0; // (guest) when to ask again
  let askedAt = 0;
  let heard = 0;
  let ticked = now();
  let once = false; // was it ever open?
  let troubles = 0; // your friend answered, but the two devices couldn't reach each other

  function set(next) {
    if (state === next || state === 'closed') return;
    state = next;
    if (next === 'open') once = true;
    onChange(next);
  }
  const lineOpen = () => Boolean(line?.open);
  const answered = () => Boolean(line?.peerConnection?.remoteDescription);
  const met = () => state === 'open' || state === 'away';

  // --- the meeting service ---------------------------------------------------------
  async function call() {
    if (calling || state === 'closed') return;
    ready = false;
    callAt = Infinity;
    calledAt = now();
    if (peer && !peer.destroyed) {
      // Come back under the same name. An open line to the friend stays open.
      mute = true;
      peer.disconnect();
      mute = false;
      peer.reconnect();
      return;
    }
    calling = true;
    const Peer = await load().catch(() => null); // null: no internet, not even for the library
    calling = false;
    if (state === 'closed') return;
    if (!Peer) {
      lost();
      return;
    }
    const p = new Peer(me, { token, debug: 0, config: HELPERS });
    peer = p;
    calledAt = now();
    p.on('open', () => p === peer && welcome());
    p.on('connection', (c) => p === peer && side === 'host' && answer(c));
    p.on('error', (e) => {
      // Nobody is waiting under this code yet. (Every other trouble ends in 'disconnected' or 'close'.)
      if (p === peer && e?.type === 'peer-unavailable') askAt = Math.min(askAt, now() + 1500);
    });
    p.on('disconnected', () => p === peer && lost());
    p.on('close', () => p === peer && lost());
  }

  function lost() {
    if (mute || callAt !== Infinity) return; // our own doing, or we know already
    ready = false;
    callAt = now() + WAIT.retry[Math.min(fails, WAIT.retry.length - 1)];
    fails += 1;
    if (fails >= 2 && !met()) set('offline');
  }

  function welcome() {
    ready = true;
    fails = 0;
    if (!met()) set('waiting');
    if (side === 'guest' && !lineOpen() && !answered()) ask();
  }

  // --- the direct line ---------------------------------------------------------------
  function drop() {
    const old = line;
    line = null;
    old?.close();
  }

  // The line is dead. The guest asks for a new one, the host waits for that.
  function broke() {
    line = null;
    if (once) set('away');
    else troubles += 1; // there was an answer, but no way to each other
    if (side === 'guest') askAt = Math.min(askAt, now() + 400);
  }

  function hear(m) {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'busy' && side === 'guest' && !once) {
      drop();
      set('busy');
      askAt = now() + WAIT.answer;
      return;
    }
    heard = now();
    set('open');
    if (m.t !== 'ping') onMessage(m);
  }

  function use(c) {
    line = c;
    c.on('data', (m) => c === line && hear(m));
    c.on('close', () => c === line && broke());
  }

  function ask() {
    drop();
    askedAt = now();
    askAt = askedAt + WAIT.answer;
    const c = peer.connect(room, { reliable: true, serialization: 'json', label: 'g' });
    if (!c) return;
    use(c);
    c.on('open', () => c === line && c.send({ t: 'ping' })); // it's open for us as soon as the host says something
  }

  function answer(c) {
    if (c.serialization !== 'json') {
      c.close();
      return;
    }
    if (state === 'open' && c.peer !== friend) {
      // two are playing already
      c.on('open', () => {
        c.send({ t: 'busy' });
        setTimeout(() => c.close(), 1000);
      });
      return;
    }
    drop();
    friend = c.peer;
    use(c);
    c.on('open', () => {
      if (c !== line) return;
      heard = now();
      send({ t: 'ping' });
      if (state === 'open') onChange('open'); // the same friend with a new line: tell them everything again
      set('open');
    });
  }

  // --- once a second ------------------------------------------------------------------
  function tick() {
    const t = now();
    if (t - ticked > WAIT.asleep) heard = t; // we slept: give the friend a moment before calling them away
    ticked = t;
    if (t >= callAt) call();
    else if (peer && !ready && callAt === Infinity && t - calledAt > WAIT.welcome) welcome();
    if (lineOpen()) {
      send({ t: 'ping' });
      if (state === 'open' && t - heard > WAIT.silent) set('away');
    }
    if (side !== 'guest' || !ready || state === 'open' || t < askAt) return;
    if (state === 'away' && lineOpen() && t - heard < WAIT.silent * 2) return; // it may come back by itself
    if (answered() && !lineOpen()) {
      if (t - askedAt < WAIT.join) return; // still finding a way to each other
      if (!once) troubles += 1;
    }
    ask();
  }

  function send(m) {
    if (!lineOpen()) return false;
    try {
      line.send(m);
      return true;
    } catch {
      return false;
    }
  }

  // Back from another app: the service has probably hung up, so call at once.
  function woke() {
    if (page.hidden || state === 'closed') return;
    if (now() - ticked > WAIT.asleep || peer?.disconnected) call();
    tick();
  }
  page?.addEventListener?.('visibilitychange', woke);
  const timer = setInterval(tick, WAIT.tick);
  call();

  return {
    side,
    code,
    token,
    get state() {
      return state;
    },
    get troubles() {
      return troubles;
    },
    send,
    close() {
      if (state === 'closed') return;
      set('closed');
      clearInterval(timer);
      page?.removeEventListener?.('visibilitychange', woke);
      const p = peer;
      peer = line = null;
      setTimeout(() => p?.destroy(), 300); // let the last message ("bye") leave first
    },
  };
}
