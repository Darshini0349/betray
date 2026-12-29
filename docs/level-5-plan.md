# Level 5 plan: THE DIRECTOR

Status on 2026-12-23: **built and painted.** The user said yes to 180 health and the new damage
numbers, then asked for the mask. The user asked for this act to be "too hard". Difficulty is still
only tested by bots: the save has no finished Act V fight yet. Screenshots: `docs/screens/level-5/`
(`faces.png`: every mood of the mask, `fight.png`: a fake with one used lie on the floor, `hits.png`:
a real claw, two fakes, and three kinds of hit).

To play it before Act IV is won: http://localhost:5530/?act=5 (dev server only, never in the build).

## What was built, and what differs from the plan

- **The plan that beats Act IV wins 19% here, not 0%.** The prototype tested a slightly different
  version of that player, so the table below was wrong and has been corrected. It wins when few of
  its lies happen to meet a fake. Small number changes don't close it (a fake costing 26 instead of
  18 still gives 19%), so the approved numbers were kept. The test limit is 25%.
- Everything else matches: perfect play 71 to 72%, the best "never looks at its face" trick 63%.
- With all three lies used and the pin reached, the meter says ALL SEEN, WATCH ITS EYES. "New habit"
  would be bad advice there: the claw may be a fake, and running from one costs 18.
- The red nails show on fakes too, so they never give a fake away. They're also longer, so it isn't
  only a colour. A fake still has no shadow, as in Act III.
- One new hint, which stops the clock the first time the meter reaches the pin: "Red nails hit
  harder. Watch its eyes."
- The tip on a losing card names what cost the most: fakes, red nails, or used lies.

## The idea in one line

**It watched every act.** It remembers your lies like the Critic, and it fakes like the Actor.

You already know both signs, so there's little new to learn. You just have to do everything at once.

## How it plays

1. It starts like the Critic: 63%, 72%, 77%. Your first lie always works.
2. That lie sets the **pin** (Act III): the point on the meter where you run.
3. An **eye on the floor** (Act IV) marks each lie you've used. Each lie works once.
4. From the pin on, half of its claws are **fakes**. Its own eyes give it away, as in Act III: if
   they're on you, go INTO the claw.
5. It can fake **twice on each side**. So catching one fake doesn't mean the next claw is real.
6. From the pin on, a **real claw hits harder**. You can't sit and wait there any more.

| From the pin on | The claw is real | The claw is a fake |
| --- | --- | --- |
| Into the claw | READ, **-11** (new) | BETRAYED |
| To a spot with no eye | BETRAYED | TRICKED, **-18** |
| To a spot with an eye | SEEN, -11 | TRICKED, **-18** |

Before the pin, everything is the same as Act IV.

## What is new, for this act only

| | Before | Act V |
| --- | --- | --- |
| Boss health | 116 (Act IV) | **180** |
| Real claw, from the pin on | about -3 or -4 | **-11** |
| Running from a fake | -11 (Act III) | **-18** |
| Fakes on one side | no fixed limit (Act III) | **2 at most** |
| Chance of a fake, from the pin on | 75% (Act III) | **50%** |

Your health (100) and the clock (2.0 s, down to 1.2 s) stay the same. Acts I to IV don't change.

## Bot results (prototype, 2,000 fights each)

| Player | Act IV | Act V |
| --- | --- | --- |
| Random, always left, alternating | 0% | 0% |
| The plans that beat Acts I, II and III | 0% | 0% |
| The plan that beats Act IV (ignores the fakes) | 100% | **19%** |
| Perfect, 2 lies per habit at 80% | 100% | **71%** |
| Perfect, 3 lies per habit at 70% | 100% | **72%** |
| Careful person | 14% | 18% |
| Good person | 8% | 8% |
| Average person | 5% | 4% |

- **Even perfect play loses about 3 fights in 10.** Luck decides those: how often it fakes.
- **The three "person" rows are guesses.** They miss some fakes, forget some floor eyes and are
  sometimes too slow. No real player has a finished Act III or IV fight in the save.
- **Act IV is already this hard for them.** Act V is mainly harder for players who have mastered IV.

### Tricks I looked for

- Never looking at its face, but waiting in the claw until two fakes are caught: the best version
  found wins about **64%** (1,000 fights). It needs an exact script. With one fake per side it won 98%.
- With 170 health, perfect play wins 80%, a good person 12% and an average one 5%. This is the
  easier setting if 180 feels unfair.

A real run from the prototype. `*` betrayal, `~` not fooled, `?` a fake:

```
U25→U U63→U U73→L*  U47→U U60→U U68→U ?U73→U* ?U76→U* U79→R*  U59→U U66→U U71→D*
U54→L~ U41→L~  L41→L L52→L L61→L L67→L L71→R*  L55→L L62→L L68→L ?L72→L*   wins
```

## The maths

- **Habit:** the Critic's formula (decay 0.75, prior 0.25).
- **Pin:** the Actor's. First lie: `pin = c`. After that: `pin += 0.5 * (c - pin)`.
- **Watching:** there is a pin, and `c >= max(0.55, pin - 0.01)`.
- **Fake:** while watching, if this side has had fewer than 2 fakes caught, with chance 0.5.
  A fake counts as caught when you go into the claw. (The Actor also needs a lie in between. The
  Director doesn't.)
- **Lies told:** the Critic's memory. Running from a fake is not stored as a lie.

## Look

- Charcoal black velvet. Brass and bone stay.
- Its mask is **sewn together from the four masks you broke**. The Counter's forehead keeps the
  tallies. The Doubter's eye has its raised brow and diamond, on blue. The Critic's eye has its
  monocle, on plum. The Actor's jaw is green and has its smile, which gives a fake away.
- The eyes tell you if the claw is real, like the Actor's. The monocle pops off when a lie lands
  and flashes when it catches an old one, like the Critic's.
- The stitches are dull gold (`metal`), so they never look like the dark cracks you make. The seams
  keep clear of the tallies, the eyes and the mouth.
- The pieces are painted once per size and reused (`drawPatchLayer`). Drawn fresh each frame, the
  mask took 5.6 ms on the build laptop, twice the Critic's. Now it takes about 1.3 ms.
- One new sign: from the pin on, the **claw's nails turn red**, so you can see it hits harder.
- Intro: "It watched every act." / "It knows all of it."

## Steps

1. The brain and its tests, including the bot limits: the plans for Acts I to III under 1%, the
   one for Act IV under 25%, perfect play 60 to 85%.
2. The level file, the one rule for the harder claw, the hints and the tips.
3. The signs: red nails, and both kinds of eyes on screen together. Check they aren't confusing.
4. The user plays it with a plain mask. (They asked for the mask next. No fight is in the save.)
5. The patched mask, screenshots, layout check at all four sizes. Done.
