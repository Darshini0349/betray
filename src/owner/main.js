// The owner's private page (owner.html): everybody who has an account.
// The lock is not here: firestore.rules refuses the list to everybody whose id isn't in `owners`.

import '@fontsource/cinzel/latin-900.css';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import './owner.css';
import { applyThemeToCss } from '../theme.js';
import { pickSetup } from '../account/config.js';
import { loadCloud } from '../account/load.js';
import { cleanEmail, sayError } from '../account/people.js';
import { COLUMNS, csv, row, search, totals } from './list.js';

applyThemeToCss();
const main = document.querySelector('main');
const setup = pickSetup();
let cloud = null;
let players = [];
let next = null;

const $ = (q) => main.querySelector(q);
const say = (words) => {
  const p = $('.said');
  if (p) p.textContent = words;
};

function login() {
  main.innerHTML = `
    <h1>PLAYERS</h1>
    <p>This page is private. Log in as the owner.</p>
    ${setup.ways.google ? '<button class="big" data-do="google">Continue with Google</button>' : ''}
    ${
      setup.ways.email
        ? `<form><label>Email<input name="email" type="email" autocomplete="email" required></label>
           <label>Password<input name="password" type="password" autocomplete="current-password" required></label>
           <button class="big">Log in</button></form>`
        : ''
    }
    <p class="said" role="alert"></p>`;
  const go = (start) => async (e) => {
    e.preventDefault();
    say('');
    try {
      await open(await start());
    } catch (err) {
      say(sayError(err));
    }
  };
  $('[data-do="google"]')?.addEventListener('click', go(() => cloud.google()));
  $('form')?.addEventListener('submit', go(() => cloud.emailIn({ email: cleanEmail($('[name=email]').value), password: $('[name=password]').value })));
}

const bar = () => {
  const out = document.createElement('button');
  out.textContent = 'Log out';
  out.addEventListener('click', async () => {
    await cloud.logOut();
    players = [];
    login();
  });
  return out;
};

async function open(user) {
  if (!user) return login();
  if (!(await cloud.isOwner(user.uid))) return notOwner(user);
  players = [];
  next = null;
  await more();
  return list();
}

// Also a step of the setup: the id shown here goes into `owners` in Firebase (docs/login-steps.md).
function notOwner(user) {
  main.innerHTML = `
    <h1>PLAYERS</h1>
    <p>This account can’t open the list.</p>
    <p>Are you the owner? Then add this id in Firebase, in <b>owners</b>, and open this page again:</p>
    <p><code></code> <button data-do="copy">Copy</button></p>
    <p class="said" role="status"></p>`;
  $('code').textContent = user.uid;
  $('[data-do="copy"]').addEventListener('click', () =>
    navigator.clipboard.writeText(user.uid).then(
      () => say('Copied.'),
      () => say('Select the id and copy it by hand.'),
    ),
  );
  main.append(bar());
}

async function more() {
  const got = await cloud.players({ after: next });
  players.push(...got.list);
  next = got.next;
}

function list() {
  const t = totals(players);
  main.innerHTML = `
    <h1>PLAYERS</h1>
    <p class="totals"><b>${t.all}${next ? '+' : ''}</b> players <b>${t.today}</b> joined today <b>${t.finished}</b> finished the game</p>
    <div class="tools"><input type="search" placeholder="Search name, email or phone" aria-label="Search">
      <button data-do="save">Save as a spreadsheet</button></div>
    <div class="wide"><table><thead><tr>${COLUMNS.map(([, title]) => `<th scope="col">${title}</th>`).join('')}</tr></thead><tbody></tbody></table></div>
    <p class="said" role="status"></p>`;
  const find = $('[type=search]');
  const shown = () => search(players.map(row), find.value);
  function fill() {
    const rows = shown();
    // textContent only: a player's name must never run as code on this page
    $('tbody').replaceChildren(
      ...rows.map((r) => {
        const tr = document.createElement('tr');
        for (const [key, title] of COLUMNS) {
          const td = document.createElement('td');
          td.textContent = r[key];
          td.dataset.title = title;
          tr.append(td);
        }
        return tr;
      }),
    );
    say(players.length === 0 ? 'Nobody has an account yet.' : rows.length === 0 ? 'Nobody found.' : '');
  }
  find.addEventListener('input', fill);
  $('[data-do="save"]').addEventListener('click', () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv(shown())], { type: 'text/csv' }));
    a.download = 'betray-players.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  if (next) {
    const b = document.createElement('button');
    b.textContent = 'Load more';
    b.addEventListener('click', async () => {
      b.disabled = true;
      try {
        await more();
        list();
      } catch (e) {
        b.disabled = false;
        say(sayError(e));
      }
    });
    main.append(b);
  }
  main.append(bar());
  fill();
}

async function start() {
  if (!setup.config) {
    main.innerHTML = '<h1>PLAYERS</h1><p>Login isn’t set up yet. The steps are in docs/login-steps.md.</p>';
    return;
  }
  try {
    cloud = await loadCloud(setup);
    await open(await cloud.current());
  } catch (e) {
    main.innerHTML = '<h1>PLAYERS</h1><p class="said" role="alert"></p>';
    say(sayError(e));
  }
}
start();
