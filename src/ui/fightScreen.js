// The fight: runs the turn rhythm in real time on top of the engine.
//
//   intro -> windup (boss shows its guess) -> dodge (ring closes) -> strike (result) -> windup ...
//                                                                       \-> end -> result card
// Act IX: when its mask falls, a 'swap' comes before the next windup: the clock waits while the next
// mask goes on. Act X: the same when the claw changes hands. When it's yours, your key says where you
// strike, and the figure on the floor runs where turn.goes says.
//
// `helped` is the weaker boss from the poster (engine/help.js): its bar starts at 65%.
//
// A retry skips the intro: 'ready' just waits for the curtains to open, then the first guess shows.
//
// Act VII: the dodge clock has two halves. A move in the windup or the first half is early, after
// the middle it's late (a tick, and the claw drops if it expected you early).
//
// From your key press to the next guess on screen is theme.timing.resolve plus any
// betrayal freeze: at most ~0.68s.

import { createFight } from '../engine/fight.js';
import { fightLayout } from '../render/layout.js';
import { createEffects } from '../render/effects.js';
import { createFightView } from '../render/fightView.js';
import { LAND } from '../render/wardrobe.js';
import { theme, paletteFor } from '../theme.js';
import { openPauseMenu } from './pauseMenu.js';
import { createTutorial } from './tutorial.js';
import { createActNote } from './actNote.js';

