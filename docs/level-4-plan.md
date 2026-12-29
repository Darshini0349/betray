# Level 4 plan: THE CRITIC

Status on 2026-12-23: **built.** The user said yes to the new rule, then said the eyes are clear and
to finish the art. No numbers were changed after that. Difficulty is still only tested by bots: the
save has no finished Act IV fight yet. Screenshots: `docs/screens/level-4/` (`overview.png`,
`eyes.png`: the eyes from all four sides, `faces.png`: calm, shocked, and catching an old lie).

To play it before Act III is won: http://localhost:5530/?act=4 (dev server only, never in the build).

## The mask

- A monocle on a beaded chain over the viewer's right eye, which looks bigger behind the glass. The
  other eye has a heavy painted lid. One low flat brow, and a small mouth with its corners down.
- A lie that lands pops the monocle off its eye. An old lie makes the glass flash.
- The monocle is a dull old gold (`metal` in the level's `theme`), not the bright `brass`, which is
  kept for things you must notice. `paint` is its lids and lips. The map uses both.

## What was built, and what differs from the plan

- In the real game the bots win the same as in the prototype, except "never looks at the eyes":
  **21%** instead of 13%, because the test version is never too slow. The limit is 25%.
- The last hint names the way out: "Now make DOWN your new habit." That's the best move in the
  fight: one more new lie, and it starts to learn that side.
- The result card doesn't say "5 of 12 lies", because "It believed you 5 times" is the same number.
- The card's new mark is a cross, "seen". The big word in the fight is SEEN BEFORE.
- All acts, on a phone held sideways: the win card's words no longer touch its frame.
- Acts III and IV: when you run UP into the claw, the −11 is drawn beside it now, not under it.

## The idea in one line

**It never falls for the same lie twice.** Use each lie once, then teach it a new habit.

- Act I learns **where you go**.
- Act II learns **where you lie**.
- Act III learns **when you lie**, and lies back.
- Act IV **remembers every lie you told**.

## Why this boss

- **It closes the trick that wins Act III** (go into the claw, then run, and repeat). Here that wins 0%.
- **It's a new skill.** In Acts I to III you can keep one habit for the whole fight. Here you must
  drop your habit and build another one, so you plan ahead.
- **It's easy to read.** You only need one new sign: an eye on the floor means "it has seen that".

## How it plays

1. It starts like the Counter: 63%, 73%, 77%.
2. A **lie** is two things: where the claw was, and where you went. LEFT → UP is one lie, LEFT →
   DOWN is another. Each habit has 3 lies, so there are 12 in total.
3. The first time you tell a lie (at 55% or more), it works as always: BETRAYED.
4. After that, an **eye** is drawn on that spot whenever the claw comes from the same side.
5. If you run to a spot with an eye, it's **SEEN**: −11, the same as being too slow.
6. Three lies aren't enough to win. So you must change your habit, which costs two or three
   small hits while it's confused.

| At 55% or more | Result |
| --- | --- |
| Into the claw | READ (small hit) |
| To a spot with no eye | BETRAYED |
| To a spot with an eye | SEEN (−11) |

Under 55% nothing changes: running costs 6 (NOT FOOLED), eye or no eye.

Two real runs from the prototype. `*` is a betrayal, `~` is not fooled, `!` is seen:

```
Changes habit:   ... U77→L* ... U77→R* U58→D* U44→D~ D41→D ... D77→L* ... D77→R*   wins
Keeps one habit: ... U73→D* ... U73→L* ... U73→L! ... U73→L! ... U73→R* ...        loses
```

(In the first run, U58→D\* is the best move in the fight: one lie that also starts the new habit.)

## The maths

**Habit:** the Counter's formula with decay **0.75** (Act I has 0.8), prior 0.25. It forgets old
habits a little faster, so changing yours is quicker.

**Memory:** when `c` is 0.55 or more and you don't go where the claw is, it remembers
`claw → where you went` until the fight ends. This includes lies that were already seen.

**Damage:** a new lie is a normal betrayal, 65 × c³. A seen lie costs 11 and does no damage.
**Boss HP: 116.** Your HP and the timer stay the same.

Why 116: with one habit, the most damage your 3 lies can ever do is 115.1. I tried 12,167 mixes of
waiting times to find that. At 116 you always need a second habit.

## Bot results (2,000 fights each)

| Bot | Wins | Test limit |
| --- | --- | --- |
| random | **0%** | under 8% |
| always left / alternating | **0%** | never wins |
| lie at 55% (beats Act II's hole) | **0%** | under 5% |
| lie at 70% (beats Act III) | **0%** | under 5% |
| lie at 80% (beats Act I) | **0%** | under 5% |
| avoids the eyes, but keeps one habit | **0%** | never wins |
| like a person: never looks at the eyes | **13%** | under 25% |
| like a person: lies too early (55 to 70%) | **18%** | none |
| like a person: forgets the eyes 1 time in 3 | **48%** | none |
| like a person: forgets them 1 time in 10 | **57%** | none |
| like a person: careful | **69%** | none |
| **the sure way: 2 new lies at 75%, then a new habit** | **100%** | over 90% |

The "like a person" bots lie at a different point each time, change habits at random moments, and
some are too slow now and then. They're my guess at how people play, not real data.

This is the hardest act so far. If it's too hard when you play it, 110 HP takes the careful bot to
87%, but then a patient player can win with one habit.

## Tried and dropped

- **100 HP:** avoiding the eyes with one habit wins 100%, so nobody needs a second habit.
- **130 HP (Act III's number):** too hard. The careful bot drops from 69% to 37%.
- **Decay 0.8 (Act I's number) at 116 HP:** waiting 9 to 11 turns between lies wins 100% with one habit.
- **A seen lie costs 8 instead of 11:** makes almost no difference, so I kept the number you already know.

## What changes in the code

| File | Change |
| --- | --- |
| `src/brains/critic.js` (new) | The Counter plus the memory. `predict()` also gives `seen`: the spots with an eye. |
| `src/levels/level-04.js` (new) | Name, settings, 116 HP, `rules.seen: 11`, colours, intro, tutorial. |
| `src/engine/rules.js` | **A new rule, only when the brain gives `seen`:** running there at 55% or more is `seen`. Acts I to III never give it, so nothing changes for them. |
| `src/engine/fight.js` | Pass `seen` through. Count seen lies and different lies used. |
| `src/render/fightView.js` | The eye on the floor, the SEEN moment. |
| `src/render/hud.js` | New words when all 3 lies are used up. |
| `src/render/mask.js` | The new look. |
| `src/ui/tutorial.js` | A step that waits for the first eye and stops the clock (reuses Act III's `hold`). |
| `src/ui/coach.js`, result card | Act IV tips, and a new mark for "seen". |
| `tests/` | `critic.test.js` (new). Update the levels, rules, poster and coach tests. |
| Map | No change: Act IV opens once Act III is won. |

## Look and words (drafts)

- **Act IV · THE CRITIC.** Tagline: "It has seen that one."
- Intro: "It remembers every lie." / "Don't repeat yourself."
- Mask: a brass monocle on one eye and a tight, unimpressed mouth.
- Colours: plum velvet (Acts I to III are red, blue and green). Brass and bone stay as they are.
- **The eye on the floor** is a shape, not a colour, and it doesn't move. It shows only from 55%,
  when it matters.
- **Meter:** READY TO BETRAY would be a lie when all 3 spots have an eye. Then it says
  **SEEN THEM ALL. NEW HABIT**.
- Hints: "Teach it a habit, like before." / "It's sure. Go another way." / "See the eye? It knows
  that lie. Go somewhere new." / "Out of lies soon. Teach it a new habit."
- Tips: "It had seen 3 of your lies. Don't run to an eye." / "You kept one habit. After 2 lies,
  teach it another."
- Result card: "You used 5 of 12 lies."

## Questions for the user

1. **OK to add one new rule for Act IV?** (Repeating a lie costs 11.) Acts I to III keep their
   rules. Without it this boss can't work.
2. **Show the eyes on the floor?** Recommended: yes. Without them you'd have to remember up to 12
   lies in under 2 seconds.
3. Is "The Critic" the right name, and plum the right colour?

## Order of work (when you say go)

1. The brain, the new rule and the tests, with no drawing. Check the bot numbers again.
2. The level file and the fight wiring.
3. The eyes on the floor, the words and the hints, in plain form. **Stop here so the user can play
   it** and say whether the eyes are readable and changing habits makes sense.
4. The mask, colours, tips and result card.
5. Tune, take screenshots, run the layout check.
