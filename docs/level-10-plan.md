# Level 10 plan: YOU

Status on 2026-12-29: **built.** Only step 5 is open: no person has played it yet, so the difficulty is only
tested by bots. Pictures: `docs/screens/level-10/`.

## The idea in one line

**Every lie you tell, it tells you back.**

Act IX ends with your own face under the last mask. So the last boss is you. For nine acts something guessed where
you would go. Now you get the claw, and you have to guess yourself.

## How it plays

The fight goes back and forth between two scenes.

1. **It guesses you.** This is Act I again: repeat a habit, wait until it's sure, lie. Each lie must go to a new spot
   (the eyes on the floor, as in Act IV).
2. **You guess it.** The claw is yours. It runs the way you just did: your habit, and then your lies, **in the same
   order**. Press where it will go.

Each round is longer: **one lie, then two, then three.** In the third round it becomes your **reflection**: where you
went LEFT, it goes RIGHT.

The keys help you learn it. In scene 2 you press what you pressed in scene 1. You only need to see *when* it lies.

### When you hold the claw

| | It repeats your habit | It tells your lie |
| --- | --- | --- |
| **You strike the habit** | a small hit on it | IT FOOLED YOU: you lose what it would have lost |
| **You strike your lie's spot** | TOO SOON, -11 | **CAUGHT**: the same damage as a betrayal |

What you can see, all from earlier acts:

- **The meter:** its habit, and how strong it is (Act I).
- **A mark on the meter:** how sure it was when you told that lie. It can only lie from there on (Act III).
- **Its face:** it looks straight at you and smiles when it's about to lie (Act III).
- **The eyes on the floor:** the spots you lied to (Act IV). They don't show the order. **That's what you must remember.**

The new skill is **knowing your own lies**. A clever, messy lie works on it just as well as a simple one, but then you
have to remember it.

## Bot results

Boss health 320, 2,500 fights each, measured in the finished game (the prototype gave the same picture).

| Player | Wins at 320 |
| --- | --- |
| Random, or always the same move | 0% |
| Always tells the same lie | 0% |
| With the claw, always strikes the habit | 0% |
| Knows when it lies, but not which lie comes next | 15% |
| Watches the meter, but never its face | 29% |
| Forgets the reflection in round 3 | 67% |
| **Knows its own lies** | **100%**, with about 37 health left |
| Careful person | 58% |
| Good person | 13% |
| Average person | 1% |

- Act IX had 44 / 17 / 3% for the three people. So on paper this is easier for a careful player and harder for everyone else.
- **The "person" rows are guesses**, and weaker ones than before: nobody has tested how often people mix up left and
  right in a hurry. I assumed as often as their other mistakes (5, 12 and 25%).
- A win takes about 40 turns: 18 running and 22 with the claw. Act IX has about 27, so this is the longest act.
- Nearly every win comes in the third round, with the claw in your hand.

### Tricks I looked for

- **Playing a winning run by heart:** a typical one wins 0%, the best about 3%.
- **Fixed rhythms:** of 21,840, none wins.
- **Never looking at its face** won 77% at first. Now it lies half the time past the mark, not three times in four, and
  striking too soon costs 11, not 6.

### What I tried first

- **No reflection:** a careful player won 63%. It's also a weaker ending.
- **The reflection from round 2:** 55% for a careful player, but there would be no round to learn the scene before it flips.
- **More boss health (380):** harder, but 47 turns long, and it ends in the wrong scene.

A real run from the prototype. `*` is a lie that landed (or was caught) and its damage. In round 3, L and R are swapped:

```
Round 1   you run   U U L*26                          your claw   U U U L*25
Round 2   you run   U U L*21  U U D*20                your claw   U U U L*23  U U D*21
Round 3   you run   U U L*20  U U D*19  U U U R*23    your claw   U U U R*24  U U D*21  U U U     wins with 31 health
```

## How it looks now

- **Who runs:** white is you, black is your reflection. When the claw changes hands the figure turns over like a card.
- **Your claw** waits at the lower right and flies to the spot you press. Two footprints and a pale light show the habit's
  spot; red is still only for its claw.
- **Its face has no mouth.** A wide smile and big eyes mean this one is a lie. Half a smile means it got you.
- **The meter** says ITS HABIT · STRIKE THERE, and from the pin on MAY LIE · WATCH ITS FACE.
- **Round 3** puts a round mirror behind the figure. The page flips, and the eyes on the floor change places with it.
  When you win there, the mirror breaks.
- **First fight:** the clock stops the first time for the claw, for its lie, for a used-up lie and for the mirror. If you
  don't reach the mirror, the hints come back next time.
- **The tip on the poster** names what cost you most: its smile, the order, the mirror, striking too soon, or an old lie.

## The maths

- **Scene 1:** Act I's Counter (decay 0.8, prior 0.25), Act I's damage. A spot you already lied to *this round* costs 11.
- **Scene 2:** the same memory goes on, now counting its moves. It repeats your habit until the meter reaches the point
  where you told that lie. From there it lies with a chance of 1 in 2 each turn. Then comes your next lie.
- A right strike on the habit costs it 1 + 10 x (1 - c), as when it reads you. A caught lie costs it 65 x c^3, as in a
  betrayal. If it fools you, **you** lose 65 x c^3 (about 19 to 29).
- After scene 2 all your lies are free again.
- In round 3 the whole memory is flipped left to right when you get the claw, and flipped back after it.
- READY TO BETRAY shows at 65%. Lying a little early is the better plan here.
- Your health (100) and the clock are the same as before. Acts I to IX don't change.

## Look and sound

- **No colour.** Every other act has its own velvet. This one is black, with bone, brass and the red glow of the claw.
- **The mask is your own face:** the round white head from the end of Act IX. It fills up with cracks like the others.
- **Each change of scene stops the clock for about a second:** THE CLAW IS YOURS / IT HAS THE CLAW. In your scene the
  small figure on the stage is black, so you can always tell who is running.
- In round 3 the card says IT'S YOUR REFLECTION, and the stage flips like a page.
- Sound: your own nine-act sounds, but its steps answer yours. The game stays fully playable on mute.
- Intro: "It has your face." / "Every lie you tell," / "it tells you back."
- Posters: **YOU KNEW YOU** when you win, **YOU FOOLED YOU** when you lose.
- **The ending:** the light goes out. When it comes back, your figure is alone on the stage and puts on a mask. It's the
  Counter's, from Act I. THE END. (About five seconds, and any key skips it.)

## Things to watch

- **The swap may confuse people.** You've learnt for nine acts to avoid the claw, and now you are the claw. The hints of
  the first fight must stop the clock at the first swap and at the first lie.
- **The reflection under time pressure** may be too much. If it is, the first thing to try is a slower clock in round 3.
- **It's long.** If it drags when you play it, I'd make every caught lie hurt more and keep the three rounds.
- This is the first act that needs new rules in the engine (you strike, it runs). They go next to the old ones, and the
  tests of Acts I to IX must stay green.

## Steps

1. Done. The rules and the brain (`src/brains/you.js`), with tests and bot limits: careless players 0%, the full plan over
   95%, never looking at its face under 35%, a typical run by heart under 5%.
2. Done. The fight: the claw in your hand, the black figure, the change of scenes, the reflection.
3. Done. The words, the hints, the tips, the posters.
4. Done. The ending.
5. **Open:** the user plays it.
6. Done. The final paint, screenshots, and the layout check at all four sizes.
