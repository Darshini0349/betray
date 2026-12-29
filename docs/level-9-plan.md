# Level 9 plan: THE UNDERSTUDY

Status on 2026-12-23: **built.** Only step 5 is open: no person has played it yet, so the difficulty is only
tested by bots. Pictures: `docs/screens/level-9/`.

## The idea in one line

**It knows everyone's part. Fool it, and it puts on another mask.**

In a theatre, an understudy learns all the roles in case someone can't go on. This one wears the masks you
already broke, one at a time, and thinks the way each one did.

## How it plays

1. It wears one mask at a time. That mask's old rules count: the Doubter expects lies, the Actor fakes, and so on.
2. **When a lie lands, the mask falls** and it puts on the next one. You can always see which one is next.
3. **It has been watching from the wings.** All masks share one memory. A lie you told the Actor is an old lie for
   the Critic, and part of your song for the Conductor.

The new skill is **planning for the next mask**. The best trick turns Act IV around: tell the *same* lie again and
again. The Conductor hears that as a song, so it's already sure when it arrives. But the Critic comes right after
it, and it has seen that lie, so you need a new one saved.

## The masks

| Mask | What to remember | Reminder on screen |
| --- | --- | --- |
| The Counter | always first in a round | repeat, then lie |
| The Doubter | if it expects a lie, don't lie | EXPECTS A LIE? DON'T |
| The Actor | if its eyes are on you, the claw is fake | WATCH ITS EYES |
| The Prompter | lie about the place or the time | EARLY OR LATE |
| The Conductor | your last spot is closed | YOUR LAST SPOT IS CLOSED |
| The Critic | no lie twice | NO OLD LIES |

- The Doubter, the Actor and the Prompter are **shuffled** every round. The Conductor and then the Critic always
  come last.
- The Director isn't there because it's already a mix of masks. The Twins aren't because they need two faces.
- **Boss health 220**, one bar. Your health (100), the damage and the clock are the same as in the earlier acts.
  Acts I to VIII don't change.

## Bot results

From the finished game, 3,000 fights each.

| Player | Wins at 220 |
| --- | --- |
| Random, or always into the claw | 0% |
| Plays every mask like Act I | 0% |
| Knows every mask, except the Critic | 0% |
| Knows every mask, except the Prompter / the Doubter | 11% / 16% |
| Knows every mask, except the Conductor / the Actor | 28% / 74% |
| Knows every mask, but doesn't plan ahead | 35% |
| **Knows every mask and plans ahead** | **94%**, with about 16 health left |
| Careful person who plans ahead | 44% |
| Good person who plans ahead | 17% |
| Average person who plans ahead | 3% |

- That's easier than Act VIII for a careful player who plans ahead (27% there).
- The person rows are a little higher than in the prototype (40, 11 and 1%), because of one rule I made fairer: only the
  Prompter's mask cares *when* you move. Under the other masks every move counts as early.
- The "person" rows are guesses. They include mixing up the masks now and then, but nobody has tested that.
- A win takes about 27 turns and 11 lies. Act VII is close (26 turns, 10 lies); Act VIII has 29 turns and 5 crashes.

### Tricks I looked for

(The numbers here and in the next part are from the prototype. A test in the game keeps a typical memorised run under 15%.)

- **Playing a winning run from memory, without looking.** With the masks always in the same order (and 200 health)
  this won 68%, so I shuffled them. Now the best memorised run wins 38% and a typical one 6%. (I hadn't tested this before. In Act VIII
  it always works, if you learn 29 moves by heart.)
- **Short fixed rhythms:** of about 2,900, none wins.

### What I tried first

- **Shuffling everything.** Some orders were nearly impossible, even for a perfect player. With the Conductor and
  the Critic last, all six orders are fair (99 to 100% for a perfect player, tested at 180 health).
- **Separate memories**, where a mask only knows what it saw itself. Every mask then starts from nothing, and even the
  best plan wins 0% at this health. The shared memory helps you too.

A real run from the prototype. The habit is LEFT. `*` is a lie that landed and its damage, `~` means late:

```
Counter  L L L U*31     Prompter  L L~*11     Actor  L U*27     Doubter  L L*35     Conductor  D*17     Critic  L L L L R*27
Counter  U*14           Actor  L L L U*20     Prompter  L L~*12     Doubter  L*12     Conductor  U R*25     wins with 21 health
```

## The maths

- **Habit:** Act I's Counter (decay 0.8, prior 0.25), one for all masks. The Critic uses it too (its own was 0.75).
- **On top of it**, each mask's own rule with its old numbers: the Doubter's lies, the Actor's pin and fakes, the
  Critic's list of old lies, the Conductor's song, and the Prompter's early and late.
- All of these learn on every turn, whichever mask is on. A mask changes only when a lie lands.
- Running from a fake or telling the Critic an old lie costs 11, as in Acts III and IV.

## Look and sound

- The masks are the ones you know, already painted. The only new face is its own: **a plain paper mask**, seen for a
  moment each time one falls.
- **Each change stops the clock for about a second.** The old mask drops, the new one goes on, and its name and
  reminder show. So you always have time to see who you're facing.
- The next mask waits small at the side of the stage, with its name.
- Each mask brings its own signs: the eye on the floor, the closed spot, EARLY and LATE on the ring, the pin.
- Moss green velvet. Brass and bone stay.
- Sound: a wooden clack when a mask lands on its face. The game stays fully playable on mute.
- Intro: "It knows everyone's part." / "It has been watching you from the wings."
- **When you win, the last mask falls and the face under it is yours.** That sets up Act X, the last act.

## Things to watch

- **It may feel like a replay of old bosses.** That's the biggest risk. The shared memory is what makes it new, so
  the game has to show it: the old marks must stay on the forehead when the mask changes.
- **Six sets of rules in one fight is a lot.** The stop at every change and the reminder are there for that.
- It leans on the earlier acts, and as far as the saves show, nobody has beaten Acts III to VIII by hand yet. If one of them is unclear, this
  act will be too.
- ~~The map is getting slow.~~ Fixed: 4 ms a frame with eight acts open (it was 15 to 18), 8 while the pointer moves.
  A change of masks in the fight takes 5 to 9 ms a frame.

## Steps

1. (done) Make the map fast again: draw each mask once and reuse the picture.
2. (done) The brain (`src/brains/understudy.js`) and its tests, with bot limits: careless players under 1%, the full plan
   over 85%, a typical memorised run under 15%.
3. (done) The fight: changing masks, each mask's own signs, and the next one waiting at the side.
4. (done) The words, the hints, the tips, the cards and the paper face.
5. **The user plays it.**
6. (done) Screenshots, and the layout check at all four sizes.
