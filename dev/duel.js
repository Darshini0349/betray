// Dev only: plays the duel between two windows of this browser and takes pictures.
//   const T = await import('/dev/duel.js'); const D = T.createDuelDriver(window.__betray);
//   D.host() -> the code        D.join(code)        D.run(seconds, bot)
import { createDriver } from './drive.js';
import { SPOTS } from '../src/duel/rules.js';

export function createDuelDriver(A) {
  const D = createDriver(A);
  const nap = (ms) => new Promise((r) => setTimeout(r, ms));
  const click = (words) => [...document.querySelectorAll('button')].find((b) => b.textContent === words)?.click();
  const dbg = () => A.screen.debug();
  const until = async (ok, ms = 8000) => {
    for (const t = performance.now(); performance.now() - t < ms && !ok(); ) {
      A.step(1 / 30);
      await nap(15);
    }
    return Boolean(ok());
  };
  return {
    D,
    click,
    dbg,
    until,
    host() {
      A.save.set({ noAccount: true });
      click('PLAY A FRIEND');
      return document.querySelector('.duel-link').value.split('#play-')[1];
    },
    join() {
      A.save.set({ noAccount: true });
      document.querySelector('.duel-send').click();
    },
    playing: () => until(() => A.screenName === 'duel'),
    // Real seconds, so that both windows go on together. pick(state) -> a spot or null.
    async run(seconds, pick = () => SPOTS[Math.floor(Math.random() * 4)], stop = () => false) {
      const t0 = performance.now();
      let last = t0;
      while (performance.now() - t0 < seconds * 1000 && !stop(dbg())) {
        const now = performance.now();
        for (let k = Math.min(12, Math.round((now - last) / 16.7)); k > 0; k--) A.skip(1 / 60);
        last = now;
        const s = dbg().state;
        if (s.phase === 'choose' && !s.mine && s.t > 0.15) {
          const dir = pick(s);
          if (dir) window.dispatchEvent(new KeyboardEvent('keydown', { code: { up: 'ArrowUp', left: 'ArrowLeft', right: 'ArrowRight', down: 'ArrowDown' }[dir], bubbles: true }));
        }
        await nap(12);
      }
      return dbg().state;
    },
  };
}
