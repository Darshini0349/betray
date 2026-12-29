# Level 2 plan: THE DOUBTER

Status on 2026-12-22: **built** (`src/levels/level-02.js`, `src/brains/doubter.js`). Waiting for
the user to play it. "What was built" just below says where the game differs from this plan.
The plan sections after it are kept as written; their numbers came from a prototype brain
(1,000 fights per bot).

## What was built (and what changed from the plan)

- **Doubt window 55%–85%, not 60%–90%.** A lie now counts once it is past the same 55% line as
  BETRAYAL, so "it was sure and you lied" means one thing everywhere.
- **No "stay" in the words.** You go back to the middle every turn, so "stay" could read as
  "don't move" (too slow, −11). The meter says **EXPECTS A LIE · DON'T LIE** and the tutorial
  says **"It expects a lie. Go LEFT again."** (it names your habit).
- **The double-bluff rule needs one detail:** repeat your habit only when its doubt is *sure*
  (55% or more). When its doubt is unsure, go where it aims, like in Level 1. Repeating your
  habit on an unsure doubt costs 6 and wears its lie memory down, so later bluffs hit softer:
  that version won only 68%.
- **Tutorial per level.** Act II has its own hints on its first fight, even if Act I's are done.
- **Look:** one brow raised (higher while it doubts), a painted diamond under that eye, an ✕
  left of a row for each lie that way (brass while it aims there), and the head cocks when it
  doubts. A low rising "hm?" plays when it doubts. Midnight-blue velvet on the stage, poster
  and pause menu.

Bot results in the real tests (2,000 fights each, `tests/doubter.test.js`):

| Bot | Act II | Test limit |
| --- | --- | --- |
| random | 0.8% | under 8% |
| always left / alternating | 0% | never wins |
| Level 1 trick (break once it's over 80% sure) | 34% | under 60% |
| double bluff | 99.5% | over 90% |

Other players checked in a one-off run (not kept as tests): breaking at 70% wins 47%; breaking
**the moment it says SURE (55–60%) still wins 93–97%**. So the Doubter mostly punishes waiting
too long and following its claw. A player who always breaks early can beat it without
learning the bluff. That's because its guess is always on screen: any move away from a *sure* guess is a
betrayal, doubt or not. Playtest first. If it feels too easy, change Act II's own `rules` (Act I
keeps its own): a higher BETRAYAL line (say 60%) or a bigger `betrayalPower`, so quick early
lies hurt it less.

## The idea in one line

Level 1 teaches "repeat one move until it's sure, then break". The Doubter knows that trick.
When it gets very sure, it may expect your lie and guess where you'll lie to. Then the real lie
is to stay where you were.

## Why this boss

The first idea was **The Echo**, which remembers what you do *after* each move. It was rejected
because the Level 1 trick still beat it 77–95% of the time, so it would have felt like Level 1
again. Following the boss's guess until it's sure works against *any* boss that only predicts
your next move, because following its guess always makes it surer.

A second boss should beat the first boss's trick. The Doubter does that: the Level 1 trick
drops to 36%, while the new idea (stay on your habit when it guesses your lie) wins 98%.

## How it plays

1. It starts exactly like the Counter: the same tally marks and the same climbing meter
   (63%, 73%, 78%, 81%).
2. Your first lie works like in Level 1, because it has never seen you lie.
3. It writes the lie down: a small ✕ under that direction on the mask.
4. The next time it's very sure, it may **doubt**: the claw swings to where you lied before, and
   the meter says "EXPECTS A LIE". The surer it is of your habit, the more likely it doubts
   (never at 60%, always at 90%).
5. If it doubts and you stay on your habit, it fell for your bluff: BETRAYED. It then trusts
   its ✕ marks less (they fade by half), so the same bluff works less well next time.
6. The rhythm becomes: build a habit → lie → bluff → lie a new way.

A real run from the simulation (its guess and confidence → what you did):

```
U25→L  L63→L  L73→L  L78→L  L81→U (BETRAYED)  L60→L  L67→L  ?U71→L (BETRAYED)  L76→L  ?U60→L (BETRAYED)
```

A `?` marks a turn where it doubted and guessed your lie (UP) instead of your habit (LEFT).

## The maths

**Habit**: the Counter's formula, unchanged (decay 0.8, prior 0.25).
- `p[i] = (w[i] + 0.25) / (sum of w + 1)`. The habit `h` is the highest `p`, and `c = p[h]`.
- After each move: every `w` is multiplied by 0.8, then 1 is added to the move you played.

**Lie memory**: one number per direction, `l[d]`.
- After a move, if `c` was at least 0.6 and you did *not* play `h` (a lie): every `l` is
  multiplied by 0.9, then 1 is added to `l[your move]`.