export function createFightScreen(app, { level, retry = false, helped = false }) {
  const fight = createFight(level, { helped });
  const fx = createEffects({ reducedMotion: app.reducedMotion, shakeOn: () => app.save.data.shake });
  const P = paletteFor(level);
  const T = { ...theme.timing, ...(level.presentation ?? {}) };
  const view = createFightView(P, { reducedMotion: app.reducedMotion, level });

  let phase = retry ? 'ready' : 'intro';
  let phaseTime = 0;
  let phaseDur = retry ? T.curtainOpen : Infinity;
  let turn = null;
  let result = null;
  let impactDone = false;
  let freeze = 0;
  let hint = null;
  let clacked = false; // Act IX: the new mask is on
  let ticked = false; // Act VII: the clock has passed its middle this turn
  let heartbeat = 0;
  let paused = false;
  let menu = null;

  // Tutorial: only on the first fight of each level.
  const tutorial = createTutorial(level, {
    on: !app.save.tutorialDone(level.id),
    onDone: () => app.save.markTutorialDone(level.id),
  });

  // Where the player is (logic). The view adds squash, stretch and trails on top.
  const player = { from: 'center', to: 'center', t: 1, dur: T.dash };
  // Boss memory as drawn (eases toward the real weights so tallies get "scratched" in).
  const shownMemory = { ...fight.memory() };
  // The Doubter's lie marks, eased the same way (null for brains that don't keep them).
  const shownLies = fight.lies() && { ...fight.lies() };

  const offDir = app.input.onDirection(onDirection);
  const offAny = app.input.onAny(onAny);

  // Pause: Esc or P, the corner button, or automatically when you switch tabs or windows.
  const corner = document.createElement('button');
  corner.type = 'button';
  corner.className = 'corner-btn pause-btn';
  corner.setAttribute('aria-label', 'Pause (Esc)');
  corner.innerHTML = '<span class="pause-icon" aria-hidden="true"></span>';
  corner.addEventListener('click', () => pause());
  app.ui.appendChild(corner);
  const onKey = (e) => {
    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault();
      pause();
    } else if (phase === 'intro' && !e.repeat && e.code !== 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey) {
      onAny(); // "press any key" means any (arrows, Space and Enter already came through app.input)
    }
  };
  const onHidden = () => {
    if (document.hidden) pause();
  };
  const onBlur = () => pause();
  window.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onHidden);
  window.addEventListener('blur', onBlur);

  function pause() {
    if (paused || phase === 'end' || app.changing) return;
    paused = true;
    app.audio.play('click');
    menu = openPauseMenu(app, {
      level,
      onResume() {
        paused = false;
        menu = null;
        freeze = Math.max(freeze, T.resumeHold); // a beat to find your place again
        document.activeElement?.blur?.();
      },
      onRestart() {
        menu = null;
        app.go('fight', { level, retry: true, helped });
      },
      onMap() {
        menu = null;
        app.go('map', { focus: level.id });
      },
    });
  }

  const layout = () => fightLayout(app.stage.width, app.stage.height, { twins: level.twins, wings: Boolean(level.masks) });

  let note = retry ? null : createActNote(app, level, layout); // how to play this act

  function setPhase(next, dur = Infinity) {
    phase = next;
    phaseTime = 0;
    phaseDur = dur;
  }

  function movePlayer(to, dur) {
    if (to !== player.to) view.onMove(player.to, to);
    player.from = player.to;
    player.to = to;
    player.t = 0;
    player.dur = dur;
  }

  // Act VII: which half of the clock it is, exactly as the ring and the word under you show it.
  const half = () => (ticked ? 'late' : 'early');

  function nextTurn() {
    note?.remove();
    note = null;
    if (result && result.outcome !== 'timeout') app.audio.play('scratch'); // it scratches a new tally
    const was = turn;
    const before = was?.part ?? null;
    turn = fight.startTurn();
    result = null;
    impactDone = false;
    ticked = false;
    hint = tutorial.next(turn);
    movePlayer('center', 0.12);
    // Act IX: a new mask goes on first. (On a retry the first one is already on.)
    if (turn.part !== before && !(retry && before === null)) {
      clacked = false;
      view.onSwap(before, shownMemory, shownLies);
      if (before) app.audio.play('shed');
      setPhase('swap', T.swap * (app.save.data.slowTimer ? T.slowTimer : 1));
      return;
    }
    // Act X: the claw changes hands. In a mirrored round the stage turns over too.
    if (was?.role && turn.role !== was.role) {
      clacked = false;
      const flips = turn.mirrored !== was.mirrored;
      view.onScene({ flips, was });
      app.audio.play(flips ? 'flip' : 'pass');
      setPhase('swap', T.swap * (app.save.data.slowTimer ? T.slowTimer : 1));
      return;
    }
    windUp();
  }

  function windUp() {
    // a hint that holds the clock waits here for your move (you can already move in the windup)
    setPhase('windup', tutorial.holding ? Infinity : T.windup);
    app.audio.play('windup', { confidence: turn.confidence, guess: turn.guess, doubting: turn.doubting });
  }

  function commit(move) {
    result = fight.resolve(move, half());
    impactDone = false;
    const hand = turn.role === 'claw'; // Act X: you strike, it runs
    if (move) {
      movePlayer(hand ? turn.goes : move, T.dash);
      const notes = level.notes ?? level.masks?.[turn.part].from.notes;
      app.audio.play('dash', { note: notes?.[move], its: hand }); // Act VI: each spot has its own note
    }
    setPhase('strike', T.resolve);
  }

  function onImpact() {
    impactDone = true;
    // k: size of the lie. 0 at the 55% line, 1 at 100% sure.
    const th = level.rules.betrayalThreshold;
    // (Act VIII: of the crash. Both masks count, and it runs from 22 to 44 damage.)
    const size = result.second ? (result.bossDamage - 18) / 30 : (result.confidence - th) / (1 - th);
    const k = Math.min(1, Math.max(0, size));
    view.onImpact(result, layout(), fx, { k, threshold: th });
    switch (result.outcome) {
      case 'caught':
      case 'betrayal':
        freeze = 0.1 + 0.14 * k; // hit-stop: at least 100ms, longer for a bigger lie
        app.audio.play('betrayal', { k, crash: Boolean(result.second) });
        break;
      case 'split':
        app.audio.play('split');
        break;
      case 'read':
        app.audio.play('hit');
        break;
      case 'unfooled':
      case 'early':
        app.audio.play('swat');
        break;
      case 'strike':
        app.audio.play('stab');
        break;
      case 'fooled':
        freeze = 0.08;
        app.audio.play('fooled', { k });
        break;
      case 'timeout':
        app.audio.play('timeout');
        break;
      case 'tricked':
      case 'seen':
        app.audio.play('swat');
        break;
    }
  }

  // You can move as soon as the guess is on screen (windup) or during the dodge window.
  // The move happens on this key press itself; the next frame already draws it.
  function onDirection(dir) {
    if (paused) return;
    if (phase !== 'dodge' && phase !== 'windup') return;
    if (dir === turn.closed) {
      // Act VI: your last spot is closed. A knock, no move, and the clock keeps running.
      view.onClosed(dir);
      app.audio.play('knock');
      return;
    }
    if (tutorial.waiting && !ticked) {
      // Act VII's first fight: this hint is about waiting for the tick, so too soon doesn't count.
      view.onClosed(dir);
      app.audio.play('knock');
      return;
    }
    commit(dir);
  }

  // The middle of the clock (Act VII): early is over.
  function tick() {
    ticked = true;
    const missed = turn.when === 'early';
    view.onTick(missed, layout(), fx);
    app.audio.play('tick', { missed });
    if (tutorial.waiting) hint = tutorial.waiting;
  }

  function onAny() {
    if (paused) return;
    app.audio.unlock();
    if (phase === 'intro' && phaseTime > 0.3) nextTurn();
  }

  // Runs once: the end phase keeps ticking while the curtains close, and each extra call
  // would count the fight again.
  let finished = false;
  function finish() {
    if (finished) return;
    finished = true;
    const s = fight.state;
    const won = s.winner === 'player';
    if (!tutorial.owed) app.save.markTutorialDone(level.id); // a hint you can't miss is still to come
    const record = app.save.recordFight(level.id, { won, stats: s.stats, helped });
    // the poster redraws the mask as the fight left it: its tallies, lie marks and cracks
    // (Act X ends with a short last scene, then the poster)
    app.go(won && level.ending ? 'ending' : 'result', { level, won, helped, stats: s.stats, record, turns: s.turn, history: s.history, memory: fight.memory(), lies: fight.lies() });
  }

  function model() {
    const { width: w, height: h } = app.stage;
    return {
      w,
      h,
      dpr: app.stage.dpr,
      layout: layout(),
      level,
      phase,
      phaseTime,
      phaseDur,
      turn,
      result,
      impactDone,
      hint,
      half: turn?.when ? (phase === 'strike' && result ? result.at : half()) : null, // (null: too slow, or not Act VII)
      player,
      memory: shownMemory,
      lies: shownLies,
      state: fight.state,
      fx,
      time: performance.now() / 1000,
      reducedMotion: app.reducedMotion(),
      slowTimer: app.save.data.slowTimer,
      paused,
    };
  }

  function update(dt) {
    if (paused) return; // everything holds still behind the menu
    fx.update(dt);
    // Tallies ease toward what the boss really remembers.
    const mem = fight.memory();
    for (const d in mem) shownMemory[d] = (shownMemory[d] ?? 0) + (mem[d] - (shownMemory[d] ?? 0)) * Math.min(1, dt * 9);
    for (const d in shownMemory) if (!(d in mem)) delete shownMemory[d]; // (Act IX: only the Prompter counts early and late)
    if (shownLies) {
      const lies = fight.lies();
      for (const d in lies) shownLies[d] += (lies[d] - shownLies[d]) * Math.min(1, dt * 9);
    }

    if (freeze > 0) {
      freeze -= dt; // hit-stop: the world holds its breath
      view.update(0, model());
      return;
    }
    phaseTime += dt;
    player.t = Math.min(1, player.t + dt / player.dur);

    // Under 25 HP a heartbeat starts, faster as you get closer to 0.
    if (phase !== 'intro' && phase !== 'end' && fight.state.playerHp < 25) {
      heartbeat -= dt;
      if (heartbeat <= 0) {
        heartbeat = 0.5 + 0.5 * (fight.state.playerHp / 25);
        app.audio.play('heartbeat');
        view.onHeartbeat();
      }
    }

    switch (phase) {
      case 'ready':
        if (phaseTime >= phaseDur) nextTurn();
        break;
      case 'swap':
        if (!clacked && phaseTime >= phaseDur * LAND) {
          clacked = true;
          app.audio.play('clack');
        }
        if (phaseTime >= phaseDur) windUp();
        break;
      case 'windup':
        if (phaseTime >= phaseDur) setPhase('dodge', (tutorial.waiting ? T.teachTick : turn.timeLimit) * (app.save.data.slowTimer ? T.slowTimer : 1));
        break;
      case 'dodge':
        if (turn.when && !ticked && phaseTime >= phaseDur / 2) tick();
        if (tutorial.waiting && ticked) phaseTime = phaseDur / 2; // the clock stops here until you move
        if (phaseTime >= phaseDur) commit(null);
        break;
      case 'strike':
        if (!impactDone && phaseTime >= T.impact) onImpact();
        if (phaseTime >= phaseDur) {
          if (fight.state.over) {
            setPhase('end', 1.5);
            view.onEnd(fight.state.winner);
            app.audio.play(fight.state.winner === 'player' ? 'win' : 'lose');
          } else nextTurn();
        }
        break;
      case 'end':
        if (phaseTime >= phaseDur) finish();
        break;
    }
    view.update(dt, model());
  }

  return {
    update,
    draw: (ctx) => view.draw(ctx, model()),
    debug: () => ({ phase, phaseTime, phaseDur, freeze, paused, turn, result, hint, half: half(), state: fight.state, shake: { ...fx.offset } }),
    pause,
    // Taps dodge toward the tap, measured from the player's spot.
    tapOrigin() {
      const L = layout();
      return { x: L.arena.cx, y: L.arena.cy, deadZone: L.arena.step * 0.3 };
    },
    exit() {
      offDir();
      offAny();
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('blur', onBlur);
      menu?.close();
      note?.remove();
      corner.remove();
    },
  };
}
