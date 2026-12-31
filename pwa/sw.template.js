// The offline helper (a "service worker"). The build fills in the two values below and writes
// this file next to the game as sw.js: see pwa/offline.js.
//
// - On the first visit it keeps a copy of the game, so the app also opens without internet.
// - With internet, the page itself always comes fresh: a new version shows at the next start.
//   'no-cache' asks the site every time. Without it the browser may keep the old page for 10 minutes.
// - A new version's copy replaces the old one only when no window still uses the old one.

const VERSION = '__VERSION__';
const FILES = __FILES__;
const CACHE = `betray-${VERSION}`;
const PAGE = new URL('./', self.registration.scope).href;

self.addEventListener('install', (event) => {
  // 'reload' skips the browser's own cache, so old and new files never mix
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) => Promise.all(names.filter((n) => n.startsWith('betray-') && n !== CACHE).map((n) => caches.delete(n)))),
  );
});

// The page: from the internet, or the copy if there's no internet (or it takes over 4 seconds).
async function page(request) {
  const copy = await caches.match(PAGE, { ignoreVary: true });
  if (!copy) return fetch(request);
  const late = new Promise((done) => setTimeout(done, 4000, copy));
  const fresh = fetch(request.url, { cache: 'no-cache' }).then((r) => (r.ok && !r.redirected ? r : copy), () => copy);
  return Promise.race([fresh, late]);
}

// Everything else: the code, styles and fonts have their version in their name, so a copy is never old.
async function file(request) {
  return (await caches.match(request, { ignoreVary: true })) ?? fetch(request);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(PAGE)) return;
  if (new URL(request.url).pathname.endsWith('/owner.html')) return; // the owner's page always comes from the internet
  event.respondWith(request.mode === 'navigate' ? page(request) : file(request));
});
