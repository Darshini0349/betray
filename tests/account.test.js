// Login (src/account) and the owner's list (src/owner), with a stand-in for Firebase.
// The real database rules are tested in tests-rules/.

import { describe, expect, it } from 'vitest';
import { createAccount } from '../src/account/account.js';
import { cleanName, inChatApp, isEmail, mergeRuns, phoneNumber, progress, readRunText, RUN_MAX, sayError, tidyRun } from '../src/account/people.js';
import { firebaseConfig, WAYS } from '../src/account/config.js';
import { keepHtml } from '../src/account/keep.js';
import { createSave } from '../src/ui/save.js';
import { freshRun, readRun } from '../src/show/run.js';
import { csv, phoneWords, row, search, totals } from '../src/owner/list.js';

const NOW = 1_800_000_000_000;
const ann = { uid: 'ann', name: 'Ann', email: 'ann@example.com', phone: null, checked: true, way: 'google.com', loggedInAt: NOW };
const bob = { ...ann, uid: 'bob', name: 'Bob', email: 'bob@example.com' };
const memory = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
};

function setting({ who = ann, on = true, storage = memory(), online = () => true, pages = {} } = {}) {
  const calls = [];
  const s = { who, pages, calls, broken: null };
  const call = (name, fn) => async (...args) => {
    calls.push(name);
    if (s.broken?.[name]) throw s.broken[name];
    return fn(...args);
  };
  const cloud = {
    current: call('current', () => s.who),
    google: call('google', () => s.who),
    emailNew: call('emailNew', () => s.who),
    emailIn: call('emailIn', () => s.who),
    confirmCode: call('confirmCode', () => s.who),
    logOut: call('logOut', () => {}),
    load: call('load', (uid) => pages[uid] ?? null),
    create: call('create', (uid, d) => (pages[uid] = { ...d })),
    update: call('update', (uid, d) => {
      if (!pages[uid]) throw { code: 'permission-denied' };
      Object.assign(pages[uid], d);
    }),
    remove: call('remove', (uid) => delete pages[uid]),
    removeLogin: call('removeLogin', () => (s.who = null)),
  };
  const timers = [];
  s.save = createSave(storage);
  s.account = createAccount({
    save: s.save,
    setup: { config: on ? {} : null, ways: { google: true, email: true, phone: true } },
    loadCloud: call('loadCloud', () => cloud),
    online,
    now: () => NOW,
    later: (fn) => timers.push(fn) && timers.length - 1,
    cancel: (i) => delete timers[i],
  });
  s.tick = async () => {
    for (const fn of timers.splice(0)) await fn?.();
  };
  return s;
}
const at = (act, more = {}) => ({ ...freshRun(), act, ...more });

describe('who has to log in', () => {
  it('nobody, as long as the owner has no Firebase settings', async () => {
    const s = setting({ on: false });
    expect(s.account.mustLogIn(3)).toBe(false);
    await s.account.start();
    expect(s.calls).toEqual([]);
  });

  it('everybody after Act I, but not without internet, under 18, or when login is down', () => {
    const s = setting();
    expect([1, 2, 3].map((a) => s.account.mustLogIn(a))).toEqual([false, true, true]);
    expect(setting({ online: () => false }).account.mustLogIn(2)).toBe(false);
    s.account.skip();
    expect(s.account.mustLogIn(2)).toBe(false);
    const young = setting();
    young.account.playWithout();
    expect(young.account.mustLogIn(2)).toBe(false);
    expect(young.save.data.noAccount).toBe(true);
    expect(young.calls).toEqual([]); // nothing was sent anywhere
  });

  it('a visitor who never logged in does not even load Firebase', async () => {
    const s = setting();
    await s.account.start();
    s.save.set({ show: at(2) });
    await s.tick();
    expect(s.calls).toEqual([]);
  });
});

