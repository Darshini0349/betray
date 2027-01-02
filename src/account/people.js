// The small, pure parts of login: checking what was typed, joining two saves, and the words for errors.

import { FOES, bossRun, freshRun } from '../show/run.js';
import { tidyDiary } from '../show/profile.js';
import { getPower } from '../show/powers.js';
import { HOME_CODE } from './config.js';

export const NAME_MAX = 40;
export const PASSWORD_MIN = 8;
export const RUN_MAX = 1500; // characters: the same limit as in firestore.rules

// Letters of any language are fine. Control and invisible characters are not.
export const cleanName = (text) =>
  String(text ?? '')
    .replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, NAME_MAX)
    .trim();

export const cleanEmail = (text) => String(text ?? '').trim();
export const isEmail = (text) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(text) && text.length <= 254;

// "98765 43210" -> "+919876543210". Null if it can't be a phone number.
export function phoneNumber(text, home = HOME_CODE) {
  const typed = String(text ?? '').trim();
  if (!/^[+\d\s().-]+$/.test(typed)) return null;
  const digits = typed.replace(/\D/g, '');
  let full = null;
  if (typed.startsWith('+')) full = `+${digits}`;
  else if (digits.startsWith('00')) full = `+${digits.slice(2)}`;
  else if (digits.length === 10) full = home + digits;
  else if (digits.length === 11 && digits.startsWith('0')) full = home + digits.slice(1);
  else if (home + digits.slice(home.length - 1) === `+${digits}` && digits.length === home.length + 9) full = `+${digits}`;
  return full && /^\+[1-9]\d{7,14}$/.test(full) ? full : null;
}

const whole = (v, max) => (Number.isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : 0);
const perBoss = (o, read) => Object.fromEntries(FOES.filter((id) => o?.[id] && typeof o[id] === 'object').map((id) => [id, read(bossRun({ bosses: o }, id))]));
const perAct = (o, read) => Object.fromEntries([1, 2, 3].filter((n) => o?.[n] !== undefined).map((n) => [n, read(o[n])]));

// Whatever comes in, a run with only the fields and sizes we know comes out.
export function tidyRun(run) {
  const r = { ...freshRun(), ...(run && typeof run === 'object' ? run : {}) };
  return {
    act: Math.max(1, whole(r.act, 4)),
    moves: perAct(r.moves, (m) => ({ left: whole(m?.left, 9999), right: whole(m?.right, 9999), up: whole(m?.up, 9999), down: whole(m?.down, 9999) })),
    best: whole(r.best, 100),
    close: whole(r.close, 999999),
    lies: whole(r.lies, 999999),
    tries: perAct(r.tries, (n) => whole(n, 99999)),
    lost: perAct(r.lost, (n) => whole(n, 99999)),
    taught: perAct(r.taught, Boolean),
    level: Number.isFinite(r.level) ? Math.max(-1, Math.min(1, Math.round(r.level * 100) / 100)) : null,
    diary: tidyDiary(r.diary),
    bosses: perBoss(r.bosses, (b) => ({ won: whole(b.won, 99999), tries: whole(b.tries, 99999), lost: whole(b.lost, 99999), best: whole(b.best, 100), taught: Boolean(b.taught), rank: whole(b.rank, 3) })),
    power: r.power === 'none' || getPower(r.power) ? r.power : null,
    daily: tidyDaily(r.daily),
    life: r.life && typeof r.life === 'object' ? { best: whole(r.life.best, 999) } : null,
  };
}

const DAYS = 99999; // (day 99999 is in the year 2243)
const tidyDaily = (d) => (d && typeof d === 'object' ? { day: whole(d.day, DAYS), tries: whole(d.tries, 9999), best: whole(d.best, 100), wonDay: whole(d.wonDay, DAYS), streak: whole(d.streak, DAYS) } : null);

// The newest day counts. On the same day: the best of both.
function mergeDaily(a, b) {
  if (!a || !b) return a ?? b;
  const [x, y] = a.day >= b.day ? [a, b] : [b, a];
  const won = x.wonDay > y.wonDay || (x.wonDay === y.wonDay && x.streak >= y.streak) ? x : y;
  const same = x.day === y.day;
  return { day: x.day, tries: same ? Math.max(x.tries, y.tries) : x.tries, best: same ? Math.max(x.best, y.best) : x.best, wonDay: won.wonDay, streak: won.streak };
}

export function readRunText(text) {
  try {
    return tidyRun(JSON.parse(text));
  } catch {
    return freshRun();
  }
}

