// Title: the mask fills the stage and its eyes follow your pointer. One button: PLAY.
// Enter or Space also plays. Under it: PLAY A FRIEND and INVITE FRIENDS. After Act I, PLAY shows the three acts first.
// When you stop moving, it narrows its eyes and keeps watching.

import { createTheatre } from '../render/theatre.js';
import { drawMask } from '../render/mask.js';
import { drawTitleCard } from '../render/hud.js';
import { theme, paletteFor } from '../theme.js';
import { getAct } from '../show/acts.js';
import { openActs } from '../show/actsCard.js';
import { createInviteButton } from '../show/invite.js';
import { openJoin, openLobby } from '../duel/lobbyCard.js';
import { canPlayFriends, invitedTo, keptRoom } from '../duel/session.js';
import { readRun } from '../show/run.js';
import { openSettings } from './settings.js';
import { createInstallButton } from './install.js';
import { createAccountButton } from '../account/accountCard.js';
import { openLogin } from '../account/loginCard.js';

const clamp = (v, lo = -1, hi = 1) => Math.max(lo, Math.min(hi, v));
const smooth = (cur, target, dt, speed) => cur + (target - cur) * (1 - Math.exp(-dt * speed));

// Stacked top to bottom: mask, title, kicker, PLAY. The mask shrinks if the screen is short
// (a phone held sideways) so the button always fits.
// rows: how many lines of small buttons go under PLAY (side by side on a phone held sideways).
export function titleLayout(w, h, { rows = 1 } = {}) {
  const tall = h > w * 1.15;
  const beside = rows > 1 && !tall && h < 520;
  const titleSize = tall ? Math.min(w * 0.17, 72) : clamp(h * 0.1, 40, 104);
  const t1 = titleSize * 0.45; // mask bottom -> title centre
  const t2 = titleSize * 0.88; // title -> kicker
  const t3 = Math.max(52, h * 0.075); // kicker -> PLAY centre
  const t4 = 30 + 64 + (rows > 1 && !beside ? 52 : 0); // half the button + the small buttons
  const top = tall ? Math.min(48, h * 0.065) : Math.max(44, h * 0.065);
  const room = h - top - (t1 + t2 + t3 + t4);
  const r = Math.max(30, Math.min(tall ? Math.min(h * 0.27, w * 0.5) : Math.min(h * 0.3, w * 0.3), room / 2));
  const preferred = tall ? h * 0.33 : h * 0.37; // where it sits when there's room
  const cy = Math.max(top + r, Math.min(preferred, h - (t1 + t2 + t3 + t4) - r));
  const titleY = cy + r + t1;
  const kickerY = titleY + t2;
  const playY = kickerY + t3;
  const step = tall ? 56 : 64;
  const floorY = kickerY + 26;
  return {
    w,
    h,
    tall,
    mask: { cx: w / 2, cy, r },
    arena: { cx: w / 2, cy: floorY + step * 1.55, step },
    beamHalf: r * 1.5,
    title: { y: titleY, size: titleSize, kicker: tall ? 12 : 14 },
    play: { y: playY },
    under: { y: playY + 44, beside },
  };
}

