# What's next for BETRAY

Status on 2026-12-29: **step 1 is done.** Step 2 is next: the user plays. Steps 3 and 4 wait for the user's OK.

All ten acts are built. The game doesn't need an Act XI. It needs to be safe, fair and online.

## 1. A safe copy (done)

- BETRAY has its own git project now, on the branch `main`. It has no online copy.
- Checked: a fresh copy made from it installs, passes all 388 tests and builds.
- 352 MB of the 353 MB are check pictures (`docs/screens/`). They are left out, so git does **not** protect them.
  The game itself is about 1 MB.

## 2. The user plays

One or two fights each in Acts VIII, IX and X. No person has tried them. What to look for:

- **VIII:** can you read two claws at once?
- **IX:** do you notice which mask is NEXT?
- **X:** is the mirror too confusing? Is the fight too long?

## 3. Help after losing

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
- **The idea:** after 3 losses in a row in an act, the poster offers a weaker boss (65% health). You can say no.
- A win still opens the next act. The map marks it as won with help.
- The normal game doesn't change: same rules, same damage, same bosses.
- Careless play still never wins in Act X at 65% (0%). The other acts need the same check first.

## 4. Online

- The finished build is 416 KB, so it can go on GitHub Pages, like the portfolio.
- Before that: play it on a real phone, and listen to the sounds. Neither has been checked by a person in the later acts.
- Going public needs the user's clear OK.

## Not now

Music, an endless mode, more acts. They're fun, but nobody would reach them before step 3.
