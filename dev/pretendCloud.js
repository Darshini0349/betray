// A pretend Firebase for the dev server: http://localhost:5530/?pretend and /owner.html?pretend
// Same functions as src/account/cloud.js, but everything stays in this browser. Nothing is sent
// anywhere, and the finished build doesn't contain it. It is NOT a test of firestore.rules.
//
//   phone code: 123456     the owner: owner@example.com (make that account in the game first)

const KEY = 'betray.pretend.cloud';
const DAY = 24 * 60 * 60 * 1000;
const fail = (code) => Promise.reject(Object.assign(new Error(code), { code }));
const wait = () => new Promise((done) => setTimeout(done, 250)); // like a real answer from far away

// A few made-up players for the owner's list. The third name tries to run code there, and must not.
const seed = () => {
  const p = (n, d, more) => ({ name: n, email: null, phone: null, checked: false, way: 'password', terms: 1, joined: Date.now() - d * DAY, seen: Date.now() - (d * DAY) / 2, act: 1, best: 0, close: 0, lies: 0, tries: 1, run: '{}', ...more });
  return {
    people: {},
    now: null,
    pages: {
      a: p('Pretend Asha', 0.01, { email: 'asha@example.com', checked: true, way: 'google.com', act: 4, best: 31, tries: 9 }),
      b: p('Pretend Ravi', 1, { phone: '+919876543210', way: 'phone', act: 2, best: 14, tries: 4 }),
      c: p('<img src=x onerror=alert(1)>', 3, { email: 'someone@example.com' }),
    },
  };
};

export function createCloud() {
  let d = JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? seed();
  let phone = null;
  const write = () => localStorage.setItem(KEY, JSON.stringify(d));
  const time = (t) => (t ? { toDate: () => new Date(t) } : t);
  const page = (id) => (d.pages[id] ? { ...d.pages[id], joined: time(d.pages[id].joined), seen: time(d.pages[id].seen) } : null);
  const person = () => (d.now && d.people[d.now] ? { ...d.people[d.now], password: undefined, uid: d.now } : null);
  const find = (key, v) => Object.keys(d.people).find((id) => d.people[id][key] === v);
  function enter(id, who) {
    d.people[id] = { name: '', email: null, phone: null, checked: false, ...d.people[id], ...who, loggedInAt: Date.now() };
    d.now = id;
    write();
    return person();
  }
  const fresh = () => `pretend-${Math.random().toString(36).slice(2, 10)}`;

  return {
    current: async () => person(),
    async google() {
      await wait();
      return enter(find('way', 'google.com') ?? fresh(), { name: 'Pretend Google', email: 'google@example.com', checked: true, way: 'google.com' });
    },
    async emailNew({ name, email, password }) {
      await wait();
      return find('email', email) ? fail('auth/email-already-in-use') : enter(fresh(), { name, email, password, way: 'password' });
    },
    async emailIn({ email, password }) {
      await wait();
      const id = find('email', email);
      return id && d.people[id].password === password ? enter(id, {}) : fail('auth/invalid-credential');
    },
    forgot: wait,
    checkAgain: wait,
    async sendCode(to) {
      await wait();
      phone = to;
    },
    async confirmCode({ code, name }) {
      await wait();
      if (code !== '123456') return fail('auth/invalid-verification-code');
      const id = find('phone', phone) ?? fresh();
      return enter(id, { name: d.people[id]?.name || name, phone, way: 'phone' });
    },
    async logOut() {
      d.now = null;
      write();
    },
    async removeLogin() {
      delete d.people[d.now];
      d.now = null;
      write();
    },
    async load(id) {
      await wait();
      return page(id);
    },
    async create(id, data) {
      d.pages[id] = { ...data, joined: Date.now(), seen: Date.now() };
      write();
    },
    async update(id, data) {
      if (!d.pages[id]) return fail('permission-denied');
      d.pages[id] = { ...d.pages[id], ...data, seen: Date.now() };
      write();
    },
    async remove(id) {
      delete d.pages[id];
      write();
    },
    isOwner: async (id) => d.people[id]?.email === 'owner@example.com',
    async players() {
      await wait();
      return { list: Object.keys(d.pages).map((id) => ({ id, ...page(id) })).sort((a, b) => b.joined.toDate() - a.joined.toDate()), next: null };
    },
  };
}
