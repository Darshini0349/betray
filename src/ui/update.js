// Keeps the game up to date by itself. An installed app is often only put away, not closed, and then it
// would stay on the old version. So the game asks which version is online: at the start, and every time
// you come back to it. If there's a newer one it starts again, but only on the title, never in a fight.

const TRIED = 'betray.updated'; // the version we already started again for: once each, never in a circle

export const isNewer = (mine, online) => Date.parse(online) > Date.parse(mine); // anything odd: false

//   built    this version (src/ui/version.js)
//   ask      () -> the version that's online, as a promise (see pwa/offline.js: version.json)
//   free     () -> true when starting again disturbs nobody
//   restart  loads the page again
//   memory   sessionStorage. Without it we never start again by ourselves: it could go on forever.
export function createUpdater({ built, ask, free, restart, memory, now = Date.now, every = 20_000 }) {
  let ready = null; // a newer version that waits for a good moment
  let asked = -Infinity;

  function step() {
    if (!ready || !free()) return;
    try {
      memory.setItem(TRIED, ready);
    } catch {
      return;
    }
    ready = null;
    restart();
  }

  async function check() {
    if (ready || now() - asked < every) return;
    asked = now();
    try {
      const online = await ask();
      if (isNewer(built, online) && memory.getItem(TRIED) !== online) ready = online;
    } catch {
      /* no internet: keep playing this one */
    }
    step();
  }

  return { check, step };
}

export function watchUpdates(app, built) {
  let memory = null;
  try {
    memory = window.sessionStorage;
  } catch {
    /* blocked: then only a normal start brings the new version */
  }
  const updater = createUpdater({
    built,
    memory,
    ask: async () => (await (await fetch(new URL('version.json', document.baseURI), { cache: 'no-store' })).json()).built,
    free: () => app.screenName === 'title' && !app.changing && document.visibilityState === 'visible' && !document.querySelector('.modal-backdrop'),
    restart: () => location.reload(),
  });
  const back = () => document.visibilityState === 'visible' && updater.check();
  document.addEventListener('visibilitychange', back);
  window.addEventListener('pageshow', back);
  setInterval(updater.step, 1000); // a new version found during a fight waits for the title
  updater.check();
  return updater;
}