describe('logging in', () => {
  it('makes a page for a new player, with the progress they already had', async () => {
    const s = setting();
    s.save.set({ show: at(2, { best: 21, tries: { 1: 3 } }) });
    await s.account.ready();
    await s.account.google();
    expect(s.pages.ann).toMatchObject({ name: 'Ann', email: 'ann@example.com', phone: null, checked: true, way: 'google.com', terms: 1, act: 2, best: 21, tries: 3 });
    expect(s.account.loggedIn).toBe(true);
    expect(s.account.mustLogIn(2)).toBe(false);
  });

  it('on a new device, brings the progress back', async () => {
    const pages = { ann: { name: 'Ann', ...progress(at(3, { best: 28 })) } };
    const s = setting({ pages });
    await s.account.ready();
    await s.account.emailIn({ email: 'ann@example.com', password: 'x' });
    expect(readRun(s.save.data)).toMatchObject({ act: 3, best: 28 });
    expect(s.calls).toContain('update');
    expect(s.calls).not.toContain('create');
  });

  it('uses the typed name when the login has none', async () => {
    const s = setting({ who: { ...ann, name: '', email: null, phone: '+919876543210', way: 'phone' } });
    await s.account.ready();
    await s.account.confirmCode({ code: '123456', name: '  Ann   P ' });
    expect(s.pages.ann).toMatchObject({ name: 'Ann P', phone: '+919876543210', email: null });
  });

  it('does not give one person’s progress to the next one on the same device', async () => {
    const s = setting();
    s.save.set({ show: at(4) });
    await s.account.ready();
    await s.account.google();
    await s.account.logOut();
    expect(readRun(s.save.data)).toEqual(freshRun());
    expect(s.pages.ann.act).toBe(4);
    s.who = bob;
    await s.account.google();
    expect(s.pages.bob.act).toBe(1);
  });

  it('logs out again if the page can’t be saved, and says so', async () => {
    const s = setting();
    s.broken = { create: { code: 'permission-denied' } };
    await s.account.ready();
    await expect(s.account.google()).rejects.toMatchObject({ code: 'permission-denied' });
    expect(s.account.loggedIn).toBe(false);
    expect(s.calls.at(-1)).toBe('logOut');
  });

  it('can try again after the login could not be reached', async () => {
    const s = setting();
    s.broken = { loadCloud: new Error('offline') };
    await expect(s.account.ready()).rejects.toMatchObject({ words: expect.stringMatching(/internet/) });
    s.broken = null;
    await s.account.ready();
    await s.account.google();
    expect(s.account.loggedIn).toBe(true);
  });
});

describe('keeping the progress', () => {
  it('sends several saves as one message', async () => {
    const s = setting();
    await s.account.ready();
    await s.account.google();
    s.calls.length = 0;
    s.save.set({ show: at(2) });
    s.save.set({ show: at(3) });
    s.save.set({ volume: 0.2 }); // settings stay on the device
    await s.tick();
    expect(s.calls).toEqual(['update']);
    expect(s.pages.ann.act).toBe(3);
  });

  it('what was played without internet arrives at the next start', async () => {
    const storage = memory();
    const pages = {};
    const s = setting({ storage, pages });
    await s.account.ready();
    await s.account.google();
    s.broken = { update: { code: 'unavailable' } };
    s.save.set({ show: at(3) });
    await s.tick();
    expect(pages.ann.act).toBe(1);
    const later = setting({ storage, pages });
    await later.account.start();
    expect(pages.ann.act).toBe(3);
    expect(later.account.user.name).toBe('Ann');
  });

  it('without internet at the start, the player stays logged in and plays on', async () => {
    const s = setting();
    s.save.set({ uid: 'ann', show: at(2) });
    s.broken = { current: { code: 'auth/network-request-failed' } };
    await s.account.start();
    expect(s.account.loggedIn).toBe(true);
    expect(s.account.mustLogIn(3)).toBe(false);
    expect(readRun(s.save.data).act).toBe(2);
  });

  it('an account deleted on another device is logged out here, and not made again', async () => {
    const s = setting();
    s.save.set({ uid: 'ann', show: at(3) });
    await s.account.start();
    expect(s.account.loggedIn).toBe(false);
    expect(s.pages).toEqual({});
  });
});

