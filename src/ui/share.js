// SHARE YOUR WIN, on the winning poster. Nothing leaves the game until the player presses it.
//   On a phone: the phone's own share window (WhatsApp, Messages ...).
//   On a computer: the words and the link are copied, and the button says so.
//   If neither works: a small card with the words, ready to copy by hand.

import { openDialog } from './dialog.js';

export const LABEL = 'SHARE YOUR WIN';

// "I betrayed THE COUNTER in 17 turns. Can you?"
export function shareText({ level, turns = 0, helped = false }) {
  const who = level.scenes ? 'MYSELF' : level.name.toUpperCase(); // Act X: the boss is you
  const how = [turns > 0 ? `in ${turns} ${turns === 1 ? 'turn' : 'turns'}` : '', helped ? 'with help' : ''].filter(Boolean).join(', ');
  return `I betrayed ${who}${how ? ` ${how}` : ''}. Can you?`;
}

// The game's public address, the same one index.html gives to search engines and chat apps.
// (Not the address bar: in the dev server that's localhost, which no friend can open.)
export const gameLink = () => document.querySelector('link[rel="canonical"]')?.href ?? new URL('./', document.baseURI).href;

// 'shared', 'copied', 'closed' (the player changed their mind) or 'failed'.
// `touch`: only phones and tablets get the share window; on a computer copying is quicker.
export async function share({ text, url }, { touch, nav = navigator } = {}) {
  if (touch && nav.share) {
    try {
      await nav.share({ title: 'BETRAY', text, url });
      return 'shared';
    } catch (e) {
      if (e?.name === 'AbortError') return 'closed';
    }
  }
  try {
    await nav.clipboard.writeText(`${text}\n${url}`);
    return 'copied';
  } catch {
    return 'failed'; // no permission, or not a secure address
  }
}

// Also the invite button (src/show/invite.js): other words, another place.
export function createShareButton(app, win, { label = LABEL, text = shareText(win), className = '', root = app.ui, title } = {}) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = `btn-ghost corner-btn share-btn ${className}`.trim();
  el.textContent = label;
  const said = document.createElement('p');
  said.className = 'sr-only';
  said.setAttribute('role', 'status');
  let timer = 0;
  let busy = false; // a second press while the share window is open does nothing

  el.addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    app.audio.play('click');
    const url = gameLink();
    const result = await share({ text, url }, { touch: matchMedia('(pointer: coarse)').matches });
    busy = false;
    if (!el.isConnected) return; // already back in the fight
    if (result === 'failed') openCopyCard(app, `${text}\n${url}`, title);
    if (result !== 'copied') return;
    el.textContent = 'COPIED!';
    said.textContent = 'Copied. Paste it in a chat.';
    clearTimeout(timer);
    timer = setTimeout(() => {
      el.textContent = label;
      said.textContent = '';
    }, 2500);
  });
  root.append(el, said);

  return {
    el,
    remove() {
      clearTimeout(timer);
      el.remove();
      said.remove();
    },
  };
}

export function openCopyCard(app, words, title = 'Share your win') {
  const dlg = openDialog(app.ui, {
    label: title,
    className: 'share',
    html: `
      <h2 class="sheet-title">SHARE</h2>
      <p class="sheet-help">Copy this and send it to a friend:</p>
      <textarea class="share-words" rows="4" readonly aria-label="Your words and the link"></textarea>
      <button class="btn btn-primary sheet-done" type="button">OK</button>`,
    onKey(e, close) {
      if (e.code === 'Escape') {
        e.preventDefault();
        close('esc');
      }
    },
  });
  const box = dlg.el.querySelector('textarea');
  box.value = words;
  dlg.el.querySelector('.sheet-done').addEventListener('click', () => dlg.close('done'));
  box.focus({ preventScroll: true });
  box.select();
  return dlg;
}
