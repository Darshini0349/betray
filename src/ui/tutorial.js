// The hints on a level's first fight: one short line per turn, from level.tutorial.
//
//   step: { text, untilSure?, untilDoubt?, untilPin?, untilWatch?, untilFake?, untilSeen?, untilClosed?, untilSplit?, untilCrash?, untilSwap?, waitText?, patience?, hold?, must?, time?, textEarly?, wait? }
//   untilSure:  wait until it's sure (at or over the BETRAYAL line)
//   untilDoubt: wait until it expects a lie, and is sure of it
//   untilPin:   wait until it has seen you run (the pin is on the meter)
//   untilWatch: wait until the meter reaches the pin (from there a claw may be fake)
//   untilFake:  wait until it fakes
//   untilSeen:  wait until it's sure and has seen this many ways out (and one is still left)
//   untilClosed: wait until a spot is closed (Act VI, from your second move on)
//   untilSplit: wait until both Twins are on one spot and past the level's ready line (Act VIII)
//   untilCrash: wait until the Twins disagree and are both sure (Act VIII)
//   untilSwap: wait until it wears another mask than its first one (Act IX)
//   While waiting, show waitText (or nothing). After `patience` turns (default 4) of waiting,
//   the player has gone their own way: stop. "{habit}" in a text becomes your habit (LEFT...),
//   "{free}" a way out it hasn't seen yet (Act VIII: free of both claws), "{guess}" where the claw is.
//   With level.song (Act VI): "{next}" is the note after your last one, "{skip}" the one after
//   that (never the claw's spot, never the closed one).
//   With an act that guesses early or late (Act VII): "{when}" is the half it expects (EARLY, LATE).
//   When the claw is yours (Act X): "{lie}" is where its lie goes. untilClaw, untilLying and untilMirror
//   wait for that scene, that smile and that reflection.
//   With an act that wears masks (Act IX): "{remind}" is what to remember about this one.
//   time: the hint is about moving in one half, 'same' as it expects or the 'other' one. The clock
//         stops in that half. If it's the late one, `wait` shows until the tick, moves before it
//         don't count, and then the step's text shows (see `waiting`). `textEarly` replaces the
//         text if it's the early one.
//   hold: the dodge clock waits until you move, so there's time to read and look.
//   must: can't be missed. It shows the first time it's ready, even if the steps before it were
//         skipped; if the fight ends first, the hints come back next fight (see `owed`).
//
//   const tut = createTutorial(level, { onDone });
//   const hint = tut.next(turn); // turn = fight.startTurn(); then check tut.holding

import { DIRECTIONS, directionLabel } from '../engine/directions.js';

export function createTutorial(level, { on = true, onDone } = {}) {
  const steps = level.tutorial ?? [];
  const th = level.rules.betrayalThreshold;
  let active = on && steps.length > 0;
  let index = 0;
  let since = 1; // the turn the current step started on
  let quiet = false; // they went their own way: only a `must` step may still speak
  let holding = false;
  let waiting = null;

  const freeWay = (turn) => DIRECTIONS.find((d) => d !== turn.guess && d !== turn.second?.guess && !turn.seen?.includes(d));
  const song = level.song ?? DIRECTIONS;
  const nextNote = (turn) => song[(song.indexOf(turn.closed) + 1) % song.length]; // (off the song: back to its start)
  const skipNote = (turn) => [...song, ...DIRECTIONS].find((d) => d !== turn.guess && d !== turn.closed);
  const ready = (step, turn) => {
    if (step.untilLying) return Boolean(turn.lying);
    if (step.untilMirror) return Boolean(turn.mirrored);
    if (step.untilClaw) return turn.role === 'claw';
    if (step.untilSplit) return turn.second?.guess === turn.guess && turn.confidence >= level.readyLine;
    if (step.untilCrash) return Boolean(turn.second) && turn.second.guess !== turn.guess && Math.min(turn.confidence, turn.second.confidence) >= th;
    if (step.untilSwap) return Boolean(turn.part) && turn.part !== Object.keys(level.masks)[0];
    if (step.untilClosed) return Boolean(turn.closed);
    if (step.untilSeen) return turn.confidence >= th && (turn.seen?.length ?? 0) >= step.untilSeen && Boolean(freeWay(turn));
    if (step.untilFake) return Boolean(turn.fake);
    if (step.untilWatch) return Boolean(turn.watch);
    if (step.untilPin) return turn.pin != null;
    if (step.untilDoubt) return turn.doubting && turn.confidence >= th;
    if (step.untilSure) return turn.confidence >= th;
    return true;
  };
  const words = (text, turn) =>
    text
      ?.replace('{habit}', directionLabel(turn.habit ?? turn.guess))
      .replace('{free}', directionLabel(freeWay(turn) ?? turn.guess))
      .replace('{guess}', directionLabel(turn.guess))
      .replace('{lie}', directionLabel(turn.goes ?? turn.guess))
      .replace('{when}', turn.when?.toUpperCase() ?? '')
      .replace('{remind}', level.masks?.[turn.part]?.remind ?? '')
      .replace('{next}', directionLabel(nextNote(turn)))
      .replace('{skip}', directionLabel(skipNote(turn))) ?? null;
  const mustLeft = () => steps.some((s, i) => i >= index && s.must);

  return {
    get active() {
      return active;
    },
    // the hint just given stops the clock
    get holding() {
      return holding;
    },
    // Act VII: wait for the tick, then show this text
    get waiting() {
      return waiting;
    },
    // a `must` step hasn't been shown yet
    get owed() {
      return active && mustLeft();
    },
    next(turn) {
      holding = false;
      waiting = null;
      if (!active) return null;
      const must = steps.findIndex((s, i) => i >= index && s.must && ready(s, turn));
      if (must >= 0) {
        index = must;
        quiet = false;
      }
      const step = steps[index];
      if (!step || quiet) return null;
      if (!ready(step, turn)) {
        if (turn.turn - since > (step.patience ?? 4)) {
          // they went their own way; stop nagging
          if (mustLeft()) quiet = true;
          else active = false;
          return null;
        }
        return words(step.waitText, turn);
      }
      index += 1;
      since = turn.turn + 1;
      holding = Boolean(step.hold);
      if (index >= steps.length) onDone?.();
      if (step.time) {
        const late = (turn.when === 'late') === (step.time === 'same');
        holding = !late;
        if (late) waiting = words(step.text, turn);
        return words(late ? step.wait : (step.textEarly ?? step.text), turn);
      }
      return words(step.text, turn);
    },
  };
}