- If it doubted and you played `h` anyway (a bluff): every `l` is multiplied by 0.5.

**Doubt**: only after it has seen at least one lie.
- Its chance of doubting is `q = (c − 0.6) / 0.3`, kept between 0 and 1.
- When it doubts, it guesses the non-habit direction `g` with the highest
  `(l[g] + 0.25) / (sum of l over the 3 non-habit directions + 0.75)`. The meter shows that number.

These settings go in the level file:
`{ decay: 0.8, prior: 0.25, from: 0.6, to: 0.9, lieDecay: 0.9, bluffCut: 0.5 }`.

**Damage, HP and timers** start the same as Level 1, so the brain is the only new thing.
Tune them after playtests.

## Bot results (1,000 fights each)

| Bot | Level 1 (Counter) | Level 2 (Doubter) |
| --- | --- | --- |
| random | 1% | 1% |
| always left | 0% | 0% |
| alternating left/right | 0% | 0% |
| Level 1 trick (break once it's over 80% sure) | 100% | **36%** |
| Level 1 trick (break once it's over 70% sure) | 100% | 58% |
| always lie the same way | 100% | 81% |
| **double bluff** (when its guess isn't your habit, stay on your habit) | 100% | **98%** |

Settings that were tried and dropped:
- **Doubting at a fixed line, never learning from bluffs.** Staying on your habit worked every
  turn: a 100% win in 10 turns.
- **Remembering every move it made while sure.** The results were all-or-nothing (every bot
  won 0% or 100%), and the meter dropped while you repeated a move, which is confusing.
- **Doubt from 55% to 85%** made the Level 1 trick weaker still (34%), but random lying fell to
  28–36%. **Doubt from 65% to 95%** was too gentle: the Level 1 trick won 84% at the 70% line.

## Tests to add (in the same style as Level 1)

- Before it has seen a lie, it *is* the Counter: four lefts give 0.625 / 0.732 / 0.782 / 0.810.
- It never doubts below 60%, and after a lie it always doubts at 90% or more.
- A bluff halves the lie memory, and a lie at 60% or higher adds to it.
- Bots over 2,000 fights: random wins under 8%; always-left and alternating never win; the
  Level 1 trick (over 80%) wins under 60%; the double bluff wins over 90%.

## What changes in the code

| File | Change |
| --- | --- |
| `src/brains/doubter.js` (new) | The brain above, the same shape as `counter.js`. `memory()` gives the tallies; a new `lies()` gives the ✕ marks. |
| `src/levels/level-02.js` (new) | id 2, the name, the brain and its settings, the same rules and timing, colours, intro, tutorial, tip. |
| `src/engine/fight.js` | Pass `doubting` from the brain's guess through `startTurn()`. Today it keeps only guess, confidence and probs. Level 1 is unaffected. |
| `src/render/mask.js` | A "doubter" look: one raised eyebrow, a side-glance while doubting, ✕ marks under the tally rows. |
| `src/render/hud.js` | The meter says "EXPECTS A LIE" while it doubts (words, not only colour). |
| `src/ui/resultScreen.js` | The HOW TO WIN tip comes from the level (`level.tip`). Today every level would get Level 1's sentence. |
| `tests/levels.test.js` | Its first test says only Level 1 exists: change it to expect 2 real levels. |
| `tests/doubter.test.js` (new) | The tests above. |
| `tests/access.test.js` | Also check Level 2's colours for contrast. |
| Map | No change: Act II appears by itself and unlocks once Act I is won. |

## Look and words (drafts)

- **Act II · THE DOUBTER.** Tagline: "It knows you lie."
- Intro: "It has seen your tricks." / "When it's sure, it expects a lie."
- Tutorial hints:
  1. "Teach it a habit, like before."
  2. "Now lie to it."
  3. When it first doubts: "It expects your lie. Stay where you were."
- Poster tip: "When it guesses your lie, stay on your habit."
- Colours: the same theatre, with deep midnight-blue velvet instead of oxblood. Brass and bone
  stay as they are.

## Open questions

1. Is "The Doubter" the right name?
2. Should the meter say "EXPECTS A LIE" every time it doubts, or only during the tutorial
   (harder)?
3. Midnight blue for Act II, or another colour?
4. The same timer as Level 1, or a little faster?

## Order of work (when you say go)

1. The brain and its tests, with no drawing. Check the bot numbers in the real test suite.
2. The engine pass-through, the level file and the levels test.
3. The mask look, the meter words and the poster tip.
4. The tutorial, the colours and the contrast test.
5. Play it, tune the numbers, take screenshots.
