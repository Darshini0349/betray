// Attacks on the database, against Firebase's own test version of it. Not run yet, and not part of `npm test`:
// it needs Java 25 and two packages that aren't installed here (firebase-tools, @firebase/rules-unit-testing).
// With those: npx firebase emulators:exec --only firestore --project demo-betray "npx vitest run --dir tests-rules --config tests-rules/vitest.config.js"

import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, Timestamp, updateDoc } from 'firebase/firestore';
import { freshRun } from '../src/show/run.js';
import { progress, RUN_MAX } from '../src/account/people.js';

let env;
beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-betray', firestore: { host: '127.0.0.1', port: 5541, rules: readFileSync('firestore.rules', 'utf8') } });
});
afterAll(() => env?.cleanup());

const google = { email: 'ann@example.com', email_verified: true, firebase: { sign_in_provider: 'google.com' } };
const byPhone = { phone_number: '+919876543210', firebase: { sign_in_provider: 'phone' } };
const as = (uid, token) => env.authenticatedContext(uid, token).firestore();
const nobody = () => env.unauthenticatedContext().firestore();
const page = (more = {}) => ({
  name: 'Ann', email: 'ann@example.com', phone: null, checked: true, way: 'google.com', terms: 1,
  joined: serverTimestamp(), agreed: serverTimestamp(), seen: serverTimestamp(), ...progress(freshRun()), ...more,
});
const p = (db, id) => doc(db, 'players', id);

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    await setDoc(doc(c.firestore(), 'owners', 'boss'), { yes: true });
    await setDoc(p(c.firestore(), 'bob'), page({ name: 'Bob', email: 'bob@example.com' }));
  });
});

describe('a player', () => {
  it('can make, read, change and delete their own page', async () => {
    const db = as('ann', google);
    await assertSucceeds(getDoc(p(db, 'ann'))); // not there yet: the game asks first
    await assertSucceeds(setDoc(p(db, 'ann'), page()));
    await assertSucceeds(getDoc(p(db, 'ann')));
    await assertSucceeds(updateDoc(p(db, 'ann'), { ...progress({ ...freshRun(), act: 3, best: 20 }), seen: serverTimestamp() }));
    await assertSucceeds(deleteDoc(p(db, 'ann')));
  });
  it('can do it with a phone number, or an email that isn’t checked yet', async () => {
    await assertSucceeds(setDoc(p(as('cy', byPhone), 'cy'), page({ email: null, phone: '+919876543210', checked: false, way: 'phone' })));
    const token = { email: 'di@example.com', email_verified: false, firebase: { sign_in_provider: 'password' } };
    await assertSucceeds(setDoc(p(as('di', token), 'di'), page({ email: 'di@example.com', checked: false, way: 'password' })));
  });
  it('can’t read, change, delete or make anybody else’s page', async () => {
    const db = as('ann', google);
    await assertFails(getDoc(p(db, 'bob')));
    await assertFails(updateDoc(p(db, 'bob'), { name: 'Hacked', seen: serverTimestamp() }));
    await assertFails(deleteDoc(p(db, 'bob')));
    await assertFails(setDoc(p(db, 'zed'), page()));
  });
  it('can’t see the list of players', async () => {
    const db = as('ann', google);
    await assertFails(getDocs(collection(db, 'players')));
    await assertFails(getDocs(query(collection(db, 'players'), limit(1))));
  });
  it('can’t make themselves the owner', async () => {
    const db = as('ann', google);
    await assertFails(setDoc(doc(db, 'owners', 'ann'), { yes: true }));
    await assertFails(getDoc(doc(db, 'owners', 'boss')));
    await assertFails(deleteDoc(doc(db, 'owners', 'boss')));
    await assertFails(getDocs(collection(db, 'owners')));
    await assertSucceeds(getDoc(doc(db, 'owners', 'ann'))); // only "am I the owner?"
  });
  it('can’t use the rest of the database', async () => {
    await assertFails(setDoc(doc(as('ann', google), 'other', 'x'), { a: 1 }));
    await assertFails(setDoc(doc(as('ann', google), 'players', 'ann', 'more', 'x'), { a: 1 }));
  });
});

describe('false or strange data is refused', () => {
  const bad = {
    'another email': { email: 'boss@example.com' },
    'a phone they don’t have': { phone: '+911111111111' },
    'another way to log in': { way: 'phone' },
    'an unknown field': { admin: true },
    'an empty name': { name: '' },
    'a huge name': { name: 'x'.repeat(41) },
    'a name that isn’t text': { name: { a: 1 } },
    'a huge save': { run: 'x'.repeat(RUN_MAX + 1) },
    'an act that doesn’t exist': { act: 5 },
    'a number that isn’t whole': { best: 1.5 },
    'a wrong day of joining': { joined: Timestamp.fromMillis(0) },
    'a wrong day of agreeing': { agreed: Timestamp.fromMillis(0) },
    'a wrong last visit': { seen: Timestamp.fromMillis(0) },
  };
  for (const [what, more] of Object.entries(bad)) {
    it(what, () => assertFails(setDoc(p(as('ann', google), 'ann'), page(more))));
  }
  it('an email marked as checked when it isn’t', () => assertFails(setDoc(p(as('ann', { ...google, email_verified: false }), 'ann'), page())));
  it('a missing field', async () => {
    const { terms, ...rest } = page();
    await assertFails(setDoc(p(as('ann', google), 'ann'), rest));
  });
  it('changing the day of joining later', async () => {
    const db = as('ann', google);
    await setDoc(p(db, 'ann'), page());
    await assertFails(updateDoc(p(db, 'ann'), { joined: serverTimestamp(), seen: serverTimestamp() }));
  });
});

describe('the owner and strangers', () => {
  it('the owner can read everybody, but change nobody', async () => {
    const db = as('boss', { ...google, email: 'boss@example.com' });
    await assertSucceeds(getDocs(query(collection(db, 'players'), orderBy('joined', 'desc'), limit(200))));
    await assertSucceeds(getDoc(p(db, 'bob')));
    await assertFails(updateDoc(p(db, 'bob'), { name: 'New', seen: serverTimestamp() }));
    await assertFails(deleteDoc(p(db, 'bob')));
  });
  it('somebody who isn’t logged in can do nothing', async () => {
    await assertFails(getDoc(p(nobody(), 'bob')));
    await assertFails(getDocs(collection(nobody(), 'players')));
    await assertFails(setDoc(p(nobody(), 'x'), page()));
    await assertFails(getDoc(doc(nobody(), 'owners', 'boss')));
  });
});