describe('deleting the account', () => {
  it('removes the page first, then the login, and nothing writes it back', async () => {
    const s = setting();
    await s.account.ready();
    await s.account.google();
    s.save.set({ show: at(3) }); // a message is still waiting
    s.calls.length = 0;
    await s.account.remove();
    await s.tick();
    expect(s.calls).toEqual(['remove', 'removeLogin']);
    expect(s.pages).toEqual({});
    expect(s.account.loggedIn).toBe(false);
    expect(readRun(s.save.data)).toEqual(freshRun());
  });

  it('asks for a new login when the last one is old', async () => {
    const s = setting({ who: { ...ann, loggedInAt: NOW - 10 * 60 * 1000 } });
    await s.account.ready();
    await s.account.google();
    expect(s.account.mustLogInAgain).toBe(true);
    s.who = ann;
    await s.account.google();
    expect(s.account.mustLogInAgain).toBe(false);
  });

  it('stays logged in if it did not work, so it can be tried again', async () => {
    const s = setting();
    await s.account.ready();
    await s.account.google();
    s.broken = { removeLogin: { code: 'auth/network-request-failed' } };
    await expect(s.account.remove()).rejects.toBeTruthy();
    expect(s.account.loggedIn).toBe(true);
    s.broken = null;
    await s.account.remove();
    expect(s.account.loggedIn).toBe(false);
  });
});

describe('what people type', () => {
  it('reads phone numbers the way people write them', () => {
    for (const t of ['98765 43210', '098765-43210', '+91 98765 43210', '919876543210', '0091 9876543210']) expect(phoneNumber(t)).toBe('+919876543210');
    expect(phoneNumber('+1 (555) 010-9999')).toBe('+15550109999');
    for (const t of ['', '12345', 'call me', '+0123456789', '98765 43210 ext 4']) expect(phoneNumber(t)).toBe(null);
  });

  it('cleans names, and accepts every alphabet', () => {
    expect(cleanName('  Ann \n  Lee ')).toBe('Ann Lee');
    expect(cleanName('ದರ್ಶನ್')).toBe('ದರ್ಶನ್');
    expect(cleanName('a\u202Eb')).toBe('a b');
    expect(cleanName('x'.repeat(90))).toHaveLength(40);
    expect(cleanName(null)).toBe('');
  });

  it('knows an email when it sees one', () => {
    expect(['a@b.co', 'first.last+x@mail.example.org'].every(isEmail)).toBe(true);
    expect(['', 'a@b', 'a b@c.de', '@c.de'].some(isEmail)).toBe(false);
  });

  it('says every error in plain words, and nothing when the player just closed the window', () => {
    expect(sayError({ code: 'auth/popup-closed-by-user' })).toBe('');
    expect(sayError({ code: 'auth/invalid-credential' })).toMatch(/don’t match/);
    for (const code of ['auth/never-heard-of-it', undefined]) expect(sayError({ code })).toBe('Something went wrong. Try again.');
    expect(sayError({ words: 'Own words.' })).toBe('Own words.');
  });

  it('knows the browsers inside chat apps', () => {
    expect(inChatApp('Mozilla/5.0 (Linux; Android 14; Pixel; wv) AppleWebKit Chrome/140')).toBe(true);
    expect(inChatApp('Mozilla/5.0 (Windows NT 10.0) Chrome/140 Safari/537.36')).toBe(false);
  });
});

