# Level 6 plan: THE CONDUCTOR

Status on 2026-12-23: **built and painted.** The user said yes to 110 health, then asked for the
mask. Difficulty is still only tested by bots: the save has no finished Act VI fight yet.
Screenshots: `docs/screens/level-6/` (`faces.png`: every mood of the mask, `first-fight.png`: the
closed spot, the hints and two lies, `fight.png`: each kind of result, `win.png`: the winning card).

To play it before Act V is won: http://localhost:5530/?act=6 (dev server only, never in the build).

## What was built, and what differs from the plan

- The real game's bots match the plan: a song of three 91%, a song of two 65%, following the claw 24%,
  people 18%, 6% and 2%, and every "wait for a high meter" plan 0%.
- **It's even tighter than the plan said.** When the song of three wins, it ends with 0.7 to 4.9
  health, usually about 3 (2,000 fights).
- **READY TO BETRAY shows as soon as it's sure (55%)**, and the 80% diamond is gone. The old mark
  told you to wait, and waiting loses here. The level file sets this (`readyLine`).
- Trying the closed spot gives a dull knock, a small bump and a shaking sign. The clock keeps running.
- The first fight teaches one song, LEFT, RIGHT, UP. It stops the clock twice: on the first closed
  spot, and on the first lie. Then it shows you the second lie.
- The tip on a losing card says if you waited too long, landed outside your song, or lied too soon.

## The idea in one line

**It doesn't count your steps. It hears your song.** It learns which move you make *after* each move.

Acts I to V all ask "where does this player like to go?" This one asks "after LEFT, what comes next?"
So one habit is not enough any more. You teach it a whole tune, then play it wrong.

## How it plays

1. **You can't go to the same spot twice in a row.** The light on your last spot is out, and that
   key does nothing. (Without this rule, holding LEFT would turn it back into Act I.)
2. So you make a song, for example LEFT, RIGHT, UP, LEFT, RIGHT, UP.
3. It has to hear each step **twice** before it's sure: the meter goes 33%, 54%, 64%.
4. When it's sure of the next note, go somewhere else. That's a betrayal, as always.
5. **Where you land matters.** Land on a spot from your song and it still "knows" what comes next,
   so you can lie again at once. Land outside it and you start from nothing.

The best plan the bots found is easy to say and hard to do: **play your song forwards, then
backwards.** One lie on every note, three in a row.

Waiting for a high meter, which worked before, loses here. It takes too many turns.

## What is new, for this act only

| | Before | Act VI |
| --- | --- | --- |
| What it learns | your favourite spot | **what you do after each spot** |
| Spots you can go to | 4 | **3** (your last one is closed) |
| Boss health | 180 (Act V) | **110** |

No fakes, no eyes on the floor, no red nails. All damage numbers are Act I's. Your health (100) and
the clock (2.0 s, down to 1.2 s) stay the same. Acts I to V don't change.

## Bot results (prototype, 2,000 fights each)

| Player | Wins |
| --- | --- |
| Random | 0% |
| Left, right, left, right, never lies | 0% |
| Waits for 70% or more before lying (any song) | 0% |
| Goes where the claw points, runs when it's sure | 24% |
| Song of 2, lies as soon as it's sure | 65% |
| **Song of 3, lies as soon as it's sure, lands inside the song** | **91%** |
| Plans 6 moves ahead (60 fights) | 100% |
| Careful person | 6 to 18% |
| Good person | 3 to 7% |
| Average person | 2% |

- **It's about as hard as Act V** (18%, 8%, 4%), but fairer: Act V's luck beats even perfect play
  3 times in 10, and here a good plan nearly always works.
- **It's tight.** The song of three usually wins with about 3 health left. One slip usually loses.
- **The "person" rows are guesses**, as before. No real player has finished Act III, IV or V in the save.

### The easier setting

With 100 boss health a careful person wins 12 to 31% and a good one 8 to 13%. But then just
following the claw wins 65%, so you could win without ever thinking of a song. That's why the plan says 110.

A real run from the prototype. `*` betrayal, `~` not fooled. The song is RIGHT, UP, LEFT:

```
U25→L~ R33→R L33→U~ R33→L~ R54→R U54→U L54→L  R64→U* L64→R* U64→L*
R48→R U48→U L48→L  R57→U* L57→R* U57→L*
R46→R U46→U L46→L R54→R U54→U L54→L  R60→U* L60→R*   wins with 3 health
```

## The maths

- One Counter for each spot you can come from. After `last -> move`, only the row for `last` changes:
  every weight in it `*= 0.85`, then `row[move] += 1`.
- `p[d] = (row[d] + 0.72) / (sum of the row + 0.72 * 3)`, over the three open spots.
- The guess is the highest `p` (random if tied), and the confidence is that `p`. "Sure" is still 55%.
- 0.72 is chosen so that hearing a step once shows 54%, just under the line. With 0.5, one step was
  enough to make it sure, and random play won 7%.
- Too slow: it learns nothing, and your last spot stays the same.
- First turn: all four spots are open and it guesses at 25%.

## Look and sound

- Walnut brown, like an orchestra pit. Brass and bone stay.
- **Its eyes are closed: it listens.** They open wide when a lie lands.
- Its mask is **a violin with a face**. The lower half is varnished wood (`paint`) with a thin double
  line along its edge, some grain, and a curly f-hole on each cheek. It has long swept brows and a
  curled moustache. One tip of the moustache lifts when it smirks.
- The f-holes have a round dot at each end, so they never look like the dark cracks you make. The
  forehead stays bare bone, so the tallies are easy to read.
- It takes about 2.5 ms to draw on the build laptop, close to the Critic's 2.0 ms.
- The tallies on its forehead show only what it expects after your **last** move, so they change
  every turn. The row for the closed spot is empty.
- The closed spot is dark with a line through it, so it isn't only a colour.
- **Each spot has its own note**, so you hear your song. It's only extra: the game is fully playable on mute.
- Intro: "It doesn't watch you. It listens." / "Play it a song. Then play it wrong."

## Things to watch

- The closed spot must be obvious in 1.2 seconds, on a phone too. If people press it and feel
  ignored, add a small shake and a dull knock. (Added from the start.)
- "What comes next" is a new thought. The first fight needs clear hints: "Go LEFT, RIGHT, UP. Then
  again." and "It knows the next note. Go another way."

## Steps

1. The brain (`src/brains/conductor.js`) and its tests, with bot limits: random and "waits for 70%"
   under 1%, following the claw under 35%, the song of 3 between 80 and 97%.
2. The level file and the closed spot: engine, keys, swipes and taps.
3. The signs: the dark spot, the changing tallies, the four notes, the hints and the tips.
4. The user plays it with a plain mask. (They asked for the mask first. No fight is in the save.)
5. The painted mask, screenshots, layout check at all four sizes. Done.
