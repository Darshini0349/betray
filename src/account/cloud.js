// The only file that talks to Firebase. It loads only when somebody logs in (or did before on this device).

import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  createUserWithEmailAndPassword,
  deleteUser,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  RecaptchaVerifier,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
} from 'firebase/firestore/lite';

export function createCloud({ config }) {
  const fire = initializeApp(config);
  const auth = initializeAuth(fire, {
    persistence: [indexedDBLocalPersistence, browserLocalPersistence], // stay logged in on this device
    popupRedirectResolver: browserPopupRedirectResolver,
  });
  const db = getFirestore(fire);
  auth.useDeviceLanguage(); // the language of Google's emails and messages

  const page = (uid) => doc(db, 'players', uid);
  let verifier = null;
  let sent = null; // the phone login waiting for its code

  // Who is logged in. Email and phone come from the login itself, never from what somebody typed:
  // the database compares them with the login and refuses anything else.
  async function person(user = auth.currentUser) {
    if (!user) return null;
    const { claims } = await user.getIdTokenResult();
    return {
      uid: user.uid,
      name: user.displayName ?? '',
      email: claims.email ?? null,
      phone: claims.phone_number ?? null,
      checked: Boolean(claims.email_verified),
      way: claims.firebase?.sign_in_provider ?? '',
      loggedInAt: Date.parse(user.metadata.lastSignInTime) || 0,
    };
  }

  function dropVerifier() {
    try {
      verifier?.clear();
    } catch {
      /* it was never drawn */
    }
    verifier = null;
  }

  return {
    // Still logged in from last time? Also notices that the email was checked meanwhile.
    async current() {
      await auth.authStateReady();
      const user = auth.currentUser;
      if (!user) return null;
      if (user.email && !user.emailVerified) {
        try {
          await user.reload();
          if (user.emailVerified) await user.getIdToken(true);
        } catch (e) {
          if (e.code !== 'auth/network-request-failed') throw e;
        }
      }
      return person();
    },

    // Must be called straight from a click, or the browser blocks the window.
    async google() {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      return person((await signInWithPopup(auth, provider)).user);
    },
    async emailNew({ name, email, password }) {
      const { user } = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(user, { displayName: name });
      sendEmailVerification(user).catch(() => {}); // "SEND AGAIN" is on the account card
      return person(user);
    },
    async emailIn({ email, password }) {
      return person((await signInWithEmailAndPassword(auth, email, password)).user);
    },
    forgot: (email) => sendPasswordResetEmail(auth, email),
    checkAgain: () => sendEmailVerification(auth.currentUser),

    async sendCode(phone, holder) {
      dropVerifier();
      verifier = new RecaptchaVerifier(auth, holder, { size: 'invisible' });
      try {
        sent = await signInWithPhoneNumber(auth, phone, verifier);
      } finally {
        dropVerifier(); // each message needs a new check
      }
    },
    async confirmCode({ code, name }) {
      const { user } = await sent.confirm(code);
      if (name && !user.displayName) await updateProfile(user, { displayName: name });
      return person(user);
    },

    logOut: () => signOut(auth),
    removeLogin: () => deleteUser(auth.currentUser),

    async load(uid) {
      const snap = await getDoc(page(uid));
      return snap.exists() ? snap.data() : null;
    },
    create: (uid, data) => setDoc(page(uid), { ...data, joined: serverTimestamp(), agreed: serverTimestamp(), seen: serverTimestamp() }),
    update: (uid, data) => updateDoc(page(uid), { ...data, seen: serverTimestamp() }),
    remove: (uid) => deleteDoc(page(uid)),

    // The owner's page (src/owner). The database refuses these for everybody else.
    async isOwner(uid) {
      return (await getDoc(doc(db, 'owners', uid))).exists();
    },
    async players({ after = null, size = 200 } = {}) {
      const parts = [collection(db, 'players'), orderBy('joined', 'desc'), ...(after ? [startAfter(after)] : []), limit(size)];
      const snap = await getDocs(query(...parts));
      return { list: snap.docs.map((d) => ({ id: d.id, ...d.data() })), next: snap.docs.length === size ? snap.docs.at(-1) : null };
    },
  };
}
