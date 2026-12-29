# BETRAY

A boss fight in the browser. The boss learns how you dodge and shows its guess ("LEFT 81%").
You win by teaching it a false habit, then breaking it.

Plain JavaScript, HTML Canvas and Web Audio. No backend, no images or sound files: everything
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
| `npm test` | runs all tests (brain maths, damage, bots over 2,000 fights, tutorial, contrast, poster text) |
| `npm run build` | makes the finished site in `dist/` |
| `npm run preview` | serves `dist/` on http://localhost:5531/betray/, the way it runs online |

## How to play

Dodge with the arrow keys, WASD, or a swipe anywhere. Repeat one move until the boss is over
55% sure, then go a different way: the surer it was, the more the lie hurts it. Esc or P pauses.
Settings has sound, volume, screen shake and a slower timer.

Before every act, a small note says how to play it in three simple steps. A retry skips it.

| Act | Boss | How it thinks | How to beat it |
| --- | --- | --- | --- |
| I | The Counter | counts your recent moves | repeat a move, then break it |
| II | The Doubter | counts, and remembers where you lied | when it says EXPECTS A LIE, don't lie: repeat your habit |
| III | The Actor | counts, and remembers *when* you run (the pin), then fakes its claw | watch its eyes: if they're on you, go into the claw |
| IV | The Critic | counts, and remembers every lie you told | never tell the same lie twice (an eye marks the used ones), so change your habit |
| V | The Director | remembers every lie, and fakes its claw too; from the pin on a real claw hits harder (red nails) | watch the floor and its eyes at once: into the claw on a fake, to a new spot if it's real |
| VI | The Conductor | learns what you do *after* each move; your last spot is closed | teach it a song of three, then play it backwards |
| VII | The Prompter | counts where you go *and* when: early or late | take turns: lie about the place, then about the time |
| VIII | The Twins | two masks: one guesses your habit, one your last move | hold until both agree, step away to split them, then go where neither claw is: they crash |
| IX | The Understudy | one old mask at a time, and it remembers everything you did to the others | remember that mask's rule, lie, and the mask falls. Look at who's NEXT and save a new lie for the Critic |
| X | You | first it guesses you, then the claw is yours and it tells your own lies back, in the same order | remember your lies. Strike its habit, and when it smiles at you, strike where that lie went. In round 3 LEFT is RIGHT |

Each act unlocks once you win the one before it. Winning Act X plays a short ending (any key skips it).

Lost three times in a row? The poster offers a weaker boss: it starts at 65% health, and nothing else changes.
Winning that way still opens the next act. The map says HELPED until you also beat the full boss.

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

Installing needs a secure address: the live site or `localhost`, not a Wi-Fi address like `http://192.168…`.

## Share it

- A link sent in a chat shows `public/share.jpg` and the words in `index.html`. The game's public address
  is written there too (`canonical`, `og:url`, `og:image`): change all three if it moves.
- SHARE YOUR WIN on a winning poster (`src/ui/share.js`): the share window on a phone, a copy on a computer.
  Nothing is sent unless the player presses it.
- `dev/icons.js` draws the picture again.

## Add a level

1. Copy `src/levels/level-02.js` to `src/levels/level-11.js` and set `id: 11`.
   Any file named `level-XX.js` in that folder shows up on the map by itself. It stays locked
   until the act before it is won. To try it straight away: http://localhost:5530/?act=11 (dev server only).
