// How one turn is scored. Pure maths: no drawing, no timers.
//
// outcome is one of:
//   'read'     - the boss guessed right, you get hit
//   'betrayal' - the boss was sure (c >= threshold) and wrong, the boss gets hit
//   'unfooled' - the boss was wrong but unsure, you still get clipped
//   'timeout'  - you didn't move in time
//   'tricked'  - it was faking (the Actor, the Director) and you ran from an empty claw
//   'seen'     - it was sure and wrong, but you used that lie before (the Critic, the Director)
//   'split'    - the Twins agreed and you stepped away: both miss, nobody is hurt (Act VIII)
//   When the claw is yours (Act X, see strikeTurn below):
//   'strike'   - you hit it where it always goes: a small hit
//   'caught'   - you struck where it lied to: as big as a betrayal
//   'fooled'   - it lied, and you struck somewhere else: you lose what a betrayal costs
//   'early'    - it didn't lie yet, and you struck somewhere else
//
// On a fake the claw is empty and the trap is everywhere else, so the rule flips: going INTO
// the claw is the betrayal. Acts I, II and IV never fake.
// `seen` lists the spots you already ran to from this claw (Acts IV and V).
// `onTime`: you moved in the half of the clock it expected (Act VII). If not, its claw misses you
// even on the right spot. Always true in the other acts.
// `watch`: the meter has reached the pin (Acts III and V). If the level has `rules.bite`, a real
// claw costs that from there on, instead of the usual small hit. Only Act V has it.
// `second`: the other Twin's { guess, confidence } (Act VIII only, see twinTurn below).

export function resolveTurn({ guess, confidence, move, fake = false, seen = [], watch = false, onTime = true, second = null }, rules) {
  const c = confidence;

  if (move == null) {
    return { outcome: 'timeout', playerDamage: rules.timeout, bossDamage: 0 };
  }
  if (second) return twinTurn({ guess, confidence, move, second }, rules);
  if (fake && move !== guess) {
    return { outcome: 'tricked', playerDamage: rules.tricked, bossDamage: 0 };
  }
  if (fake) {
    return { outcome: 'betrayal', playerDamage: 0, bossDamage: rules.betrayalScale * c ** rules.betrayalPower };
  }
  if (move === guess && onTime) {
    const bites = watch && rules.bite != null;
    return { outcome: 'read', playerDamage: bites ? rules.bite : rules.readBase + rules.readScale * (1 - c), bossDamage: 0 };
  }
  if (c >= rules.betrayalThreshold && seen.includes(move)) {
    return { outcome: 'seen', playerDamage: rules.seen, bossDamage: 0 };
  }
  if (c >= rules.betrayalThreshold) {
    return { outcome: 'betrayal', playerDamage: 0, bossDamage: rules.betrayalScale * c ** rules.betrayalPower };
  }
  return { outcome: 'unfooled', playerDamage: rules.unfooled, bossDamage: 0 };
}

// Act VIII: two claws. `by` says whose claw got you: 'first', 'second' or 'both'.
//   on a claw                              -> read: one hit, from the surer one if both are there
//   away, they agree and are both sure     -> split: both miss, it costs nothing
//   away, they disagree and are both sure  -> betrayal: they crash, and both damages add up
//   away, and one of them isn't sure       -> unfooled
function twinTurn({ guess, confidence, move, second }, rules) {
  const agree = guess === second.guess;
  const hits = [move === guess && confidence, move === second.guess && second.confidence].filter((c) => c !== false);
  if (hits.length) {
    const by = hits.length === 2 ? 'both' : move === guess ? 'first' : 'second';
    return { outcome: 'read', playerDamage: rules.readBase + rules.readScale * (1 - Math.max(...hits)), bossDamage: 0, by };
  }
  const bothSure = Math.min(confidence, second.confidence) >= rules.betrayalThreshold;
  if (!bothSure) return { outcome: 'unfooled', playerDamage: rules.unfooled, bossDamage: 0 };
  if (agree) return { outcome: 'split', playerDamage: 0, bossDamage: 0 };
  const hurt = (c) => rules.betrayalScale * c ** rules.betrayalPower;
  return { outcome: 'betrayal', playerDamage: 0, bossDamage: hurt(confidence) + hurt(second.confidence) };
}

// Act X, when you hold the claw. `goes`: where it ran. `lying`: it told one of your lies.
export function strikeTurn({ confidence: c, move, goes, lying }, rules) {
  if (move == null) return { outcome: 'timeout', playerDamage: rules.timeout, bossDamage: 0 };
  const lie = rules.betrayalScale * c ** rules.betrayalPower;
  if (lying) {
    if (move === goes) return { outcome: 'caught', playerDamage: 0, bossDamage: lie };
    return { outcome: 'fooled', playerDamage: lie, bossDamage: 0 };
  }
  if (move === goes) return { outcome: 'strike', playerDamage: 0, bossDamage: rules.readBase + rules.readScale * (1 - c) };
  return { outcome: 'early', playerDamage: rules.early, bossDamage: 0 };
}

// Dodge time for a given turn (1-based): starts at `start`, shrinks each turn, never below `min`.
export function timeLimitFor(timing, turn) {
  return Math.max(timing.min, timing.start - timing.shrinkPerTurn * (turn - 1));
}
