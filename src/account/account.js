// The player's account: who is logged in, and keeping their progress the same here and in the database.
// No drawing and no Firebase in this file (cloud.js is handed in), so all of it is tested.
//
// In the save: `uid` = this device is logged in, `noAccount` = plays without one (under 18).

import { freshRun, readRun } from '../show/run.js';
import { FREE_ACTS, pickSetup, TERMS } from './config.js';
import { loadCloud as fetchCloud } from './load.js';
import { cleanName, mergeRuns, progress, readRunText } from './people.js';

const WAIT = 1500; // ms: several saves in a row become one message to the database
const FRESH = 4 * 60 * 1000; // deleting an account needs a login from the last few minutes

export function createAccount({
  save,
  setup = pickSetup(),
  loadCloud = () => fetchCloud(setup),
  online = () => globalThis.navigator?.onLine !== false,
  now = Date.now,
  later = (fn, ms) => setTimeout(fn, ms),
  cancel = (id) => clearTimeout(id),
}) {
  const on = Boolean(setup.config);
  const listeners = new Set();
  let loading = null;
  let cloud = null;
  let user = null;
  let skipped = false; // the login couldn't be reached: play on until the game is opened again
  let timer = null;
  let sending = Promise.resolve();
  let closing = false; // logging out or deleting: nothing may be written any more

  const tell = () => listeners.forEach((fn) => fn());
  const facts = (u) => ({ name: cleanName(u.name) || 'Player', email: u.email, phone: u.phone, checked: u.checked, way: u.way });

  async function ready() {
    if (cloud) return cloud;
    loading ??= loadCloud();
    try {
      cloud = await loading;
    } catch (e) {
      loading = null; // the next try starts again
      throw Object.assign(new Error('login not reachable', { cause: e }), { words: 'The login can’t be reached. Check your internet and try again.' });
    }
    return cloud;
  }

  // Right after a login: join the progress on this device with what the account already has.
  async function enter(u, { name } = {}) {
    try {
      const old = await cloud.load(u.uid);
      const someoneElse = save.data.uid && save.data.uid !== u.uid;
      const run = mergeRuns(someoneElse ? freshRun() : readRun(save.data), old ? readRunText(old.run) : freshRun());
      const who = { ...u, name: cleanName(u.name) || cleanName(name) || old?.name || '' };
      const data = { ...facts(who), terms: TERMS, ...progress(run) };
      if (old) await cloud.update(u.uid, data);
      else await cloud.create(u.uid, data);
      user = { ...who, name: data.name };
      closing = false;
      save.set({ uid: u.uid, noAccount: false, show: run });
      tell();
      return user;
    } catch (e) {
      await cloud.logOut().catch(() => {}); // half a login helps nobody
      throw e;
    }
  }

  function forgetHere() {
    cancel(timer);
    timer = null;
    user = null;
    save.set({ uid: null, show: freshRun() });
    tell();
  }

  function send() {
    cancel(timer);
    timer = null;
    if (!user || closing) return sending;
    const { uid } = user;
    const data = { ...facts(user), ...progress(readRun(save.data)) };
    sending = sending.then(() => (closing || user?.uid !== uid ? null : cloud.update(uid, data))).catch(() => {}); // no internet: the next start joins them again
    return sending;
  }

  const off = save.onSet?.((patch) => {
    if (!patch.show || !user || closing) return;
    cancel(timer);
    timer = later(send, WAIT);
  });

  const login = (how) => async (typed = {}) => enter(await how(typed), typed);

  return {
    on,
    ways: setup.ways,
    get user() {
      return user;
    },
    get loggedIn() {
      return on && Boolean(save.data.uid);
    },
    get skipped() {
      return skipped;
    },
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    ready,

    // Act I is free. Nobody is locked out without internet, or when the login itself is down.
    mustLogIn: (act) => on && act > FREE_ACTS && !save.data.uid && !save.data.noAccount && !skipped && online(),
    skip() {
      skipped = true;
    },
    playWithout() {
      save.set({ noAccount: true });
      tell();
    },

    // Opening the game on a device that logged in before.
    async start() {
      if (!on || !save.data.uid) return null;
      try {
        await ready();
        const u = await cloud.current();
        const old = u && (await cloud.load(u.uid));
        if (!old || u.uid !== save.data.uid) {
          // logged out, or the account was deleted on another device
          await cloud.logOut();
          forgetHere();
          return null;
        }
        user = { ...u, name: cleanName(u.name) || old.name };
        const here = readRun(save.data);
        const run = mergeRuns(here, readRunText(old.run));
        if (JSON.stringify(run) !== JSON.stringify(here)) save.set({ show: run });
        tell();
        await send();
        return user;
      } catch {
        return null; // no internet: play on, and try again at the next start
      }
    },

    google: login(() => cloud.google()), // no waiting before cloud.google(): the browser only allows its window right after a click
    emailNew: login((t) => cloud.emailNew({ ...t, name: cleanName(t.name) })),
    emailIn: login((t) => cloud.emailIn(t)),
    sendCode: (phone, holder) => cloud.sendCode(phone, holder),
    confirmCode: login((t) => cloud.confirmCode({ ...t, name: cleanName(t.name) })),
    forgot: (email) => cloud.forgot(email),
    checkAgain: () => cloud.checkAgain(),
    flush: send,

    async logOut() {
      await ready();
      await send(); // the last progress first
      closing = true;
      await cloud.logOut();
      forgetHere();
      closing = false;
    },

    // True if the player has to log in once more before deleting (Firebase asks for that).
    get mustLogInAgain() {
      return !user || now() - user.loggedInAt > FRESH;
    },
    async remove() {
      if (!user) throw Object.assign(new Error('not logged in'), { words: 'Log in once more, then delete.' });
      closing = true;
      cancel(timer);
      try {
        await sending;
        await cloud.remove(user.uid); // the page in the database first: without the login we couldn't any more
        await cloud.removeLogin();
        forgetHere();
      } finally {
        closing = false;
      }
    },
    stop: () => off?.(),
  };
}
