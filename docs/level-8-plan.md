# Level 8 plan: THE TWINS

Status on 2026-12-23: **built and painted.** Only step 4 is open: no person has finished a fight yet, so the
difficulty and the two claws are only tested by bots. Pictures: `docs/screens/level-8/`.

## The idea in one line

**Two masks, two claws. Make them crash into each other.**

They are the two old theatre masks, the sad one and the happy one:

- **Tragedy** never lets go of the past. It guesses your **habit**.
- **Comedy** lives in the moment. It guesses your **last move**.

## How it plays

1. **Hold.** Repeat a move until Tragedy is sure. Both claws are now on the same spot.
2. **Split.** Step away. Both miss, and it costs you nothing. Now they disagree: Tragedy still guesses
   your habit, and Comedy guesses the spot you just went to.
3. **Dance.** Go to a spot neither claw is on. They crash into each other, and **both** get hurt. Do it
   again for as long as Tragedy stays sure, usually once or twice more.
4. When Tragedy isn't sure any more, go back and hold again.

The new skill is watching two guesses at once. In every act so far, one spot was dangerous and three
were free. Here, during the dance, two are dangerous and two are free, and they change every turn.

## What is new, for this act only

| | Before | Act VIII |
| --- | --- | --- |
| Claws | one | **two** |
| Stepping away when they agree and are both sure | a betrayal | **a split: no damage to anyone** |
| A lie that works | hurts one mask | **hurts both, and the damage is added up** |
| Boss health | 125 (Act VII) | **145**, one bar for both |

All other damage numbers are Act I's. Your health (100) and the clock don't change. If both claws are on
your spot, you're hit once, by the surer one. No early and late, fakes or closed spots. Acts I to VII
don't change.

## Bot results

From the finished act, 2,000 fights each. The tests (`tests/twins.test.js`) check these.

| Player | Wins at 145 |
| --- | --- |
| Random, or always the same move | 0% |
| Watches only Tragedy, or only Comedy | 0% |
| Holds, splits, lies once, starts again | 0% |
| Splits too soon (at 60%) | 0% |
| Dances, but forgets about Comedy | 12% |
| **Holds 5 times, splits, dances while it's ready** | **100%**, with 8 to 10 health left |
| Careful person | 27% |
| Good person | 5% |
| Average person | 1% |

- The meter's diamond sits at 77%, which is about 5 repeats. A split before 75% can't win.
- The prototype said 45% for a careful person. That was for holding until 82%, about 8 repeats. The game
  teaches 5, because that's less waiting and easier to remember. Holding for 8 still wins more often.
- For a careful player this is a bit easier than Act VII (18%). For the others it's about the same (6%, 1%).
- The "person" rows are guesses. The user has finished one Act VII fight (a loss, with one lie
  believed), which is too little to check them against.
- A fight is about 29 turns, with 5 crashes that take 26 to 34 health each.
- About 60% of the moves are repeats. That's normal here: 65% in Act I, 75% in Act IV, 58% in Act VII.

### Tricks I looked for

- **Playing a fixed rhythm without looking:** of 9,750 rhythms, none wins at 145. At 140, two do.
  That's why it's 145.
- **Never repeating a move:** Tragedy is never sure, so nothing crashes. 0%.

### What I tried first

- **Comedy with a longer memory.** You had to repeat a move about 9 times for one lie, and a fight had
  only 3 lies.
- **A split that costs 6 health**, like other failed lies. Then it's better to repeat for longer, and
  fewer people win. A free split also feels like a good move, not a mistake.

A real run from the prototype. The habit is DOWN. `|` split, `*` crash and its damage:

```
hold  D D D D D   split R|   dance U*30
hold  D D D D D D D   split R|   dance U*33 L*26
hold  D D D D D D D D D D   split U|   dance R*34 L*27   wins with 8 health
```

## The maths

- **Tragedy:** Act I's Counter with a longer memory (decay 0.88, prior 0.4). The same move over and over
  gives 25, 54, 66, 72, 76, 78, 80%.
- **Comedy:** the same Counter with almost no memory (decay 0.2, prior 0.2). That always makes your last
  move its guess, and it's always sure (59 to 71%) after your first move.
- **A crash** needs three things: they disagree, both are sure (55%), and you're on neither spot.
- Too slow: neither of them learns anything.

## Look and sound

- **Two smaller masks side by side**, Tragedy on the left and Comedy on the right, each with its own claw.
  The claws need to look different in shape too, not only in colour.
- **Only Tragedy gets a meter.** Comedy is always sure, so a second meter would be clutter, and there's no
  room for it on a phone.
- The words under the meter say what to do: **SPLIT THEM** when they agree, **READY TO BETRAY** when they don't.
- Each mask looks at the spot it guesses. When they crash, they glare at each other.
- The forehead tallies go on Tragedy. Comedy only shows one arrow: your last move.
- Dusky rose velvet. Brass and bone stay.
- **The paint:** the same rose paint goes opposite ways. Tragedy's runs down from the eyes in tears, Comedy's
  curls up from them. Both have painted lips. One ribbon ties the masks together, like their one health bar,
  and it falls when they break.
- Sound: two claws clacking together for a crash. The game stays fully playable on mute.
- Intro: "One knows your habit." / "One saw your last move." / "Make them argue."

As built:

- Comedy's claw wears a **jester's cuff** with bells. On the same spot, the two claws sit side by side.
- The guess line names both spots: "LEFT + UP 64%". The words under the meter are THEY AGREE · HOLD, STEP
  AWAY · SPLIT THEM, READY TO BETRAY and UNSURE · GO BACK.
- After a split or a crash the masks look at each other. A crash cracks both.
- The first fight teaches it: hold, then the clock waits for your split and your first crash.
- The result card says THEY, counts splits and crashes, and its tip says which part went wrong: the hold, the
  split or the dance.

## Things to watch

- **Two claws at once may be too much to read**, most of all on a phone. This is still the biggest risk. The
  signs are clear in screenshots, but nobody has played it yet.
- **The split must feel like a success.** It has its own word, SPLIT!, in brass, and its own sound.
- **Waiting for 80% exactly loses**, while 78% and 82% win. The tip should say "about 5 repeats", not a number
  on the meter.
- Two painted masks draw a little slower than one: 8 to 9 ms a frame, against 6 to 7 in Act I (16 is the limit
  for smooth motion). The paint is drawn once and reused; without that it was 10 to 12.

## Steps

1. (Done) The brain (`src/brains/twins.js`) and its tests, with bot limits: one-mask and random players under 1%, the
   dance over 85%.
2. (Done) The engine: a second guess, the split and the crash.
3. (Done) The signs: two claws, two plain masks, the words, the hints, the tips and the cards.
4. (Open) The user plays it.
5. (Done, before step 4: the user said "next step") The painted masks, screenshots, layout check at all four sizes.
