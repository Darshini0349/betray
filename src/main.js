// Bundled fonts (only the weights we use, Latin only).
import '@fontsource/cinzel/latin-700.css';
import '@fontsource/cinzel/latin-900.css';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import './style.css';
import { applyThemeToCss } from './theme.js';
import { createApp } from './ui/app.js';
import { getLevel } from './levels/index.js';

applyThemeToCss();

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

// Handy for poking at the game from the browser console.
window.__betray = game.app;

// Dev server only (never in the finished build): http://localhost:5530/?act=4 opens that act at
// once, even if it's still locked on the map.
if (import.meta.env.DEV) {
  const act = getLevel(Number(new URLSearchParams(location.search).get('act')));
  if (act) game.app.go('fight', { level: act }, { instant: true });
}