2. Change what makes it different:
   - `name`, `tagline`, `intro`: the words on the map and the intro card.
   - `note`: how to play it, three short steps in simple words (`src/ui/actNote.js`). `{move}` becomes the arrow keys or a swipe.
     Only quote words that really show on the meter: `tests/actNote.test.js` checks the ones used now.
   - `brain` and `brainParams`: how it thinks. Reuse a brain or add a new file in
     `src/brains/` that exports `(params, rng) => { predict, learn, reset, memory }`
     (see `src/brains/counter.js`). `predict()` may also say `doubting: true` (it aims at a
     lie, not your habit) and `habit`; the Doubter (`src/brains/doubter.js`) does. It may say
     `fake: true` (the claw is empty: going into it is the betrayal, running from it costs
     `rules.tricked`), with `pin` and `watch` for the meter; the Actor (`src/brains/actor.js`) does. It may say
     `seen: ['up']` (you used that lie before: it costs `rules.seen`); the Critic (`src/brains/critic.js`) does. The Director (`src/brains/director.js`) does all of these but doubting.
     It may say `closed: 'left'` (you can't go there this turn); the Conductor (`src/brains/conductor.js`) does.
     It may say `when: 'early'` or `'late'` (the half of the clock it expects); then `learn(move, at)` also
     gets when you moved. The Prompter (`src/brains/prompter.js`) does.
     It may say `second: { guess, confidence }` (a second claw); the Twins (`src/brains/twins.js`) do. Give that
     level `twins: true` too: two masks on stage, and words like THEY and CRASH.
     It may say `part` and `next` (the old mask it wears, and the one after it); the Understudy (`src/brains/understudy.js`) does.
     Such a level lists its `masks`: for each part the level it comes `from`, a short `remind`, and its own `readyLine` if it needs one.
     It may say `role: 'run'` (it has the claw) or `'claw'` (you do: then `goes` is where it runs, `lying` if that's one
     of your lies, `spots` where you lied, and `mirrored` if left and right are swapped); You (`src/brains/you.js`) does.
     Such a level has `scenes`: the words for each change of scene. Your strikes are scored by `strikeTurn` in `src/engine/rules.js`.
   - `rules`, `hp`, `timing`: damage numbers and how fast turns get. `rules.bite` (Act V) is what a real
     claw costs from the pin on.
   - `readyLine` (optional): where the meter says READY TO BETRAY. 80% if you leave it out; Acts VI and VII use 55%, Act VIII 76.5%, Act IX 74%, Act X 65%.
   - `winLine` and `loseLine` (optional): the big words at the end (Acts IX and X). `ending: true`: the last scene plays after a win (`src/ui/endingScreen.js`).
   - `notes` (optional): a note in Hz for each spot (Act VI). `song`: the one its hints teach.
   - `theme`: colours to swap, using the names in `src/theme.js` (for example `{ bg: '#0e2a1c' }`).
     Colours for the mask only: `paint`, `metal`, `patchBlue`, `patchPlum`, `patchGreen` (Acts III to VIII).
   - `look`: the mask's face, `'porcelain-mask'`, `'doubter'`, `'actor'`, `'critic'`, `'director'`, `'conductor'`, `'prompter'`, `'twins'`, `'understudy'` or `'you'` (drawn in `src/render/mask.js`). Any other name gets the plain mask.
   - `tutorial`: hints for that level's first fight (see `src/ui/tutorial.js`). A step can wait
     with `untilSure`, `untilDoubt`, `untilPin`, `untilWatch`, `untilFake`, `untilSeen`, `untilClosed`, `untilSplit`, `untilCrash`, `untilSwap`, `untilClaw`, `untilLying` or `untilMirror`, and stop the clock with `hold` (or in one half of it with `time`, Act VII); `{habit}`, `{free}`, `{guess}`, `{next}` and `{skip}` in its text become LEFT, UP..., `{when}` EARLY or LATE, `{remind}` the worn mask's rule, and `{lie}` where its lie goes (Act X). Use `tutorial: []` for none.
   - `coach`: which advice the poster's tip uses, `'counter'`, `'doubter'`, `'actor'`, `'critic'`, `'director'`, `'conductor'`, `'prompter'`, `'twins'`, `'understudy'` or `'you'` (see `src/ui/coach.js`).
     The tip is written from your fight: your best lie, how often it read you, lies it saw coming.
3. Run `npm test`. `tests/levels.test.js` checks that every level has the fields the game needs.
   Its first test lists the real levels by name, so add the new one there.
   `tests/access.test.js` checks the new colours for contrast by itself.

## Where things are

- `src/engine/`: the fight rules, no drawing (fully tested); `help.js` holds the two numbers for the help after losing
- `src/brains/`: how bosses guess
- `src/levels/`: one file per level
- `src/render/`: everything drawn on the canvas (stage, mask, claw, health bars)
- `src/ui/`: screens (title, map, fight, result), the pause menu, settings, the save
- `src/theme.js`: the only place with colours, fonts, spacing and timings
- `dev/`: test helpers that only run in the dev server (screenshots, layout audit, a bot that plays)
- `docs/ux-plan.md`: the design steps and what changed in each; `docs/screens/`: before and after screenshots
- `docs/level-2-plan.md`: how the Doubter was designed and tuned; `docs/screens/level-2/`: its screenshots
- `docs/level-3-plan.md`: how the Actor was designed and tuned; `docs/screens/level-3/`: its screenshots
- `docs/level-4-plan.md`: how the Critic was designed and tuned; `docs/screens/level-4/`: its screenshots
- `docs/level-5-plan.md`: how the Director was designed and tuned; `docs/screens/level-5/`: its screenshots
- `docs/level-6-plan.md`: how the Conductor was designed and tuned; `docs/screens/level-6/`: its screenshots
- `docs/level-7-plan.md`: how the Prompter was designed and tuned; `docs/screens/level-7/`: its screenshots
- `docs/level-8-plan.md`: how the Twins were designed and tuned; `docs/screens/level-8/`: their screenshots
- `docs/level-9-plan.md`: how the Understudy was designed and tuned; `docs/screens/level-9/`: its screenshots
- `docs/level-10-plan.md`: how the last act, You, was designed and tuned; `docs/screens/level-10/`: its screenshots
- `docs/next-plan.md`: what comes after the ten acts

The screenshots are hundreds of MB, so git leaves `docs/screens/` out. They are only on the computer they were made on.
