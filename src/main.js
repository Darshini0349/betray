// Bundled fonts (only the weights we use, Latin only).
import '@fontsource/cinzel/latin-700.css';
import '@fontsource/cinzel/latin-900.css';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import './style.css';
import { applyThemeToCss } from './theme.js';
import { createApp } from './ui/app.js';
import { getAct } from './show/acts.js';
import { watchInstall } from './ui/install.js';
import { invitedTo } from './duel/session.js';
import { watchUpdates } from './ui/update.js';
import { BUILT } from './ui/version.js';

applyThemeToCss();
watchInstall(); // before anything else: the browser offers its install window only once

const game = createApp({
  canvas: document.getElementById('stage'),
  uiRoot: document.getElementById('ui'),
});
game.start();

// Canvas text doesn't trigger font downloads by itself: ask for the faces now so the
// first frames already use them (the canvas redraws every frame, so they swap in).
document.fonts?.load(`700 32px Cinzel`);
document.fonts?.load(`900 32px Cinzel`);
document.fonts?.load(`600 16px Inter`);
document.fonts?.load(`700 16px Inter`);

// A friend's link pasted into a game that's already open.
window.addEventListener('hashchange', () => invitedTo() && game.app.go('title'));

// Handy for poking at the game from the browser console.
window.__betray = game.app;

// The finished build updates itself, and keeps a copy of itself so it also opens without internet (pwa/).
if (import.meta.env.PROD) watchUpdates(game.app, BUILT);
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(new URL('sw.js', document.baseURI)).catch(() => {}); // the game works fine without it
  });
}

// Dev server only (never in the finished build): http://localhost:5530/?act=2 opens that act at once,
// ?boss=actor another boss of Act I (conductor, actor, twins), and ?day=20819 the daily challenge of a day.
if (import.meta.env.DEV) {
  const asked = new URLSearchParams(location.search);
  const act = getAct(Number(asked.get('act')));
  if (asked.get('day')) game.app.go('act', { act: 1, daily: Number(asked.get('day')) }, { instant: true });
  else if (asked.get('boss')) game.app.go('act', { act: 1, boss: asked.get('boss') }, { instant: true });
  else if (act) game.app.go('act', { act: act.id }, { instant: true });
}
