// The login card: Google, email or phone. Any one is enough. Also shown before Act II (Act I is free).
//
//   openLogin(app, { act, again, onDone(user), onClose(reason) })
//   act: the act that waits behind it. again: log in once more before deleting the account.

import { openDialog } from '../ui/dialog.js';
import { MIN_AGE } from './config.js';
import { cleanEmail, cleanName, inChatApp, isEmail, PASSWORD_MIN, phoneNumber, sayError } from './people.js';
import { keepHtml } from './keep.js';

const G = `<svg class="g-logo" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M47 24.6c0-1.6-.2-3.1-.4-4.6H24v9h12.9c-.6 3-2.3 5.5-4.8 7.2l7.7 6C44.4 38 47 31.8 47 24.6z"/><path fill="#FBBC05" d="M10.5 28.6a14.5 14.5 0 0 1 0-9.2l-7.9-6.2a24 24 0 0 0 0 21.6l7.9-6.2z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.900 6.200C6.500 42.600 14.600 48 24 48z"/></svg>`;

export function openLogin(app, { act = 0, again = false, onDone, onClose } = {}) {
  const { account } = app;
  const { ways } = account;
  // what's typed stays while the card changes its face
  const st = { by: null, isNew: !again, code: false, agreed: again, name: '', email: '', phone: '' };
  let busy = false;
  let reachable = null; // null: still loading
  let gone = false;

  const dlg = openDialog(app.ui, {
    label: again ? 'Log in once more' : 'Log in',
    className: 'login',
    closeOnBackdrop: false, // a slip of the finger shouldn't lose what was typed
    html: '<div class="login-body"></div>',
    onKey(e, close) {
      if (e.code !== 'Escape' || busy) return;
      e.preventDefault();
      if (el.querySelector('.keep')) draw();
      else if (st.by) DO.ways();
      else close('esc');
    },
    onClose(reason) {
      gone = true;
      holder.remove();
      onClose?.(reason);
    },
  });
  const el = dlg.el;
  const body = el.querySelector('.login-body');
  const holder = document.createElement('div'); // Google's "are you a person" check for phone numbers lives here
  document.body.appendChild(holder);
  const $ = (q) => body.querySelector(q);

  const title = again ? 'ONCE MORE' : act > 1 ? 'LOG IN TO GO ON' : 'LOG IN';
  const why = again ? 'To delete your account, log in once more. So nobody else can do it.' : 'Your progress is kept, on any phone or computer.';

  const field = (id, label, attrs) => `<label class="field"><span>${label}</span><input id="login-${id}" ${attrs}></label>`;

  // First face: which way? Second face: type it in. Both fit on a small phone without scrolling.
  function choices() {
    const way = (by, words) => (ways[by] ? `<button class="btn btn-secondary" type="button" data-by="${by}">${words}</button>` : '');
    return `
      <p class="sheet-help">${why}</p>
      ${
        again
          ? ''
          : `<div class="login-yes"><input id="login-yes" type="checkbox" ${st.agreed ? 'checked' : ''}>
            <label for="login-yes">I’m ${MIN_AGE} or older, and I agree to</label> <button class="login-link" type="button" data-do="keep">what is kept</button></div>`
      }
      ${ways.google ? `<button class="btn login-google" type="button" data-do="google">${G}<span>Continue with Google</span></button>` : ''}
      ${way('email', 'USE EMAIL')}${way('phone', 'USE PHONE NUMBER')}`;
  }

  function form() {
    if (st.code) {
      return `<p class="sheet-help">We sent a code to <b class="login-to"></b></p>
        ${field('code', 'Code', 'type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="8" required')}
        <button class="btn btn-primary login-go" type="submit">LOG IN</button>
        <button class="login-link" type="button" data-do="no-code">Other number, or send again</button>`;
    }
    const name = st.isNew ? field('name', 'Your name', 'type="text" autocomplete="nickname" maxlength="40" required') : '';
    if (st.by === 'phone') {
      return `${name}${field('phone', 'Phone number', 'type="tel" autocomplete="tel" placeholder="98765 43210" required')}
        <button class="btn btn-primary login-go" type="submit">SEND ME A CODE</button>${turn()}`;
    }
    return `${name}${field('email', 'Email', 'type="email" autocomplete="email" inputmode="email" required')}
      ${field('password', 'Password', `type="password" autocomplete="${st.isNew ? 'new-password' : 'current-password'}" required`)}
      <button class="btn btn-primary login-go" type="submit">${st.isNew ? 'MAKE MY ACCOUNT' : 'LOG IN'}</button>
      ${turn()}${st.isNew ? '' : '<button class="login-link" type="button" data-do="forgot">Forgot password?</button>'}`;
  }
  const turn = () => (again ? '' : `<button class="login-link" type="button" data-do="turn">${st.isNew ? 'I have an account' : 'I’m new here'}</button>`);

  function draw() {
    const typing = Boolean(st.by);
    body.innerHTML = `
      <h2 class="sheet-title">${typing && !again ? (st.isNew ? 'NEW ACCOUNT' : 'LOG IN') : title}</h2>
      ${typing ? `<form novalidate>${form()}</form>` : choices()}
      <p class="login-said" role="alert"></p>
      <div class="login-foot">
        ${typing ? '<button class="login-link" type="button" data-do="ways">Other ways to log in</button>' : ''}
        ${typing || again ? '' : `<button class="login-link" type="button" data-do="young">Under ${MIN_AGE}? Play without an account</button>`}
        ${typing ? '' : '<button class="login-link" type="button" data-do="later">Not now</button>'}
      </div>`;
    for (const k of ['name', 'email', 'phone']) if ($(`#login-${k}`)) $(`#login-${k}`).value = st[k];
    if ($('.login-to')) $('.login-to').textContent = st.to;
    setBusy(busy);
    if (reachable === false) offerSkip();
  }

  const say = (words) => {
    const p = $('.login-said');
    if (p) p.textContent = words ?? '';
  };

  function setBusy(v) {
    busy = v;
    body.setAttribute('aria-busy', String(v));
    for (const b of body.querySelectorAll('.login-go, .login-google')) b.disabled = v || reachable !== true;
  }

  function offerSkip() {
    say('The login can’t be reached. Check your internet.');
    if (act <= 1 || $('[data-do="skip"]')) return;
    $('.login-said').insertAdjacentHTML('afterend', '<button class="btn btn-secondary" type="button" data-do="skip">PLAY, LOG IN LATER</button>');
  }

  const keep = () => {
    remember();
    body.innerHTML = `<div class="keep">${keepHtml}</div><button class="btn btn-primary sheet-done" type="button" data-do="back">BACK</button>`;
    $('[data-do="back"]').focus({ preventScroll: true });
    el.scrollTop = 0;
  };

  function remember() {
    for (const k of ['name', 'email', 'phone']) if ($(`#login-${k}`)) st[k] = $(`#login-${k}`).value;
    if ($('#login-yes')) st.agreed = $('#login-yes').checked;
  }

  function wrong(id, words) {
    say(words);
    $(`#login-${id}`)?.focus();
    return false;
  }

  // The yes comes before anything is sent anywhere.
  function agreed() {
    remember();
    if (st.agreed) return true;
    return wrong('yes', `First tick the box: you’re ${MIN_AGE} or older, and you agree.`);
  }

  // Runs one step of the login. `start` is called at once, because the Google window needs the click.
  async function step(start, done) {
    say('');
    const work = start();
    setBusy(true);
    try {
      const got = await work;
      if (gone) return;
      setBusy(false);
      done(got);
    } catch (e) {
      if (gone) return;
      setBusy(false);
      say(sayError(e));
    }
  }

  const finish = (user) => {
    app.audio.play('click');
    dlg.close('done');
    onDone?.(user);
  };

  function submit() {
    if (busy || reachable !== true) return;
    remember();
    st.name = cleanName(st.name);
    if (st.by === 'phone') {
      if (st.code) {
        const code = $('#login-code').value.replace(/\D/g, '');
        if (code.length < 6) return wrong('code', 'Type the 6 numbers from the message.');
        return step(() => account.confirmCode({ code, name: st.name }), finish);
      }
      const to = phoneNumber(st.phone);
      if (st.isNew && !st.name) return wrong('name', 'Type your name.');
      if (!to) return wrong('phone', 'Type your phone number, like 98765 43210. From another country, start with + and its code.');
      return step(
        () => account.sendCode(to, holder),
        () => {
          st.code = true;
          st.to = to;
          draw();
          $('#login-code').focus();
        },
      );
    }
    const email = cleanEmail(st.email);
    const password = $('#login-password').value;
    if (st.isNew && !st.name) return wrong('name', 'Type your name.');
    if (!isEmail(email)) return wrong('email', 'That doesn’t look like an email address.');
    if (!password) return wrong('password', 'Type your password.');
    if (st.isNew && password.length < PASSWORD_MIN) return wrong('password', `Choose a longer password: at least ${PASSWORD_MIN} letters or numbers.`);
    return step(() => (st.isNew ? account.emailNew({ name: st.name, email, password }) : account.emailIn({ email, password })), finish);
  }

  function forgot() {
    remember();
    const email = cleanEmail(st.email);
    if (!isEmail(email)) return wrong('email', 'Type your email first, then press “Forgot password?”.');
    if (busy || reachable !== true) return;
    return step(
      () => account.forgot(email),
      () => say('If that email has an account, a message is on its way. Look in your spam folder too.'),
    );
  }

  const DO = {
    google: () => {
      if (busy || !agreed()) return;
      if (inChatApp(navigator.userAgent)) return say('Google doesn’t open inside this app. Open the game in Chrome or Safari, or use your email.');
      step(() => account.google(), finish);
    },
    ways: () => {
      if (busy) return;
      remember();
      st.by = null;
      st.code = false;
      draw();
      $('.btn')?.focus({ preventScroll: true });
    },
    turn: () => {
      if (busy) return;
      remember();
      st.isNew = !st.isNew;
      draw();
      $('form input')?.focus();
    },
    'no-code': () => {
      if (busy) return;
      st.code = false;
      draw();
      $('#login-phone').focus();
    },
    forgot,
    keep,
    back: () => {
      draw();
      $('[data-do="keep"]')?.focus({ preventScroll: true });
    },
    young: () => {
      account.playWithout();
      finish(null);
    },
    skip: () => {
      account.skip();
      finish(null);
    },
    later: () => dlg.close('later'),
  };

  body.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.by) {
      if (busy || !agreed()) return;
      st.by = b.dataset.by;
      draw();
      $('form input').focus();
    } else if (b.dataset.do) DO[b.dataset.do]();
  });
  body.addEventListener('submit', (e) => {
    e.preventDefault();
    submit();
  });

  draw();
  $(again ? '.btn' : '#login-yes')?.focus({ preventScroll: true });
  account.ready().then(
    () => {
      reachable = true;
      if (!gone) setBusy(false);
    },
    () => {
      reachable = false;
      if (!gone && !el.querySelector('.keep')) offerSkip();
    },
  );
  return dlg;
}