describe('two saves of one person', () => {
  it('keeps the furthest of both and adds nothing twice', () => {
    const a = at(2, { best: 10, close: 9, tries: { 1: 4 }, moves: { 1: { left: 3 } }, taught: { 1: true } });
    const b = at(3, { best: 20, close: 5, tries: { 1: 2, 2: 6 }, moves: { 1: { left: 1 }, 2: { up: 2 } }, taught: { 2: true } });
    const m = mergeRuns(a, b);
    expect(m).toMatchObject({ act: 3, best: 20, close: 9, tries: { 1: 4, 2: 6 }, taught: { 1: true, 2: true } });
    expect(m.moves[1].left).toBe(3);
    expect(mergeRuns(m, m)).toEqual(m);
  });

  it('survives nonsense, and always fits in the database', () => {
    for (const t of ['', 'null', '[]', '{"act":99,"tries":"x","moves":{"1":null}}', '{"act":-3,"best":1e99}']) {
      const r = readRunText(t);
      expect(r.act).toBeGreaterThanOrEqual(1);
      expect(r.act).toBeLessThanOrEqual(4);
    }
    const big = { left: 1e9, right: 1e9, up: 1e9, down: 1e9 };
    const n = { 1: 1e9, 2: 1e9, 3: 1e9 };
    expect(progress({ act: 4, moves: { 1: big, 2: big, 3: big }, best: 1e9, close: 1e9, lies: 1e9, tries: n, lost: n, taught: { 1: true, 2: true, 3: true } }).run.length).toBeLessThan(RUN_MAX);
    expect(tidyRun({ hello: 'x'.repeat(9999) })).toEqual(tidyRun({}));
  });
});

describe('the owner’s list', () => {
  const d = (h) => new Date(2026, 11, 30, h, 5);
  const players = [
    { id: '1', name: 'Ann', email: 'ann@example.com', phone: null, checked: true, way: 'google.com', joined: d(9), seen: d(10), act: 4, tries: 7, best: 28 },
    { id: '2', name: '=HYPERLINK("x")', email: null, phone: '+919876543210', checked: false, way: 'phone', joined: new Date(2026, 11, 1), seen: d(8), act: 1, tries: 1, best: 0 },
    { id: '3', name: 'Cy "C"', email: 'cy@example.com', phone: null, checked: false, way: 'password', joined: d(1), seen: d(2), act: 2, tries: 2, best: 9 },
  ];
  const rows = players.map(row);

  it('shows people in plain words', () => {
    expect(rows[0]).toMatchObject({ how: 'Google', act: 'Finished', joined: '2026-12-30 09:05' });
    expect(rows[1]).toMatchObject({ how: 'Phone', phone: '+91 98765 43210', act: 'Act I' });
    expect(rows[2].email).toBe('cy@example.com (not checked)');
    expect(phoneWords('+15550109999')).toBe('+15 550109999');
    expect(totals(players, d(12))).toEqual({ all: 3, today: 2, finished: 1 });
  });

  it('finds people by name, email or a part of the phone number', () => {
    expect(search(rows, 'ANN')).toHaveLength(1);
    expect(search(rows, '98765 4')).toEqual([rows[1]]);
    expect(search(rows, '')).toHaveLength(3);
    expect(search(rows, 'nobody')).toEqual([]);
  });

  it('a name can’t become a formula in the spreadsheet', () => {
    const lines = csv(rows).split('\r\n');
    expect(lines[0]).toMatch(/^\uFEFF"Name","Email"/);
    expect(lines[2]).toMatch(/^"'=HYPERLINK\(""x""\)"/);
    expect(lines[2]).toContain('"+91 98765 43210"');
    expect(lines[3]).toMatch(/^"Cy ""C"""/);
  });
});

describe('the settings and the promise', () => {
  it('phone login stays off until the owner turns it on, and no password is ever in this file', () => {
    expect(WAYS.phone === false || firebaseConfig !== null).toBe(true);
    expect(JSON.stringify(firebaseConfig ?? {})).not.toMatch(/private_key|client_secret|@/);
  });

  it('tells what, why, who, where and how to delete', () => {
    for (const word of ['What', 'Why', 'Who sees it', 'Where', 'Delete it', 'Under 18']) expect(keepHtml).toContain(`<b>${word}:</b>`);
  });
});
