// PLAY A FRIEND on the title: a card with a link to send. It waits, and starts when your friend is there.
// Your friend opens the link and sees the other card: one button, PLAY.
// Nothing goes to the internet before one of these buttons is pressed.

import { openDialog } from '../ui/dialog.js';
import { share } from '../ui/share.js';
import { DUEL } from './rules.js';
import { clearInvite, createSession, duelLink, DUEL_WORDS, forget, newRoom } from './session.js';

const HOW = `
  <ol class="duel-how">
    <li><b aria-hidden="true">1</b><span>You both pick a spot in secret.</span></li>
    <li><b aria-hidden="true">2</b><span>Same spot: the Hand hits, ${DUEL.hit} points. If not, the Runner gets away, ${DUEL.away} point.</span></li>
    <li><b aria-hidden="true">3</b><span>One spot is gold. Get away from there: ${DUEL.gold} points. Dare it, or bluff?</span></li>
  </ol>`;

// What to tell the player while they wait.
export function waitWords(session, seconds = 0) {
  if (session.match.state.old) return 'One of you has an old copy of the game. Both: close the page and open it again.';
  if (session.state === 'offline') return 'No connection. Check your internet. It keeps trying…';
  if (session.state === 'busy') return 'Two players are already using this link. Ask your friend for a new one.';
  if (session.state === 'open') return 'Your friend is here!';
  if (session.troubles >= 2) return 'You found each other, but your networks block the game. Try the same Wi-Fi, or switch to mobile data.';
  if (session.side === 'host') return 'Waiting for your friend… Keep this page open.';
  return seconds > 9 ? 'Your friend’s game isn’t open right now. Ask them to go back to it.' : 'Looking for your friend…';
}

function openCard(app, { html, label, onClose }) {
  let session = null;
  let going = false;
  let seconds = 0;
  const dlg = openDialog(app.ui, {
    label,
    className: 'duel',
    closeOnBackdrop: false, // a slip of the finger must not close the game you're waiting for
    html,
    onKey(e, close) {
      if (e.code !== 'Escape') return;
      e.preventDefault();
      close('esc');
    },
    onClose() {
      clearInterval(timer);
      if (!going) {
        session?.close();
        forget();
        clearInvite();
      }
      onClose?.();
    },
  });
  const wait = dlg.el.querySelector('.duel-wait');
  function look() {
    if (!session) return;
    const words = waitWords(session, seconds);
    if (wait.textContent !== words) wait.textContent = words;
    if (going || !session.playable) return;
    going = true;
    session.onChange = null;
    app.audio.play('close', { pot: 3 });
    app.go('duel', { session });
  }
  const timer = setInterval(() => {
    seconds += 1;
    look();
  }, 1000);
  dlg.el.querySelector('[data-go="close"]').addEventListener('click', () => {
    app.audio.play('click');
    dlg.close('done');
  });
  return {
    dlg,
    start(room) {
      session = createSession(room);
      session.onChange = look;
      seconds = 0;
      look();
      return session;
    },
  };
}

export function openLobby(app, { room = newRoom(), onClose } = {}) {
  const link = duelLink(room.code);
  const { dlg, start } = openCard(app, {
    label: 'Play a friend',
    onClose,
    html: `
      <h2 class="sheet-title">PLAY A FRIEND</h2>
      <p class="sheet-help">Send this link. When your friend opens it, you play each other.</p>
      <button class="btn btn-primary duel-send" type="button">SEND THE LINK</button>
      <textarea class="share-words duel-link" rows="2" readonly aria-label="The link for your friend"></textarea>
      <p class="duel-wait" role="status"></p>
      ${HOW}
      <button class="btn btn-secondary" type="button" data-go="close">CANCEL</button>`,
  });
  const box = dlg.el.querySelector('.duel-link');
  box.value = link;
  box.addEventListener('focus', () => box.select());
  const send = dlg.el.querySelector('.duel-send');
  let back = 0;
  send.addEventListener('click', async () => {
    app.audio.play('click');
    const result = await share({ text: DUEL_WORDS, url: link }, { touch: matchMedia('(pointer: coarse)').matches });
    if (!send.isConnected) return;
    if (result === 'failed') box.focus(); // it's marked now: copy it by hand
    if (result !== 'copied') return;
    send.textContent = 'COPIED! PASTE IT IN A CHAT';
    clearTimeout(back);
    back = setTimeout(() => (send.textContent = 'SEND THE LINK'), 2500);
  });
  send.focus({ preventScroll: true });
  start({ side: 'host', ...room });
  return dlg;
}

export function openJoin(app, { code, onClose } = {}) {
  const { dlg, start } = openCard(app, {
    label: 'Your friend wants to play',
    onClose,
    html: `
      <p class="sheet-kicker">BETRAY</p>
      <h2 class="sheet-title">YOUR FRIEND WANTS TO PLAY</h2>
      ${HOW}
      <button class="btn btn-primary duel-send" type="button">PLAY</button>
      <p class="duel-wait" role="status"></p>
      <button class="btn btn-secondary" type="button" data-go="close">NOT NOW</button>`,
  });
  const play = dlg.el.querySelector('.duel-send');
  play.addEventListener('click', () => {
    app.audio.play('click');
    play.hidden = true;
    dlg.el.querySelector('[data-go="close"]').textContent = 'CANCEL';
    dlg.el.focus({ preventScroll: true });
    start({ side: 'guest', code });
  });
  play.focus({ preventScroll: true });
  return dlg;
}
