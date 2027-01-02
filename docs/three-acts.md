# Three acts, one story

Status on 2026-12-30: **online, in place of the ten old acts.** Hardly played by people yet: the numbers below come from bots, and the sizes of their mistakes are guesses.

The user played the ten acts and said: they are all the same, and there is no thrill. That was true (one stage in ten
colours, and good play meant being hit in up to 82% of turns for about 3 health). Now there are three different games:

| Act | Where | What you do | The story |
| --- | --- | --- | --- |
| I. The Claw | the red theatre | go where the claw waits: it strikes at once and learns you; then go somewhere else | its mask cracks, and it runs |
| II. The Chase | roofs at night | run, dodge chimneys, slip under the claw it throws | you catch it, and you both fall |
| III. The Mirror | a hall of mirrors | *you* hold the claw, and it hides from you | it has your face; you put on its mask |

## The same in every act

- **It learns you.** It shows where it thinks you'll go, and how sure it is.
  It starts with some doubt that fades as it gets to know you (`doubt` in `src/show/shared.js`): one move never makes it
  sure. The same way again and again gives 25, 46, 58, 66, 71 ... 87%. (Until 2026-12-31 one move gave 63%, and in the
  first turns it said 59% and was right 46% of the time.)
- **Going along with it** makes your lie grow: x2 ... x5. In Act I that costs a small hit (3 to 5 health) and it happens in the
  same moment you press. In Acts II and III you must slip away at the last moment: a close call, no damage.
  (Until 2026-12-31 Act I had a closing ring and "NOW!" too. The user found it too slow: the claw must answer the press.)
