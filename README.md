# BETRAY

A boss fight in the browser. The boss learns how you move and shows its guess ("LEFT 81%").
You win by teaching it a false habit, then breaking it.

Plain JavaScript, HTML Canvas and Web Audio. No server of its own (login uses Firebase), no images or sound files: everything
is drawn and played in code. (Only the app icons and the link's picture are image files, made by the game itself.)

**Play it:** https://darshini0349.github.io/betray/

## Run it

You need Node 22 or newer (built and tested on Node 24).

```
npm install
npm run dev
```

Then open http://localhost:5530. To play on a phone on the same Wi-Fi, open
`http://<your computer's Wi-Fi IP>:5530`.

| Command | What it does |
| --- | --- |
| `npm test` | runs all tests (the three acts, the story, the words; and the ten old acts, which the game no longer uses) |
| `npm run build` | makes the finished site in `dist/` |
| `npm run preview` | serves `dist/` on http://localhost:5531/betray/, the way it runs online |

## How to play

One boss, three acts, one story. In each act it shows where it thinks you'll go, and how sure it is.

| Act | What you do | Keys | Phone |
| --- | --- | --- | --- |
| I. The Claw | go where the claw waits (a small hit, it learns you), then somewhere else when it's sure | arrows, WASD or a click | tap or swipe |
| II. The Chase | dodge the chimneys: go its way at the last moment | left, right, up to jump | swipe left, right or up |
| III. The Mirror | you hold the claw: hold an empty mirror, move to the one it hides in, let go | hold an arrow, press another, let go | press, slide, let go |

Going along with it makes your next lie stronger, up to x5. When it's sure of you, do something else: that's the lie, and
it hurts. If it gets you, the lie is weak again. Esc or P pauses.

A note explains each act, and the first try has live help that stops time. After two losses in a row the game offers a
slower speed. More in `docs/three-acts.md`.

## Play a friend

PLAY A FRIEND makes a link. Send it; when your friend opens it you play each other, each on your own phone. One of you
is the Hand, the other one runs. No account needed. How it works and what it can't do: `docs/play-a-friend.md`.

## Login and the list of players

Act I is free. Before Act II players log in with Google, email or phone (any one), and their progress follows them to
other devices. It's **off** until `firebaseConfig` in `src/account/config.js` is filled in: `docs/login-steps.md`.

- `src/account/`: the login card, the account card, "what is kept", and saving the progress. Only `cloud.js` talks to Firebase.
- `owner.html`, `src/owner/`: the owner's private page with every player, a search and a spreadsheet file.
- `firestore.rules`: the lock. It has to be pasted into Firebase, also after every change.
- Try it without Firebase (dev server only): http://localhost:5530/?pretend and http://localhost:5530/owner.html?pretend.
  The phone code is 123456, and the owner is whoever makes the account owner@example.com.

## Put it online

Every push to `main` runs all tests, builds the game and publishes it to GitHub Pages
(`.github/workflows/deploy.yml`). If a test fails, the old version stays online.

## Install it as an app

INSTALL APP on the title screen gives BETRAY its own icon and window, and it then opens without
internet too. Where the browser has no install window (iPhone, Firefox), the button shows the steps.

- `public/manifest.webmanifest`: the app's name, colours and icons.
- `src/ui/install.js`: the button, and the steps for each kind of browser.
- `pwa/`: writes `sw.js` into the build, the helper that keeps a copy of the game for offline play.
  It isn't there in the dev server. A new version shows at the next start with internet.
- `dev/icons.js`: draws the icons again if the mask changes.

Which version is on a phone? Settings says when it was put online (`src/ui/version.js`). The game updates by itself:
at every start, and when you come back to it, it asks for `version.json` and starts again on the title if there's a
newer version (`src/ui/update.js`).

Installing needs a secure address: the live site or `localhost`, not a Wi-Fi address like `http://192.168…`.

## Share it

- A link sent in a chat shows `public/share.jpg` and the words in `index.html`. The game's public address
  is written there too (`canonical`, `og:url`, `og:image`): change all three if it moves.
- INVITE FRIENDS on the title, and SHARE YOUR WIN after Act III (`src/ui/share.js`, `src/show/invite.js`): the share window on a phone, a copy on a computer.
  Nothing is sent unless the player presses it.
- `dev/icons.js` draws the picture again.

## Change an act

- The numbers (how fast, how hard it hits, how long "the last moment" is) are at the top of `src/show/claw.js`,
  `src/show/chase.js` and `src/show/mirror.js`. The words and colours are in `src/show/acts.js`.
- The other bosses of Act I (the Conductor, the Actor, the Twins): how they think is in `src/show/minds.js`, their words
  and colours in `src/show/bosses.js`. To open one: http://localhost:5530/?boss=twins (dev server only).
- After a change, run `npm test` and `node dev/showBots.mjs`: it shows how often each kind of player wins.
- Fair difficulty (more time and cheaper mistakes after losses, a faster game after wins) is in `src/show/fair.js`.
  `node dev/fairBots.mjs` shows what it does to weak and strong players over many fights.
- What kind of player you are (your ways, sequences and lies) is in `src/show/profile.js`. It only watches.
- The fight report (how often it guessed you, which lies worked, move by move) is in `src/show/report.js`.
- Harder fights are in `src/show/twists.js`, the powers in `powers.js`, the daily challenge in `daily.js`.
  `node dev/rankBots.mjs` shows how hard they are.
  `node dev/typeBots.mjs` shows what it makes of the test players.
- To open an act straight away: http://localhost:5530/?act=2 (dev server only).

## Where things are

- `src/show/`: the three acts: rules, stages, words, the scenes between them, the end card, the invite and the progress
- `src/render/`: things drawn on the canvas that every act shares (stage, mask, claw, bars)
- `src/ui/`: the title, the pause menu, settings, sharing, installing, the save
- `src/audio/`: every sound, made in code
- `src/theme.js`: the shared colours, fonts, spacing and timings
- `dev/`: test helpers that only run in the dev server (`show.js` plays by itself and takes pictures)
- `docs/three-acts.md`: the design. `docs/login-plan.md`: the plan for login
- `src/levels/`, `src/brains/`, `src/engine/`: the old game with ten acts. Not used any more, still tested.