// login: the act that waits for a login (app.go sends the player here first)
export function createTitleScreen(app, { login = 0 } = {}) {
  const P = paletteFor(getAct(1));
  const F = theme.font;
  const theatre = createTheatre(P, { reducedMotion: app.reducedMotion });

  const el = document.createElement('div');
  el.className = 'title-ui';
  el.innerHTML = '<h1 class="sr-only">BETRAY</h1><button class="btn btn-play" type="button">PLAY</button>';
  const play = el.querySelector('button');
  app.ui.appendChild(el);
  const corner = document.createElement('div');
  corner.className = 'corner-row';
  const gear = document.createElement('button');
  gear.type = 'button';
  gear.className = 'btn-ghost';
  gear.textContent = 'SETTINGS';
  gear.addEventListener('click', () => {
    app.audio.play('click');
    openSettings(app);
  });
  corner.appendChild(gear);
  app.ui.appendChild(corner);
  const accountBtn = createAccountButton(app, corner);
  const install = createInstallButton(app);
  const invite = createInviteButton(app);
  const duel = document.createElement('button');
  duel.type = 'button';
  duel.className = 'btn-ghost corner-btn share-btn under invite-btn duel-btn';
  duel.textContent = 'PLAY A FRIEND';
  duel.addEventListener('click', () => {
    app.audio.play('click');
    if (!card) card = openLobby(app, { onClose: () => (card = null) });
  });
  const friends = canPlayFriends();
  if (friends) app.ui.insertBefore(duel, invite.el);
  play.focus({ preventScroll: true });

  const pose = { gazeX: 0, gazeY: 0, squint: 0.2, smirk: 0 };
  const pointer = { x: null, y: null, still: 9 };
  let tempted = false; // pointer over / focus on PLAY
  let time = 0;

  const go = () => {
    app.audio.play('click');
    if (card) return;
    if (readRun(app.save.data).act === 1) app.go('act', { act: 1 });
    else card = openActs(app, { onClose: () => (card = null) });
  };
  let card = null;
  play.addEventListener('click', go);
  const invited = invitedTo();
  const kept = friends && keptRoom();
  if (invited) card = openJoin(app, { code: invited, onClose: () => (card = null) });
  else if (kept) card = openLobby(app, { room: kept, onClose: () => (card = null) }); // the phone reloaded the page
  else if (login) {
    card = openLogin(app, { act: login, onDone: () => app.go('act', { act: login }), onClose: () => (card = null) });
  }
  for (const [ev, v] of [
    ['pointerenter', true],
    ['pointerleave', false],
    ['focus', true],
    ['blur', false],
  ]) {
    play.addEventListener(ev, () => (tempted = v));
  }
  const onMove = (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.still = 0;
  };
  const onKey = (e) => {
    if (e.target instanceof Element && e.target.closest('button, input')) return; // a focused button handles its own keys
    if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      go();
    }
  };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerdown', onMove);
  window.addEventListener('keydown', onKey);

  const layout = () => titleLayout(app.stage.width, app.stage.height, { rows: friends ? 2 : 1 });
  let placed = '';
  function place(L) {
    const key = `${L.w}x${L.h}`;
    if (key === placed) return;
    placed = key;
    el.style.top = `${L.play.y}px`;
    const { y, beside } = L.under;
    duel.style.top = `${y}px`;
    invite.el.style.top = `${friends && !beside ? y + 52 : y}px`;
    duel.style.left = beside ? 'calc(50% - 121px)' : '';
    invite.el.style.left = beside ? 'calc(50% + 121px)' : '';
  }

  return {
    update(dt) {
      time += dt;
      pointer.still += dt;
      theatre.update(dt);
      const L = layout();
      const m = L.mask;
      let gx = 0;
      let gy = 0;
      if (pointer.x !== null && pointer.still < 4) {
        gx = clamp((pointer.x - m.cx) / (L.w * 0.3));
        gy = clamp((pointer.y - m.cy) / (L.h * 0.3));
      } else if (!app.reducedMotion()) {
        gx = Math.sin(time * 0.5) * 0.55; // nobody there: it looks around the room
        gy = Math.sin(time * 0.37) * 0.25;
      }
      pose.gazeX = smooth(pose.gazeX, gx, dt, 10);
      pose.gazeY = smooth(pose.gazeY, gy, dt, 10);
      const watching = pointer.x !== null && pointer.still > 1.5;
      pose.squint = smooth(pose.squint, tempted ? 0.75 : watching ? 0.55 : 0.15, dt, 4);
      pose.smirk = smooth(pose.smirk, tempted ? 1 : 0, dt, 10);
    },
    draw(ctx) {
      const L = layout();
      place(L);
      const dpr = app.stage.dpr;
      theatre.drawBack(ctx, L, dpr);
      theatre.drawMaskShadow(ctx, L, 1);
      drawMask(
        ctx,
        L.mask,
        { ...pose, tilt: pose.gazeX * 0.05, nod: pose.gazeY * 0.02, tallies: false },
        P,
      );
      theatre.drawDust(ctx, L, time);
      theatre.drawFront(ctx, L, dpr);
      drawTitleCard(
        ctx,
        {
          x: L.w / 2,
          y: L.title.y,
          kicker: 'IT LEARNS YOU · LIE TO IT',
          title: 'BETRAY',
          size: L.title.size,
          kickerSize: L.title.kicker,
          color: P.bone,
          maxWidth: theatre.innerWidth(L) - 32,
        },
        P,
        F,
      );
    },
    debug: () => ({ pose: { ...pose } }),
    exit() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onMove);
      window.removeEventListener('keydown', onKey);
      el.remove();
      corner.remove();
      accountBtn.remove();
      install.remove();
      invite.remove();
      duel.remove();
      card?.close();
    },
  };
}