// The same person on two devices: keep the furthest of both. Counts are not added up, because
// both sides may already hold the same tries.
export function mergeRuns(here, there) {
  const a = tidyRun(here);
  const b = tidyRun(there);
  const most = (x, y) => Object.fromEntries([1, 2, 3].filter((n) => n in x || n in y).map((n) => [n, Math.max(x[n] ?? 0, y[n] ?? 0)]));
  return {
    act: Math.max(a.act, b.act),
    moves: { ...b.moves, ...a.moves },
    best: Math.max(a.best, b.best),
    close: Math.max(a.close, b.close),
    lies: Math.max(a.lies, b.lies),
    tries: most(a.tries, b.tries),
    lost: { ...b.lost, ...a.lost },
    level: a.level ?? b.level, // this device knows best how it goes now
    diary: a.diary || b.diary,
    taught: Object.fromEntries([1, 2, 3].filter((n) => a.taught[n] || b.taught[n]).map((n) => [n, true])),
    bosses: Object.fromEntries(
      FOES.filter((id) => a.bosses[id] || b.bosses[id]).map((id) => {
        const [x, y] = [bossRun(a, id), bossRun(b, id)];
        return [id, { won: Math.max(x.won, y.won), tries: Math.max(x.tries, y.tries), lost: a.bosses[id] ? x.lost : y.lost, best: Math.max(x.best, y.best), taught: x.taught || y.taught, rank: Math.max(x.rank, y.rank) }];
      }),
    ),
    power: a.power ?? b.power,
    daily: mergeDaily(a.daily, b.daily),
    life: a.life && b.life ? { best: Math.max(a.life.best, b.life.best) } : (a.life ?? b.life),
  };
}

// What the player's own page in the database says about their game (the owner's list shows the numbers).
export function progress(run) {
  const r = tidyRun(run);
  return {
    act: r.act,
    best: r.best,
    close: r.close,
    lies: r.lies,
    tries: Object.values(r.tries).reduce((a, b) => a + b, 0),
    run: JSON.stringify(r),
  };
}

const WORDS = {
  'auth/invalid-credential': 'That email and password don’t match. Try again, or press FORGOT PASSWORD.',
  'auth/wrong-password': 'That email and password don’t match. Try again, or press FORGOT PASSWORD.',
  'auth/user-not-found': 'That email and password don’t match. Try again, or press FORGOT PASSWORD.',
  'auth/email-already-in-use': 'This email already has an account. Press I HAVE AN ACCOUNT, or use Google.',
  'auth/account-exists-with-different-credential': 'This email already has an account. Log in the way you did the first time.',
  'auth/weak-password': `Choose a longer password: at least ${PASSWORD_MIN} letters or numbers.`,
  'auth/invalid-email': 'That doesn’t look like an email address.',
  'auth/missing-password': 'Type your password.',
  'auth/too-many-requests': 'Too many tries. Wait a few minutes, then try again.',
  'auth/quota-exceeded': 'Too many messages today. Try your email or Google instead.',
  'auth/network-request-failed': 'No internet. Check your connection and try again.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups here, or use your email.',
  'auth/operation-not-supported-in-this-environment': 'Google doesn’t open inside this app. Open the game in Chrome or Safari, or use your email.',
  'auth/unauthorized-domain': 'Login isn’t allowed from this web address yet.',
  'auth/operation-not-allowed': 'This way to log in is switched off. Try another one.',
  'auth/invalid-phone-number': 'That doesn’t look like a phone number.',
  'auth/invalid-verification-code': 'That code isn’t right. Look at the newest message.',
  'auth/missing-verification-code': 'Type the code from the message.',
  'auth/code-expired': 'That code is too old. Ask for a new one.',
  'auth/captcha-check-failed': 'We couldn’t check that you’re a person. Try again.',
  'auth/user-disabled': 'This account was closed.',
  'permission-denied': 'You are logged in, but your progress couldn’t be saved. Try again later.',
  unavailable: 'No internet. Check your connection and try again.',
};
const SILENT = new Set(['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled']);

// Plain words for what went wrong. '' when the player simply changed their mind.
export function sayError(error) {
  const code = String(error?.code ?? '');
  if (SILENT.has(code)) return '';
  if (error?.words) return error.words;
  return WORDS[code] ?? 'Something went wrong. Try again.';
}

// Google refuses to log people in inside the small browsers of chat apps.
export const inChatApp = (agent) => /FBAN|FBAV|Instagram|Line\/|Snapchat|; wv\)/.test(agent ?? '');
