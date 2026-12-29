// Install BETRAY as an app: its own icon and window, and it opens without internet.
//
// Chrome, Edge and most Android browsers hand us an install window to show. Safari and Firefox
// don't, so there the button explains where the browser keeps it.

import { openDialog } from './dialog.js';

// How this browser installs an app: 'none' (we're already in the app), 'ask' (we can show the
// browser's own window), or which steps to show: 'iphone', 'mac', 'android', 'computer'.
export function installWay({ inApp = false, canAsk = false, ua = '', touchPoints = 0 } = {}) {
  if (inApp) return 'none';
  if (canAsk) return 'ask';
  if (/iPhone|iPad|iPod/.test(ua)) return 'iphone';
  if (/Macintosh/.test(ua) && touchPoints > 1) return 'iphone'; // an iPad calls itself a Mac
  if (/Android/.test(ua)) return 'android';
  if (/Macintosh/.test(ua) && /Version\/[\d.]+.* Safari\//.test(ua)) return 'mac';
  return 'computer';
}

// `own`: this app keeps its own save, so it can't see the progress made in the browser.
export const INSTALL_STEPS = {
  iphone: { steps: ['Tap Share. Can’t see it? Tap ⋯ first.', 'Scroll down. Tap “Add to Home Screen”.', 'Tap “Add”.'], own: true },
  mac: { steps: ['Open the File menu.', 'Click “Add to Dock”.', 'Click “Add”.'], own: true },
  android: { steps: ['Open the browser menu (⋮).', 'Tap “Install app” or “Add to Home screen”.'], help: 'Can’t find it? Open this page in Chrome.' },
  computer: { steps: ['Open this page in Chrome or Edge.', 'Click the install icon in the address bar.'], help: 'No icon there? Then it may be installed already.' },
};

const OWN_SAVE = 'The app keeps its own progress. It starts at Act I.';

let ask = null; // the browser's install window, if it gave us one
let installed = false;
const listeners = new Set();
const tell = () => listeners.forEach((fn) => fn());

// Call once, as early as possible: the browser offers its window only once, soon after loading.
export function watchInstall(win = window) {
  win.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // no banner over the game: our button shows it
    ask = e;
    installed = false;
    tell();
  });
  win.addEventListener('appinstalled', () => {
    ask = null;
    installed = true;
    tell();
  });
}

const inApp = () => navigator.standalone === true || ['standalone', 'fullscreen', 'minimal-ui'].some((m) => matchMedia(`(display-mode: ${m})`).matches);

export function currentWay() {
  return installWay({ inApp: installed || inApp(), canAsk: Boolean(ask), ua: navigator.userAgent, touchPoints: navigator.maxTouchPoints });
}

export function createInstallButton(app) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'btn-ghost corner-btn install-btn';
  el.textContent = 'INSTALL APP';
  const refresh = () => (el.hidden = currentWay() === 'none');
  refresh();
  listeners.add(refresh);

  el.addEventListener('click', () => {
    app.audio.play('click');
    const way = currentWay();
    if (way !== 'ask') {
      if (way !== 'none') openInstallHelp(app, way);
      return;
    }
    const e = ask;
    ask = null; // it works only once; after a "no", the button shows the steps instead
    Promise.resolve(e.prompt()).catch(() => openInstallHelp(app, currentWay()));
  });
  app.ui.appendChild(el);

  return {
    el,
    remove() {
      listeners.delete(refresh);
      el.remove();
    },
  };
}

export function openInstallHelp(app, way) {
  const { steps, help, own } = INSTALL_STEPS[way];
  const dlg = openDialog(app.ui, {
    label: 'Install BETRAY as an app',
    className: 'install',
    html: `
      <h2 class="sheet-title">INSTALL</h2>
      <ol class="install-steps">${steps.map((s, i) => `<li><b aria-hidden="true">${i + 1}</b><span>${s}</span></li>`).join('')}</ol>
      <p class="sheet-help">${own ? OWN_SAVE : help}</p>
      <button class="btn btn-primary sheet-done" type="button">OK</button>`,
    onKey(e, close) {
      if (e.code === 'Escape') {
        e.preventDefault();
        close('esc');
      }
    },
  });
  const ok = dlg.el.querySelector('.sheet-done');
  ok.addEventListener('click', () => dlg.close('done'));
  ok.focus({ preventScroll: true });
  return dlg;
}
