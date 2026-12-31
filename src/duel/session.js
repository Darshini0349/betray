// One evening with one friend: the line between the two phones, and the games you play over it.
// The lobby card opens it, the duel screen plays on it, and whoever leaves closes it.

import { gameLink } from '../ui/share.js';
import { createLink, isCode, randomCode } from './link.js';
import { createMatch } from './match.js';

const KEY = 'betray.duel'; // only for this tab: a phone may reload the page while you send the link
const FRESH = 30 * 60 * 1000;
const HASH = /^#play-([a-z0-9]{12})$/;

export function createSession({ side, code, token, deps }) {
  const session = {
    side,
    code,
    onChange: null,
    get state() {
      return link.state;
    },
    get troubles() {
      return link.troubles;
    },
    // Both are here and both know the game.
    get playable() {
      return link.state === 'open' && Boolean(match.state.duel);
    },
    match: null,
    // says goodbye, so your friend doesn't wait for you
    close() {
      match.bye();
      link.close();
      if (side === 'host') forget();
      else clearInvite();
    },
  };
  const match = createMatch({ side, send: (m) => link.send(m) });
  session.match = match;
  const link = createLink({
    side,
    code,
    token,
    deps,
    onChange(state) {
      if (state === 'open') match.opened();
      session.onChange?.();
    },
    onMessage(m) {
      match.receive(m);
      session.onChange?.();
    },
  });
  if (side === 'host') remember({ code, token: link.token });
  return session;
}

// --- the link you send -------------------------------------------------------------------
// The code is behind a #, and browsers never send that part to a web server.
// On this computer (or your own Wi-Fi) the link leads to this copy of the game, not to the public one.
const HERE = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/;
export function duelLink(code, { host = location.hostname, here = document.baseURI, home = gameLink } = {}) {
  const base = HERE.test(host) ? new URL('./', here).href : home();
  return `${base}#play-${code}`;
}
export const DUEL_WORDS = 'Play me at BETRAY! One of us is the Hand, the other one runs. Open this:';

// Every browser of the last years can do it, but some people switch it off.
export const canPlayFriends = () => typeof globalThis.RTCPeerConnection === 'function';
export const invitedTo = (hash = location.hash) => (canPlayFriends() ? (HASH.exec(hash)?.[1] ?? null) : null);
export function clearInvite() {
  if (invitedTo()) history.replaceState(null, '', location.pathname + location.search);
}

// --- the host's code, if the phone reloads the page ----------------------------------------
function remember(room) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ...room, at: Date.now() }));
  } catch {
    // private window: then it's only for as long as the page lives
  }
}
export function forget() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // nothing was kept
  }
}
export function keptRoom(now = Date.now()) {
  try {
    const r = JSON.parse(sessionStorage.getItem(KEY));
    return r && isCode(r.code) && isCode(r.token) && now - r.at < FRESH ? { code: r.code, token: r.token } : null;
  } catch {
    return null;
  }
}
export const newRoom = () => ({ code: randomCode(), token: randomCode() });