- **The lie:** when it's sure, do something else. The bigger the pot, the bigger the hit.
- **Danger:** one mistake costs 9 to 20 health and the whole pot.
- **It gets angry** at two thirds and one third of its health: faster, new light, more drums.
- **Music** (`src/audio/music.js`, made in code): every act has its own tune. Act I: a slow walk and a music box. Act II: it runs, with strings that climb. Act III: a hollow hum and glass bells, two beats forwards, then the same two backwards. In all three, one more high note joins for every step of your lie, and the same tense sound means NOW: Act I and II, a lie works (the same rule as the golden edges, so never with NO METER, a closed way, or while the Actor may be faking); Act III, the glass is breaking. Silence before the last blow. On/off in Settings.
- **Vibration** (`src/input/buzz.js`, Android only: iPhone browsers can't): only when something touches. A tick when it learns you, one buzz when it gets you, tap-and-buzz when your lie lands (longer for a bigger lie), the longest for the last blow. On/off in Settings, and the switch is only there on a phone that can do it.
- **One last blow** in slow motion. Miss it, and it stands up again.

## The other bosses of Act I

They open on the PLAY card once Act I is won. Same stage, same presses, but each one predicts and attacks in its own way,
so each one has to be fooled in its own way. They aren't part of the story, and the Counter (the first boss) is unchanged.

| Boss | What it learns | How it attacks | How to beat it |
| --- | --- | --- | --- |
| The Counter | where you go most | one honest claw | go there until it's sure, then go somewhere else |
| The Conductor | the order you go in, up to three moves back | hides its claw until it's sure; your last spot is closed | play it a pattern, and break it when the claw comes out |
| The Actor | where you go most | after your first lie, about half its sure claws are empty | look at its eyes: on the claw = real, run; on you = fake, walk in |
| The Twins | one your habit, one your last move | two claws; while they agree nothing hurts them | step away once so they split, then dodge both: they crash (x1.8) |

No boss knows your move before you make it, and everything it decides can be seen on the stage.

200 games each, a player with 12% and 3% slips (`tests/bosses.test.js` keeps these true):

| Boss | Presses anything | Played like the Counter | Played its own way |
| --- | --- | --- | --- |
| The Conductor | 2% | 3%, 4% | 90%, 99% |
| The Actor | 0% | 46%, 57% | 95%, 100% |
| The Twins | 0% | 0%, 0% | 85%, 100% |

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
| Knows the rules, slow and clumsy | 83% | 82% | 87% |
| Knows the rules, okay timing | 99% | 100% | 98% |

Real people are worse than these bots while they learn. After two losses in a row the card offers a slower game.
If it's too easy: `grab` in `src/show/claw.js`, `hit`, `window` and `lie` in `chase.js` and `mirror.js`, all at the top.

## Fair difficulty

After every fight the game measures how you did (`src/show/fair.js`): turns without a mistake, tries to fool it that
worked, how fast you act, and how the fight ended. That moves one number, your level, from -1 to +1:

| Level | Time to choose | A mistake costs |
| --- | --- | --- |
| -1, the most help | x1.35 | x0.65 |
| 0, the normal game | x1 | x1 |
| +1, the hardest | x0.82 | x1.25 |

- **Slowly:** at most 0.3 down after a lost fight and 0.15 up after a won one. Never harder after a loss, never easier after
  a win, and never during a fight. The first try at an act or boss is never harder than normal.
- **No cheating:** the boss's mind doesn't know the level. Same moves, same guesses, same fakes, same damage from your lies.
- **The player decides:** Settings can switch it off, and it never takes time away from Slower timer or SLOWER. The card
  after a fight says what changes.
- Only for the Conductor a mistake changes less (`swing` in `minds.js`): its many small prices add up.

24 fights in a row, 150 players of each kind (`node dev/fairBots.mjs`). Won in the normal game -> in fights 11 to 24:

| Player | The Counter | The Actor | The Twins | Act II | Act III |
| --- | --- | --- | --- | --- | --- |
| Presses anything | 0% -> 0% | 0% -> 0% | 0% -> 0% | 0% -> 0% | 0% -> 0% |
| Beginner, many mistakes | 7% -> 48% | 18% -> 52% | 23% -> 54% | 13% -> 66% | 24% -> 75% |
| Slow and clumsy | 83% -> 73% | 77% -> 69% | 85% -> 69% | 83% -> 64% | 85% -> 74% |
| Good | 100% -> 96% | 100% -> 99% | 100% -> 96% | 100% -> 100% | 98% -> 75% |

The Conductor hardly changes (beginner 75% -> 70%, good 99% -> 96%).

## What kind of player you are

Every fight writes down your moves in order, one letter each: went along, lied, or lied too early (`run.diary`, at most 96
characters, about four fights). `src/show/profile.js` reads it and works out:

- how often you go each way, and how often you change direction (not against the Conductor: there you must)
- when you lie, where your lies go, and how many came too early
- the sequence you repeat most (2 to 5 moves, at least 30% of all your moves, so chance doesn't count)
- your kind, once it has seen 15 moves:

| Kind | How it plays |
| --- | --- |
| The Shadow | almost never lies |
| The Spark | lies before the boss is sure |
| The Wind | always somewhere else, also without a lie |
| The Clock | the same sequence again and again |
| The Spider | goes along for about 3 moves or more, then lies |
| The Fox | everything between these |

The card after a fight and the acts card say "You play like THE FOX". WHY? shows the numbers (`profileCard.js`).
It only watches: no boss and no rule reads it. Moves the live help told you to make don't count, and Act III doesn't
either, because there you hold the claw. `node dev/typeBots.mjs` shows what it makes of the test players.

## The fight report

Every fight also writes down each turn: where it waited, how sure it was, where you went and what that cost
(`state.log`, written by `note` in `shared.js`). `src/show/report.js` counts it afterwards, `reportCard.js` shows it:

- how often it guessed you (only moves it had a guess for; the Actor's fake claw is right when you run)
- how many lies worked, of how many tries, and the hardest one
- the fight move by move: a bar per turn, higher when it was surer. Touch a bar, or use the arrow keys, to read that move
- where it expected you, and what cost you the most health

In Act III you are the hunter, so it shows your hits and where the mask hid. REPORT is on the cards after a fight, on the
acts card and the end card; after a won act it is a button in the corner of the scene, and the scene waits.
Only the last fight is kept, until the game is closed; it is not in the save. It only watches: no rule reads it.
`node dev/reportBots.mjs` prints the reports of a few test players.

## One Life

One health bar, one fight after another, until something gets you (`src/show/oneLife.js`, cards in `lifeCard.js`). It opens
when Act I is won, on the PLAY card, and only uses acts you have won. Every round brings everybody once, in a new order, with
the roofs and the mirrors spread out. Your health stays as it is; nothing is given back.

Different from the normal fights are only these numbers (`LIFE`): your lies hurt twice as much (short fights), going along
with the claw costs 1 instead of 3 to 5 (in Act I that is how you play, not a mistake), and every fight gives 3% less time and
5% dearer mistakes. Special rules: one from fight 3 on, two from fight 7 on. No powers, and the fair level stays out of it, so
records can be compared. The record (`run.life.best`) is saved after every fight.

How many bosses they fool, 300 runs each (`node dev/lifeBots.mjs`), with all three acts won:

| Player | Half of them get | The best 10% |
| --- | --- | --- |
| Presses anything | 0 | 1 |
| Only plays safe, never lies | 0 | 0 |
| Beginner, many mistakes | 1 | 2 |
| Knows the rules, slow and clumsy | 3 | 5 |
| Knows the rules, okay timing | 5 | 6 |
| Good | 6 | 8 |

## Reasons to play again

All three open once Act I is won, on the card behind PLAY.

**Fights I, II and III.** Each other boss of Act I has three, and so do Acts II and III (their fight I is the one in the story).
II opens when you win I, III when you win II. The harder ones add a rule that changes what you do (`src/show/twists.js`); the boss still never knows your move before you make it:

| Rule | What it does | Where |
| --- | --- | --- |
| SECOND CLAW | when it's sure, a second claw guards the next best spot | Conductor II, III |
| NO METER | it hides how sure it is; its smile tells you | Actor II, III |
| THIRSTY | a hit heals it 1, a real mistake 8 (in Acts II and III every hit is a mistake) | Conductor III, Actor III, Twins II, III |
| FAST HANDS | x0.8 the time to choose | Twins III |
| GLASS | everything hurts x1.5, you and it | only in the daily |
| TWO CLAWS | when it's sure, claws at the way it expects and the next best one: one way is free | Chase II, III |
| BROKEN ROOF | 3 times in 10 a way is closed, and its claws take the other two: don't lie, slip under one | Chase III |
| DARK GLASS | while you hold your claw the mirrors are dark: you see it when it leaps, and where you point | Mirror II, III |
| MOVING MIRRORS | after a leap the two mirrors you don't point at change places, once or twice: follow the right one | Mirror III |

200 games each (`node dev/rankBots.mjs`), slow and clumsy player / good player:

| Boss | I | II | III |
| --- | --- | --- | --- |
| The Conductor | 87% / 98% | 83% / 99% | 47% / 84% |
| The Actor | 67% / 100% | 62% / 100% | 39% / 100% |
| The Twins | 81% / 100% | 63% / 100% | 65% / 97% |
| The Chase | 80% / 100% | 50% / 100% | 25% / 100% |
| The Mirror | 84% / 98% | 36% / 92% | 23% / 92% |

Bots see a free spot at once and don't feel time pressure, so SECOND CLAW and FAST HANDS are harder for people than these numbers.
The first THIRSTY healed 3 for every hit: even a perfect player won 0 to 2%. A test keeps every fight winnable.
The first BROKEN ROOF had one claw next to the closed way, so one way was still free: III was no harder than II (48% and 51%).
On the roofs the slow player sometimes sees only the first claw. How often (20%) is a guess. With all the help of fair
difficulty they win II 97% and III 92% of the time.

In the dark the slow player loses sight of it in 20% of the leaps and swaps, also a guess. With all the help they win II 81%
and III 64% of the time. Whoever doesn't follow it, but points at one mirror after the other to look, does about as well in II
and worse in III (13%). Things we tried for the Mirror and dropped:

- It learns how strong your claw is when you strike, and steps aside: needs exact timing, and the slow player won 14%.
- False reflections from the start: no harder than I.
- Always two swaps: that puts everything back where it was, so you could look away.

In the daily (400 games each, slow and clumsy player / good player):

| Rule | The Chase | The Mirror |
| --- | --- | --- |
| TWO CLAWS / DARK GLASS | 54% / 100% | 35% / 87% |
| BROKEN ROOF / MOVING MIRRORS | 50% / 100% | 64% / 96% |
| THIRSTY | 72% / 100% | 70% / 96% |
| GLASS | 77% / 100% | 82% / 94% |

The good player often ends the Chase with 100 health, so it's a weak day for comparing scores. No FAST HANDS there: it is only speed.

**Powers** (`powers.js`). Beating a boss gives you its power. You take one into a fight, in any act, and use it once with the
button bottom left or Space. Win that boss's fight II, and you can use it twice.

| Power | From | What it does |
| --- | --- | --- |
| SLOW TIME | the Conductor | half speed for 8 seconds |
| STAND-IN | the Actor | for 3 moves nothing can hurt you |
| DOUBLE LIE | the Twins | the next lie hits twice as hard |

**The daily challenge** (`daily.js`). The date picks one of six fights (the four of Act I, the Chase and the Mirror, each once in six
days), one rule, a power to borrow and the boss's luck. It is open once Act I is won: if you never saw the act, the live help comes first.
Until 1 January 2027 there were only the four of Act I, and those days stay as they were (`SINCE`). The Chase doesn't know you yet there,
and the Mirror leaps alike for everyone; only its last question is about your own ways. So it is the same
fight for everyone, and it works without internet. A new one starts at midnight on the player's own clock. Fair difficulty
stays out of it (only Slower timer counts), so it is hard for a beginner. Your result is the health you have left; it counts
the days in a row, and you can share it. `http://localhost:5530/?day=20819` opens the one of a day.

## Where things are

- `src/show/`: the rules (`claw.js`, `chase.js`, `mirror.js`), the stages (`...View.js`), the words (`acts.js`), the screen that
  plays them, the scenes, the end card, INVITE FRIENDS and the progress (`run.js`).
- `twists.js`, `powers.js`, `powerButton.js`, `daily.js`, and the cards `bossCard.js`, `powersCard.js`, `dailyCard.js`.
- `fair.js` (fair difficulty), `profile.js` and `profileCard.js` (what kind of player you are), `report.js` and
  `reportCard.js` (the fight report).
- `minds.js` (how each boss of Act I thinks and attacks) and `bosses.js` (their faces, colours and words).
- `tests/show.test.js`, `tests/bosses.test.js`, `dev/show.js` (plays by itself, takes pictures), `http://localhost:5530/?act=2`,
  `http://localhost:5530/?boss=actor` (also `conductor`, `twins`).
- The ten old acts are still in the folder (`src/levels`, `src/brains` and their screens) but the game doesn't use them.
  They can go once the user likes the three acts.
