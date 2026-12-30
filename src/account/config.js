// The owner's Firebase settings (docs/login-steps.md says where to find them).
// They are an address, not a password, so they may be public: firestore.rules is the lock.
// While this is null the game has no login at all and plays as before.
export const firebaseConfig = null;

// The ways to log in. Each one must also be switched on in Firebase.
// Phone sends real SMS messages, which cost money: it needs a bank card on the Firebase project.
export const WAYS = { google: true, email: true, phone: false };

export const FREE_ACTS = 1; // playable without login
export const HOME_CODE = '+91'; // for phone numbers typed without a country code
export const MIN_AGE = 18; // younger players play without an account, and nothing about them is kept
export const TERMS = 1; // raise this when "what we keep" changes

// Only in the dev server: http://localhost:5530/?pretend plays with a pretend login (dev/pretendCloud.js).
export function pickSetup() {
  if (import.meta.env.DEV && new URLSearchParams(globalThis.location?.search ?? '').has('pretend')) {
    return { config: {}, pretend: true, ways: { google: true, email: true, phone: true } };
  }
  return { config: firebaseConfig, pretend: false, ways: WAYS };
}
