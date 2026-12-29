# Level 3 plan: THE ACTOR

Status on 2026-12-23: **built.** The user said the fakes can be spotted in time and to finish the
art. No numbers were changed after that. Difficulty is still only tested by bots: the save has no
finished Act III fight yet. The real game gives the same bot results
as the prototype. Screenshots: `docs/screens/level-3/` (`overview.png`; `real-vs-fake.png`: top row
real, bottom row fake; `moments.png`: a caught fake, then a trick).

## The mask

- Viewer's left half is happy (high brow, a round painted cheek). The right half is sad (a green
  wash, a drooping brow, a tear). When you win, it breaks into its happy half and its sad half.
- The paint stays off the mouth and eyes, because those give a fake away. The tear is dark: a
  pale one looked like a pupil glancing down.
- `paint` in the level's `theme` is the greasepaint colour; the map uses it too.

## What was built, and what differs from the plan

- The result card counts caught fakes on their own line, apart from lies.
- The meter says WATCH ITS EYES from **the pin** on ("SURE? ..." or "READY? ..."), not from 80%.
  A fake can only happen from the pin on, so it's always true, and it never says which claw is fake.
- The pin has no label on the meter (no room on phones). A hint names it: "See the pin? It knows
  when you run."
- The first-fake hint is "Its eyes are on you. Go LEFT!". It can't be missed: if a fight ends before
  any fake, the hints come back next fight.
- A fake claw breaks into bits. If it tricked you, the real claw drops where you ran.
- All three acts: the words under the meter have a dark edge now, so a claw from UP can't hide them.

## A trick the plan missed (kept on purpose)

**Go into the claw until it says BETRAYED, then run once (70% or more), and repeat.** It never looks
at the eyes and wins **100%**, because a caught Actor never fakes until you run again.
**Decision, 2026-12-23: the user chose to keep it.** Acts I and II each have a sure trick too, and
players have to work this one out.
For the record, a fix we tested: after being caught, a 50% chance that it stays armed. That trick then wins 86-94%, but
"run once, then always the claw" goes from 0% to 13%. Not applied.

## The idea in one line

It learns the point on the meter where you usually run. From there on it may **fake**: the claw
is empty, and the real trap is everywhere else. The only safe place is *into the claw*.

- Act I learns **where you go**.
- Act II learns **where you lie**.
- Act III learns **when you lie**, and then lies back.

## Why this boss

- **It closes Act II's hole.** Lying the moment the meter says SURE (55%) beats the Doubter
  93–97% of the time. Here it wins 1%.
- **It's a new skill.** Acts I and II are about the meter. This one is about watching the boss.
- **It fits the game.** You have betrayed two bosses. This one betrays you.

## How it plays

1. It starts exactly like the Counter: 63%, 73%, 78%, 81%.
2. You run for the first time. That always works, because it has never seen you run.
3. A **pin** appears on the meter at that point: "YOU RUN HERE". It moves halfway to each new
   point where you run.
4. When the meter is at the pin or past it, it may fake (3 times in 4).
5. If you walk into a fake claw, it's BETRAYED. It then won't dare to fake until you run again.
6. If you run from a fake, you're TRICKED: −11, the same as being too slow.

| | You go into the claw | You run |
| --- | --- | --- |
| **Real claw** | READ (small hit) | BETRAYED |
| **Fake claw** | BETRAYED | TRICKED (−11) |

There are two honest ways to win: **read its eyes**, or **keep changing when you run** so the pin
is always wrong.

A real run from the prototype. `?` is a fake, `*` is a betrayal, `!` is a trick that worked:

```
Reads its eyes:   U25→U U63→U U73→L* U49→U U61→U U68→U ?U73→U* U77→L* ...  wins
Waits for 80%:    U25→U U63→U U73→U U78→U U81→D* ... ?U80→L! ... ?U80→L! ... loses
```

## How you spot a fake

Every fake shows all of these, every time. It must never be a guess.

| | Real claw | Fake claw |
| --- | --- | --- |
| Eyes | look at the claw | look straight at **you** |
| Claw | casts a shadow | casts **no shadow** |
| Mouth | flat | a small smile |

- Nothing depends on colour, sound or movement, so it also works with reduced motion.
- The first fake pauses the timer and says it in words: "Its eyes aren't on the claw. Go LEFT!"
- The meter can't say READY TO BETRAY during a fake, because that would be the game lying, and it
  can't change its words either, because that would give the fake away. So past 80% Act III
  always says **READY? WATCH ITS EYES**.

## The maths

**Habit:** the Counter's formula, unchanged (decay 0.8, prior 0.25). `c` is how sure it is.

