# Login, and a list of every user

Status on 2026-12-30: **built, but switched off** until the owner's Firebase settings are in `src/account/config.js`.
The owner's steps: `docs/login-steps.md`.

- Tried in the browser with a pretend login (`http://localhost:5530/?pretend`): Google, email, phone, log out, come back,
  delete, under 18, and the owner's page (`/owner.html?pretend`).
- **Not tested yet:** the real Firebase, and the lock (`firestore.rules`). The attacks to try on it are written down in
  `tests-rules/`, but running them needs Java, Google's `firebase-tools` and `@firebase/rules-unit-testing`, which aren't
  installed. **Don't put login online before the lock was tested**, here or on the real project with two test accounts.

## What we need

BETRAY has no server: it's only files on GitHub Pages. Login needs a place that keeps the users.
**My pick: Firebase** (from Google). It works with a site like ours, and a small game stays free.
(Supabase does the same, but a free project is paused after a week without players.)

| Login | Cost | Notes |
| --- | --- | --- |
| Google | free up to 50,000 players a month | one tap |
| Email and password | free up to 50,000 players a month | with a "check your email" message |
| Phone number (SMS code) | needs a bank card on the project; about $0.07 per SMS in India | strangers can make it send many SMS, so it needs limits |

## How it would work

1. **Act I is free, no login.** People should meet the game first. Then: "Log in to go on, and keep your progress."
2. The player picks Google, or email, or phone. Any one is enough.
3. Progress is saved to the account, so it follows them to another phone.
4. **The owner's list:** name, email or phone, joined on, last played, acts won, tries. A private page that opens only
   for the owner's account. The database itself refuses everyone else.

## What must be right, because it's real people's data

- Say what we keep and why, before they log in, and ask for a yes.
- A DELETE MY ACCOUNT button that really deletes.
- Passwords are kept by Firebase. Nobody can see them, not the owner either.
- Children: many countries want a parent's yes. Ask the age, and let the young ones play without an account.
- No emails or phone numbers in the public code, ever.

## Who does what

**The owner (about four steps in the Firebase website):**
1. Create a project at console.firebase.google.com.
2. In Authentication, switch on Google and Email (and Phone, with a card, if wanted).
3. Create a Firestore database.
4. Add a web app and copy the settings it shows. (These settings may be public. They aren't a password.)

**Then I build:** the login card, saving progress, the privacy words, delete, the owner's page and the rules that lock it,
with tests against a pretend Firebase on this computer first.
