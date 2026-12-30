// ACCOUNT on the title: who you are, log out, or delete everything. And the button that opens it.

import { openDialog } from '../ui/dialog.js';
import { keepHtml } from './keep.js';
import { openLogin } from './loginCard.js';
import { sayError } from './people.js';

export function openAccount(app, { onClose } = {}) {
  const { account } = app;
  let busy = false;
  let next = null; // what opens after this card
  const dlg = openDialog(app.ui, {
    label: 'Your account',
    className: 'login account',
    html: '<div class="login-body"></div>',
    onKey(e, close) {
      if (e.code !== 'Escape' || busy) return;
      e.preventDefault();
      if (body.querySelector('[data-do="back"]')) draw();
      else close('esc');
    },
    onClose(reason) {
      if (next) next();
      else onClose?.(reason);
    },
  });
  const body = dlg.el.querySelector('.login-body');
  const $ = (q) => body.querySelector(q);
  const say = (words) => ($('.login-said').textContent = words);

  function draw() {
    const u = account.user;
    body.innerHTML = `
      <h2 class="sheet-title">YOUR ACCOUNT</h2>
      <p class="account-name"></p><p class="sheet-help account-id"></p>
      ${u?.email && !u.checked ? '<p class="sheet-help">Email not checked yet: open the link we sent you. <button class="login-link" type="button" data-do="check">Send again</button></p>' : ''}
      <p class="login-said" role="alert">${u ? '' : 'You are logged in, but there’s no internet right now. Your progress is safe on this device.'}</p>
      <button class="btn btn-primary" type="button" data-do="done">DONE</button>
      <button class="btn btn-secondary" type="button" data-do="out">LOG OUT</button>
      <div class="login-foot">
        <button class="login-link" type="button" data-do="keep">What is kept</button>
        <button class="login-link" type="button" data-do="ask">Delete my account</button>
      </div>`;
    $('.account-name').textContent = u?.name ?? '';
    $('.account-id').textContent = u?.email ?? u?.phone ?? '';
    $('[data-do="done"]').focus({ preventScroll: true });
  }

  function ask() {
    body.innerHTML = `
      <h2 class="sheet-title">DELETE IT?</h2>
      <p class="sheet-help">Your name, your email or phone, and all your progress will be deleted. This can’t be undone.</p>
      <p class="login-said" role="alert"></p>
      <button class="btn btn-primary" type="button" data-do="back">KEEP IT</button>
      <button class="btn btn-secondary" type="button" data-do="delete">YES, DELETE</button>`;
    $('[data-do="back"]').focus({ preventScroll: true });
  }

  async function work(fn, words) {
    if (busy) return;
    busy = true;
    say(words);
    for (const b of body.querySelectorAll('button')) b.disabled = true;
    try {
      await fn();
      busy = false;
      dlg.close('done');
    } catch (e) {
      busy = false;
      for (const b of body.querySelectorAll('button')) b.disabled = false;
      say(sayError(e) || 'Something went wrong. Try again.');
    }
  }

  const DO = {
    done: () => dlg.close('done'),
    back: draw,
    ask,
    out: () => work(() => account.logOut(), 'Saving your progress…'),
    check: async () => {
      try {
        await account.checkAgain();
        say('Sent. Look in your spam folder too.');
      } catch (e) {
        say(sayError(e));
      }
    },
    keep: () => {
      body.innerHTML = `<div class="keep">${keepHtml}</div><button class="btn btn-primary sheet-done" type="button" data-do="back">BACK</button>`;
      $('[data-do="back"]').focus({ preventScroll: true });
    },
    delete: () => {
      if (!account.mustLogInAgain) return work(() => account.remove(), 'Deleting…');
      const uid = app.save.data.uid;
      next = () =>
        openLogin(app, {
          again: true,
          onClose: (reason) => reason !== 'done' && onClose?.(reason),
          onDone: () => {
            const card = openAccount(app, { onClose });
            // another account than before: show whose it is, and let them decide again
            if (app.save.data.uid === uid) card.deleteNow();
          },
        });
      return dlg.close('again');
    },
  };
  body.addEventListener('click', (e) => {
    const what = e.target.closest('button')?.dataset.do;
    if (what) {
      app.audio.play('click');
      DO[what]();
    }
  });
  draw();
  dlg.deleteNow = () => {
    ask();
    return work(() => account.remove(), 'Deleting…');
  };
  return dlg;
}

// LOG IN / ACCOUNT, beside SETTINGS on the title. Only there once the owner has set up Firebase.
export function createAccountButton(app, root) {
  const { account } = app;
  if (!account.on) return { remove() {} };
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'btn-ghost account-btn';
  let card = null;
  const draw = () => (el.textContent = account.loggedIn ? 'ACCOUNT' : 'LOG IN');
  draw();
  const off = account.onChange(draw);
  el.addEventListener('click', () => {
    app.audio.play('click');
    card = (account.loggedIn ? openAccount : openLogin)(app, { onClose: () => (card = null) });
  });
  root.prepend(el);
  return {
    remove() {
      off();
      el.remove();
      card?.close();
    },
  };
}