**Pin:** where you run.
- When `c` is 0.55 or more and you don't go where the claw is: `pin = pin + 0.5 × (c − pin)`.
  The first time, `pin = c`.

**Fake:** only when it has a pin, `c ≥ pin − 0.01`, and it's armed.
- Chance: 0.75.
- Running arms it. Being caught faking disarms it.

**Damage:** a fake you walk into counts as a normal betrayal, 65 × c³. A trick costs 11.
**Boss HP: 130** (Acts I and II have 100). Your HP and the timer stay the same.

Settings for the level file:
`{ decay: 0.8, prior: 0.25, pull: 0.5, margin: 0.01, chance: 0.75 }`

## Bot results (2,000 fights each)

| Bot | 100 HP | **130 HP (chosen)** | Test limit |
| --- | --- | --- | --- |
| random | 0.8% | **0.3%** | under 8% |
| always left / alternating | 0% | **0%** | never wins |
| run at 80% (Act I trick) | 15% | **2%** | under 20% |
| run at 70% | 5% | **0.1%** | under 20% |
| run at once, 55% (beats Act II) | 16% | **1%** | under 20% |
| run once, then always go into the claw | 0% | **0%** | under 5% |
| run, claw, run, claw | 0.3% | **0%** | under 5% |
| coin flip when it's sure | 82% | **64%** | none |
| changes when it runs, ignores the eyes | 94% | **87%** | none |
| misses half the fakes | 85% | **56%** | none |
| misses 1 fake in 5 | 99% | **92%** | none |
| **reads every fake** | 100% | **100%** | over 90% |

Why 130 HP: at 100, a good fight sees only about one fake. At 130 it sees about two (17 turns).

**What bots can't tell us:** how easily a person spots the eyes in 1.2–2 seconds. The bots are
simply told the answer some of the time. Only a playtest can check this, so step 3 below comes
before any polish.

## Tried and dropped

- **The Twins** (two claws: one counts your moves, one learns your patterns). Running at 55%, 70%
  or 80% still won 100%. It's Act I with an extra claw.
- **Faking whenever it's sure, more often if you run a lot.** Waiting for 80% still won 98–99%,
  because fakes during the build-up gave you free betrayals.
- **Faking from 5% below the pin.** Same problem: waiting for 80% won 95–99%.
- **Faking half as often after it's caught, instead of stopping.** Running once and then always
  going into the claw won 98%.

## What changes in the code

| File | Change |
| --- | --- |
| `src/brains/actor.js` (new) | The brain above. Also gives `pin()` for the meter. |
| `src/levels/level-03.js` (new) | Name, settings, 130 HP, `tricked: 11`, colours, intro, tutorial. |
| `src/engine/rules.js` | **A new rule, only for fakes:** into the claw is a betrayal, anywhere else is `tricked`. Acts I and II never fake, so nothing changes for them. |
| `src/engine/fight.js` | Pass `fake` and the pin through. Count tricks and caught fakes. |
| `src/render/mask.js`, `fightView.js` | The new look, eyes on you, no shadow under a fake claw. |
| `src/render/hud.js` | The pin and the new words. |
| `src/ui/tutorial.js` | A step that waits for the first fake and holds the timer. |
| `src/ui/coach.js`, result card | Act III tips, and a new mark (a triangle) for "tricked". |
| `tests/` | `actor.test.js` (new). Update the levels, rules, poster and coach tests. |
| Map | No change: Act III opens once Act II is won. |

## Look and words (drafts)

- **Act III · THE ACTOR.** Tagline: "It lies back."
- Intro: "It knows when you run." / "Now it's acting."
- Mask: one half painted smiling, the other half painted sad.
- Colours: bottle-green velvet. Brass and bone stay as they are.
- Tips: "It tricked you 3 times. If its eyes are on you, go into the claw." /
  "You always ran near 80%. Run earlier sometimes."

## Questions for the user (answered: yes to the rule, defaults for the rest)

1. **OK to add one new rule for Act III?** (Into a fake claw is a betrayal, running from it costs
   11.) Acts I and II keep their rules. Without it this boss can't work.
2. **Show the pin on the meter?** Recommended: yes. It's fair, and it lets you trick it by moving it.
3. Is "The Actor" the right name, and bottle green the right colour?

## Order of work (when you say go)

1. The brain, the new rule and the tests, with no drawing. Check the bot numbers again.
2. The level file and the fight wiring.
3. The eyes, the shadow and the pin, in plain form. **Stop here so the user can play it** and say
   whether fakes are readable.
4. The mask, colours, tutorial, tips and result card.
5. Tune, take screenshots, run the layout check.
