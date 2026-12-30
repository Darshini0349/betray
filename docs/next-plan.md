# What's next for BETRAY

Status on 2026-12-30: the user played, and chose **three different acts instead of ten**. They are
online: see `docs/three-acts.md`. INVITE FRIENDS is in there too.

Login and the owner's list of players are built too, but switched off (`docs/login-plan.md`).

Next: 1. the user plays the three acts, and we fix what they don't like. 2. the owner's Firebase steps
(`docs/login-steps.md`). 3. test the lock on the real project, then put login online. 4. friends play.

Everything below is about the old game with ten acts.

## 1. A safe copy (done)

- BETRAY has its own git project now, on the branch `main`.
- Checked: a fresh copy made from it installs, passes all 388 tests and builds.
- 352 MB of the 353 MB are check pictures (`docs/screens/`). They are left out, so git does **not** protect them.
  The game itself is about 1 MB.

## 2. The user plays

One or two fights each in Acts VIII, IX and X. No person has tried them. What to look for:

- **VIII:** can you read two claws at once?
- **IX:** do you notice which mask is NEXT?
- **X:** is the mirror too confusing? Is the fight too long?

## 3. Help after losing (done)

Each act stays locked until you beat the one before it, so one hard act hides everything after it. Bots that make human
mistakes (the sizes of the mistakes are guesses; 1,200 fights each):

| Act | Good person now | with 65% boss health | Average person now | with 65% boss health |
| --- | --- | --- | --- | --- |
| VI | 5% | 54% | 2% | 32% |
| VII | 5% | 62% | 1% | 22% |
| VIII | 6% | 29% | 1% | 12% |
| IX | 17% | 64% | 3% | 30% |
| X | 13% | 57% | 1% | 20% |

- With today's numbers a good person needs roughly 70 fights to get through Acts VI to X.
- After 3 losses in a row in an act, the poster offers a weaker boss (65% health). RETRY stays the main button, so saying
  no is just pressing Enter as before.
- With the weaker boss, RETRY and RESTART keep it. The poster then has a FULL BOSS button to go back.
- A win still opens the next act. The poster says "You win, with help", and the map says HELPED until you beat the full boss.
- The normal game didn't change: same rules, same damage, same bosses. The two numbers are in `src/engine/help.js`.

**Careless play still loses** (1,500 fights each, every act, weaker boss):

| Plan | Best act for it | Wins there |
| --- | --- | --- |
| Always the same side | VII | 11% |
| Always go where it says | VII | 10% |
| Random moves | II | 9% |
| Left, right, left, right / round in a circle / never where it says | any | 0% |

- One thing to know: Act I's plan (go along until it's sure, then switch), played without a single slip, wins 98% in
  Act VI with the weaker boss. It wins 20% against the full one. So with help you can pass Act VI without learning its song.

## 4. Online (done)

- The finished build is about 430 KB. It goes on GitHub Pages, at `https://darshini0349.github.io/betray/`.
- `.github/workflows/deploy.yml` does it on every push to `main`: all tests, then the build, then online. If a test
  fails, the old version stays up.
- Checked on the finished build, served under `/betray/` as GitHub does: every file loads, a win is remembered after a
  reload, swipes work at phone size, and `?act=` is off (visitors start at Act I).
- `public/font-licenses.txt` goes along, because the two fonts ask for that.
- **Still open:** a person playing it on a real phone, with sound.

## 5. Easier to start (done)

- A how-to-play note in three simple steps before every act.
- INSTALL APP: its own icon and window, and it opens without internet. Checked in Chrome and Edge on the live address,
  not on a real phone.

## 6. Easy to share (done)

The game needs players now, and they come from links sent to friends. A sent link used to show no picture.

- **A picture for the link:** the mask, the name and "It learns you. Lie to it." show up when the link is sent in a chat.
- **A SHARE button on the winning poster.** On a phone it opens the phone's own share window. On a laptop it copies the
  text. Example: "I betrayed THE COUNTER in 17 turns. Can you?" and the link.
- It only shares what the player taps to share. No accounts, no tracking.
- The button hangs under the poster on a big screen, and sits in the top corner on a small one: the card had no room left.
- Rules, damage and bosses stay the same. RETRY stays the main button.

## 7. Friends play, then fix

Three friends who don't know the game. Watch, don't explain. Write down where they stop, what they ask and which act
stops them. Then change the difficulty from what really happened, not from bots.

## Not now

Music, an endless mode, more acts. They're fun, but nobody would reach them before step 3.
