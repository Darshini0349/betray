# Level 7 plan: THE PROMPTER

Status on 2026-12-23: **built and painted.** The user said yes to 125 health. Difficulty is mostly
tested by bots: the user has finished one fight (a loss, with one lie believed). Screenshots: `docs/screens/level-7/`
(`faces.png`: every mood of the mask, `first-fight.png`: the hints and a lie about the time,
`fight.png`: each kind of result, `ring.png`: the split ring up close, `phone.png`, `win.png`).

## The idea in one line

**It knows your cue.** It guesses where you'll go, and *when*.

A prompter is the person hidden at the front of a stage who whispers the actors their next line at
the right moment. Acts I to VI only cared about your direction. Here, time is a second way to lie.

## How it plays

1. The clock ring is split into two halves: **EARLY** and **LATE**. It ticks at the middle.
2. The boss guesses both, for example "LEFT, EARLY 57%". Its claw only gets you if **both** are right.
3. So you can lie about the **place** (go RIGHT, early) or about the **time** (go LEFT, late).
4. Each lie only shakes the half you lied about. It stays sure of the other half.
5. **Take turns.** Lie about the place, build it up again, then lie about the time. Doing only one
   kind never gets enough hits in. Doing both at once shakes everything, and that's the worst plan.

When it expects EARLY and you're still waiting at the middle, its claw hits the empty floor. Now go
to your usual spot, before the ring runs out.

## What is new, for this act only

| | Before | Act VII |
| --- | --- | --- |
| What it guesses | a spot | **a spot and early or late** |
| When you press | didn't matter | **first or second half of the ring** |
| Boss health | 110 (Act VI) | **125** |

No closed spot, fakes, floor eyes or red nails. All damage numbers are Act I's. Your health (100) and
the clock stay the same: 2.0 s down to 1.2 s, so each half is 1.0 s down to 0.6 s. The Slower timer
setting stretches both halves. Acts I to VI don't change.

## Bot results

From the finished act, 2,000 fights each (the clumsy row is from the prototype). `tests/prompter.test.js`
keeps these within limits.

| Player | Wins at 125 |
| --- | --- |
| Random, or always the same move | 0% |
| Lies only about the place, at any meter line from 56% to 74% | 0% |
| Lies only about the time, at any of those lines | 0% |
| Lies about both at once | 0% |
| Picks place or time at random, as soon as it's sure | 30% |
| **Takes turns: place, then time, as soon as it's sure** | **100%** |
| Careful person, taking turns | 18% |
| Good person, taking turns | 6% |
| Average person, taking turns | 1% |
| Careful person with clumsy timing | 6% |

- **About as hard as Act VI** (18%, 6%, 2%).
- **It's tight again.** Taking turns wins with 0.5 to 4.2 health left, so one slip usually loses.
- The "person" rows are guesses, and here they also guess how often a person presses in the wrong
  half (4%, 9% and 16%). Nobody has played a timing act yet, so this is the least certain number.

### Tricks I looked for

- Repeating a fixed pattern without looking at the boss: of about 52,000 patterns up to 7 moves
  long, one wins, and it mixes both kinds of lie.
- Lying only about the time can win, but only with an exact script that waits for a different meter
  value each time. The simple versions all win 0%.
- At 120 health, some players who only lie about the place win. At 125 none do. That's why it's 125.

A real run from the prototype. `e` early, `l` late, `*` betrayal, `~` not fooled. The habit is DOWN, early:

```
Ue13→De~ De44→De De57→Le*  De40→De De52→De De59→Dl*  De52→De De58→Ue*
De47→De De53→De De58→Dl*   De54→De De58→Re*  De48→De De53→De De58→Dl*  De54→De De58→Le*
De48→De De53→De De57→Dl*   De54→De De58→Re*  De48→De De53→De De57→Dl*   wins with 4 health
```

## The maths

- **Place:** Act I's Counter (decay 0.8, prior 0.25, four spots).
- **Time:** a second Counter with two choices, early and late (decay 0.9, prior 0.75).
- **Confidence** = place x time. The same move over and over gives 13, 44, 57, 64, 69, 72, 74%.
- It has to be right about both to hit you. If either is wrong and it was sure (55%), that's a betrayal.
- Your press counts as early until half of the clock is gone. Pressing before the clock starts is early.
- Too slow: it learns nothing.

## Look and sound

- Deep teal, like a dim stage lit by one small lamp. Brass and bone stay.
- The ring shows two halves with a gap between them: left is early, right is late. The half it expects
  is thick, the other thin, so it isn't only a colour. Next to the claw's guess it says EARLY or LATE.
- **Under you it says which half it is right now.** When you move, the word stays and grows, so you
  always see which one counted.
- **The claw shows it too.** In the half it doesn't expect, it hangs back, half faded. If it expected
  you early and you're still waiting, it drops on the empty spot at the tick.
- A soft wooden tick at the middle of the ring. The game stays fully playable on mute.
- The forehead keeps the four tally rows, with two more beside them for early and late.
- Its mask: **one eye is a small clock.** It runs with your ring, backwards from the top, and the half
  it expects is shaded, so the eye and the ring always agree. When a lie lands, its spring pops out.
- A small mouth whispers behind **a teal hand painted on its cheek** (`paint`). The hand is one flat
  shape with round fingers, so it never looks like the claw or a crack.
- It takes about as long to draw as the Conductor's mask.
- Intro: "It knows your cue." / "Be early. Then be late."

## Things to watch

- **Pressing near the middle.** If people feel cheated ("I was late!"), the word EARLY or LATE has to
  show at once on every press. The user's playtest matters more here than in any act so far.
- **Waiting is scary.** Going late means standing still under a claw. So the first fight teaches it
  slowly: "It expects EARLY. Wait for the tick." The clock runs slowly to the tick (a move before it
  doesn't count), then stops: "Now go LEFT!"
- As in Act VI, the meter should say READY TO BETRAY as soon as it's sure. Waiting for 80% can't work: it never gets there.

## Steps

1. The brain (`src/brains/prompter.js`) and its tests, with bot limits: random, one-kind and
   both-at-once plans under 1%, taking turns over 85%.
2. The engine and the clock: early and late, for keys, swipes and taps.
3. The signs: the split ring, the tick, the words, the extra tallies, the hints and the tips.
4. The user plays it with a plain mask. (Their first finished fight came after the painted mask.)
5. The painted mask, screenshots, layout check at all four sizes. Done.
