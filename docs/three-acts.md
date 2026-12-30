# Three acts, one story

Status on 2026-12-30: **online, in place of the ten old acts.** Hardly played by people yet: the numbers below come from bots, and the sizes of their mistakes are guesses.

The user played the ten acts and said: they are all the same, and there is no thrill. That was true (one stage in ten
colours, and good play meant being hit in up to 82% of turns for about 3 health). Now there are three different games:

| Act | Where | What you do | The story |
| --- | --- | --- | --- |
| I. The Claw | the red theatre | stand under the claw and jump out at the last moment | its mask cracks, and it runs |
| II. The Chase | roofs at night | run, dodge chimneys, slip under the claw it throws | you catch it, and you both fall |
| III. The Mirror | a hall of mirrors | *you* hold the claw, and it hides from you | it has your face; you put on its mask |

## The same in every act

- **It learns you.** It shows where it thinks you'll go, and how sure it is.
- **Close call:** go along with it until the last moment (the ring turns gold). No damage, and your lie grows: x2 ... x5.
- **The lie:** when it's sure, do something else. The bigger the pot, the bigger the hit.
- **Danger:** one mistake costs 9 to 20 health and the whole pot.
- **It gets angry** at two thirds and one third of its health: faster, new light, more drums.
- **One last blow** in slow motion. Miss it, and it stands up again.

## What ties them together

- One boss. The cracks from Act I are still in its mask in Act II, and the real one in Act III has a crack too.
- It remembers you. Act II starts with your favourite way from Act I. Act III runs the way you ran, and its last question is
  "Where would you run?" The answer is the way you used most.
- A short scene between the acts. Any key skips it.

## How hard (400 games each, `node dev/showBots.mjs`)

| Player | Act I | Act II | Act III |
| --- | --- | --- | --- |
| Presses anything | 0% | 0% | 0% |
| Only plays safe, never lies | 0% | 0% | can't |
| Knows the rules, bad timing | 93% | 83% | 86% |
| Knows the rules, okay timing | 100% | 100% | 98% |

Real people are worse than these bots while they learn. After two losses in a row the card offers a slower game.
If it's too easy: `hit`, `window` and `lie` at the top of `src/show/claw.js`, `chase.js` and `mirror.js`.

## Where things are

- `src/show/`: the rules (`claw.js`, `chase.js`, `mirror.js`), the stages (`...View.js`), the words (`acts.js`), the screen that
  plays them, the scenes, the end card, INVITE FRIENDS and the progress (`run.js`).
- `tests/show.test.js`, `dev/show.js` (plays by itself, takes pictures), `http://localhost:5530/?act=2`.
- The ten old acts are still in the folder (`src/levels`, `src/brains` and their screens) but the game doesn't use them.
  They can go once the user likes the three acts.
