// Plays one act: the note -> the game -> won (the story goes on) or lost (one key, and you try again).
// The rules live in claw.js, chase.js and mirror.js, the stages in the ...View.js files.
// boss: Act I against another boss (bosses.js). It isn't part of the story: a win opens a card, not a scene.
//   rank 2 and 3: the harder fights against it (twists.js). Acts II and III have them too.
// daily: the daily challenge of that day (daily.js). It changes nothing else, only its own result.
// life: a fight of ONE LIFE (oneLife.js). A win goes straight on to the next one.

import { fightLayout } from '../render/layout.js';
import { createTune } from '../audio/music.js';
import { createEffects } from '../render/effects.js';
import { drawTitleCard } from '../render/hud.js';
import { introLayout } from '../render/layout.js';
import { theme, paletteFor, applyLevelColors } from '../theme.js';
import { touchFirst } from '../input/input.js';
import { openPauseMenu } from '../ui/pauseMenu.js';
import { createActNote } from '../ui/actNote.js';
import { actAgain, actAgainst, actOfDay, actOfLife, foeOf, noteFor } from './acts.js';
import { getBoss } from './bosses.js';
import { afterFight, easeFor, fairWords, levelFor, timeFor } from './fair.js';
import { afterAct, afterBoss, bossMayGoSlower, bossRun, habitsBefore, HARDER, isRankOpen, mayGoSlower, nextFight, readRun, SLOWER, taughtBoss } from './run.js';
import { afterDaily, challengeOf, dailyRun, dailyText } from './daily.js';
import { afterLife, boutOf, fooledBy, newLife, nextLife } from './oneLife.js';
import { createLifeEnd } from './lifeCard.js';
import { getPower, newPower, powerFrom, powerOf, usesOf, withPower } from './powers.js';
import { createPowerButton, powerArt } from './powerButton.js';
import { twistNames, twistsOf } from './twists.js';
import { createShareButton } from '../ui/share.js';
import { remember, typeOf } from './profile.js';
import { showsSure } from './shared.js';
import { fightLines, keepFight } from './reportCard.js';
import { drawBanner, drawBars, drawEdges, drawHelp, drawPot } from './showHud.js';

const ROMAN = ['', 'I', 'II', 'III'];
const BEAT = [0.6, 0.47, 0.37]; // seconds between two drums, per stage of its temper
const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down' };
const LATE = 0.18; // Act III: let go of one arrow over the wrong mirror, and you have this long to press the next

export function createShowScreen(app, { act: wantedAct = 1, boss: wanted = null, rank: asked = 1, daily = null, life = null, retry = false, slower = false }) {
  const run = readRun(app.save.data);
  const today = daily ? challengeOf(daily) : null;
  const bout = life ? boutOf(life) : null;
  const given = today ?? bout; // a fight that was picked for you: no fight I to III, and it isn't fitted to you
  const id = given?.act ?? wantedAct;
  const boss = given ? (getBoss(given.boss) ? given.boss : null) : id === 1 && getBoss(wanted) ? wanted : null;
  const story = Object.keys(HARDER).find((k) => HARDER[k] === id) ?? null; // this act has harder fights too
  const rank = !given && (boss ?? story) && isRankOpen(run, boss ?? story, asked) ? asked : 1;
  const foe = boss ?? (rank > 1 ? story : null); // whose fights I to III this one counts for. Null: it's the story
  const act = today ? actOfDay(today) : bout ? actOfLife(bout) : boss ? actAgainst(boss, { rank }) : actAgain(id, { rank });
  const here = { act: id, boss, rank, daily }; // the same fight again
  const touch = touchFirst(innerHeight > innerWidth * 1.15);
  const P = { ...paletteFor(act) };
  // How hard: what the player chose, and the level from the fights before (fair.js). It stays the same all fight.
  // The daily challenge and ONE LIFE are the same for everyone, so there the level stays out of it.
  const fair = app.save.data.fair !== false && !given;
  const level = fair ? levelFor(run, { act: id, boss: foe, rank }) : 0;
  const ease = easeFor(level);
  const slow = timeFor((app.save.data.slowTimer ? theme.timing.slowTimer : 1) * (slower ? SLOWER : 1), ease.time) * (bout?.time ?? 1);
  const habits = habitsBefore(run, id);
  const powerId = today ? today.power : bout ? null : powerOf(run);
  const game = withPower(act.start({ slow, harm: ease.harm * (bout?.harm ?? 1), habits }), powerId, today ? 1 : usesOf(run, powerId));
  const s = game.state;
  const fx = createEffects({ reducedMotion: app.reducedMotion, shakeOn: () => app.save.data.shake });
  const view = act.view(P, { reducedMotion: app.reducedMotion, act, habits });
  const lesson = boss ? !bossRun(run, boss).taught : !run.taught[id];

  let phase = retry || bout ? 'ready' : 'intro';
  let phaseTime = 0;
  let paused = false;
  let menu = null;
  let freeze = 0; // hit-stop
  let banner = null;
  let help = null;
  let tempo = 1; // slow motion for the last blow
  let slowFor = 0;
  let beatIn = 0;
  let off = false;
  const tune = createTune(id);
  let heart = 0;
  let pulse = 0; // the pot jumps when it grows
  let card = null;
  let why = null; // what hit you last
  let saved = false;
  let fairLine = ''; // what changes in the next fight
  let told = 0; // moves the live help told you to make: they say nothing about you (profile.js)
  let kind = null; // the kind of player you were before this fight
  const shown = { you: s.you, boss: s.boss };

  const layout = () => fightLayout(app.stage.width, app.stage.height);
  const said = document.createElement('p');
  said.className = 'sr-only';
  said.setAttribute('role', 'status');
  app.ui.appendChild(said);
  const say = (text) => {
    if (said.textContent !== text) said.textContent = text;
  };

  let note = phase === 'ready' ? null : createActNote(app, { ...act, note: noteFor(act, touch) }, layout);

  const corner = document.createElement('button');
  corner.type = 'button';
  corner.className = 'corner-btn pause-btn';
  corner.setAttribute('aria-label', 'Pause (Esc)');
  corner.innerHTML = '<span class="pause-icon" aria-hidden="true"></span>';
  corner.addEventListener('click', () => pause());
  app.ui.appendChild(corner);

  const powerBtn = game.power && createPowerButton(app, game.power, { keys: !touch, onUse: usePower });
  powerBtn?.show(false);
  function usePower() {
    if (!playing() || phaseTime === 0) return; // (this same press just closed the note)
    if (!game.power?.use()) return;
    app.audio.unlock();
    react();
  }

  function pause() {
    if (paused || phase === 'over' || app.changing) return;
    paused = true;
    dropAim();
    app.audio.play('click');
    menu = openPauseMenu(app, {
      level: act,
      mapLabel: 'TITLE',
      help: act.help(touch),
      onResume() {
        paused = false;
        menu = null;
        freeze = Math.max(freeze, theme.timing.resumeHold);
        document.activeElement?.blur?.();
      },
      restartLabel: bout ? 'NEW RUN' : undefined,
      onRestart() {
        menu = null;
        if (bout) return fight(newLife(readRun(app.save.data)));
        app.go('act', { ...here, retry: true, slower });
      },
      onMap() {
        menu = null;
        app.go('title');
      },
    });
  }

  // --- what the player does -------------------------------------------------------
  const playing = () => phase === 'play' && !paused && !banner && !app.changing;

  // For the music: NOW is the moment. The tense sound starts at once, not at the next beat.
  const isTense = () => (act.tense ? act.tense(s) : s.phase === 'choose' && showsSure(act, s));
  const tenseUp = () => isTense() && app.audio.music(tune.dread(Math.max(0.15, beatIn + 0.1)));

  function begin() {
    if (phase !== 'intro' || phaseTime < 0.2 || paused) return; // (a double click on PLAY must not close the note)
    note?.remove();
    note = null;
    phase = 'play';
    phaseTime = 0;
    freeze = 0.12;
  }

  const offDir = app.input.onDirection((dir) => {
    if (phase === 'intro' || act.holds || !playing()) return;
    game.press(dir);
    if (help) told = s.path.length;
    react();
  });
  const offAny = app.input.onAny(() => {
    app.audio.unlock();
    if (phase === 'intro') begin();
    if (banner?.skip && !paused) {
      banner = null; // you've read it: go. (This same press isn't a move yet.)
      phaseTime = 0;
    }
  });
  // A finger on the glass is faster than a tap: use it at once for the leap in Act II.
  const canvas = app.stage.canvas;
  const onDown = (e) => {
    if (!playing() || act.holds || e.pointerType === 'mouse') return;
    if (s.phase === 'leap') {
      app.input.spend();
      game.press('up');
      react();
    }
  };
  canvas.addEventListener('pointerdown', onDown);

  // Act III: hold, move, let go.
  const keys = [];
  let finger = null;
  let letGoIn = null;
  function dropAim() {
    keys.length = 0;
    finger = null;
    letGoIn = null;
  }
  function aimAt(m) {
    if (!m || !playing()) return;
    letGoIn = null;
    game.hold(m);
    react();
  }
  function release(now) {
    if (help?.hold && s.aim !== s.at) return; // the live help just said "now press the other one"
    if (now || (s.aim === s.at && s.leaping <= 0)) {
      letGoIn = null;
      if (playing()) game.letGo();
      react();
    } else letGoIn = LATE;
  }
  const at = (e) => view.pick?.(e.clientX, e.clientY, layout());
  const onHoldDown = (e) => {
    if (!act.holds || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (phase === 'play' && phaseTime === 0) return; // this same press just closed the note
    finger = e.pointerId;
    aimAt(at(e));
  };
  const onHoldMove = (e) => {
    if (finger === e.pointerId && s.phase === 'hold') {
      const m = at(e);
      if (m && m !== s.aim) aimAt(m);
    }
  };
  const onHoldUp = (e) => {
    if (finger !== e.pointerId) return;
    finger = null;
    release(true);
  };
  if (act.holds) {
    canvas.addEventListener('pointerdown', onHoldDown);
    canvas.addEventListener('pointermove', onHoldMove);
    canvas.addEventListener('pointerup', onHoldUp);
    canvas.addEventListener('pointercancel', onHoldUp);
  }

  const onKey = (e) => {
    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault();
      pause();
      return;
    }
    if (e.repeat) return;
    if (phase === 'intro' && e.code !== 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey) {
      begin();
      return;
    }
    if (e.code === 'Space' && game.power && !(e.target instanceof Element && e.target.closest('button'))) {
      e.preventDefault();
      usePower();
      return;
    }
    const dir = KEYS[e.code];
    if (act.holds && dir && dir !== 'down' && !paused) {
      if (!keys.includes(dir)) keys.push(dir);
      aimAt(dir);
    }
  };
  const onKeyUp = (e) => {
    const i = keys.indexOf(KEYS[e.code]);
    if (i < 0) return;
    const last = i === keys.length - 1;
    keys.splice(i, 1);
    if (last && s.phase === 'hold') release(false); // letting go of an older arrow means nothing
  };
  const onHidden = () => document.hidden && pause();
  const onBlur = () => pause();
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKeyUp);
  document.addEventListener('visibilitychange', onHidden);
  window.addEventListener('blur', onBlur);

  // --- what happened --------------------------------------------------------------
  function announce(title, sub, dur = 1.15, more = {}) {
    banner = { title, sub, t: 0, dur, ...more };
    say(`${more.kicker ? `${more.kicker}. ` : ''}${title}. ${sub ?? ''}`);
  }

  // ONE LIFE: the next fight, in the next moment.
  const fight = (next) => app.go('act', { act: boutOf(next).act, life: next });
  function callOut() {
    const record = life.record > 0 && life.n === life.record + 2; // the fight before this one broke it
    announce(act.name.toUpperCase(), act.words, act.twists.length ? 2.6 : 1.7, { kicker: `FIGHT ${life.n}${record ? ' · NEW RECORD' : ''}`, skip: true });
  }

  function react() {
    for (const e of game.events()) {
      const L = layout();
      app.buzz.feel(e);
      switch (e.type) {
        case 'close':
          freeze = 0.07;
          pulse = 1;
          fx.flash(P.light, 0.22, 0.2);
          app.audio.play('close', { pot: e.pot });
          app.audio.duck({ to: 0.55, hold: 0.1 });
          break;
        case 'grab':
          why = 'grab';
          freeze = 0.045;
          pulse = 1;
          fx.shake(0.36);
          fx.flash(P.blood, 0.2, 0.2);
          app.audio.play('hit');
          app.audio.play('grow', { pot: e.pot });
          app.audio.duck({ to: 0.55, hold: 0.1 });
          break;
        case 'hurt':
          why = e.why;
          app.audio.duck();
          if (e.amount <= 5) {
            // a small price (the Conductor's notes, splitting the Twins)
            freeze = 0.03;
            fx.shake(0.22);
            app.audio.play(e.why === 'split' ? 'split' : 'step');
            break;
          }
          freeze = 0.09;
          fx.shake(0.62);
          fx.flash(P.blood, 0.4, 0.35);
          app.audio.play(e.why === 'burst' ? 'glass' : 'swat');
          app.audio.play('hit');
          break;
        case 'power':
          freeze = 0.05;
          fx.flash(P.brass, 0.3, 0.35);
          app.audio.play('light', { on: true });
          say(`${getPower(e.id).name}. ${getPower(e.id).line}`);
          break;
        case 'heal':
          if (e.amount > 3) app.audio.play('dash', { its: true });
          break;
        case 'blocked':
          app.audio.play('knock');
          break;
        case 'wound':
          freeze = 0.08 + 0.026 * e.pot;
          fx.shake(0.32 + 0.12 * e.pot);
          fx.flash(P.light, 0.12 + 0.05 * e.pot, 0.22);
          app.audio.play('betrayal', { k: e.pot / 5, crash: e.crash });
          if (id === 3) app.audio.play('glass', { k: e.pot / 5 });
          else app.audio.play('smash', { k: e.pot / 5 });
          app.audio.duck({ to: 0.15, hold: 0.45 });
          if (boss) {
            if (lesson && act.learned(s) && !bossRun(readRun(app.save.data), boss).taught) app.save.set({ show: taughtBoss(readRun(app.save.data), boss) });
          } else if (lesson && !readRun(app.save.data).taught[id]) app.save.set({ show: { ...readRun(app.save.data), taught: { ...readRun(app.save.data).taught, [id]: true } } });
          break;
        case 'angry':
          announce(act.angry[e.stage - 1]);
          app.audio.play('angry');
          break;
        case 'last':
          announce(...act.last, 1.9);
          app.audio.play('angry');
          app.audio.duck({ to: 0 }); // silence, until the last blow is over
          break;
        case 'recover':
          announce(act.they ? 'THEY STAND UP AGAIN' : 'IT STANDS UP AGAIN');
          break;
        case 'turn':
          if (id === 2) {
            app.audio.play('whoosh');
            app.audio.duck({ to: 1 }); // you chose your way
          } else app.audio.play('windup', { confidence: e.sure });
          tenseUp();
          break;
        case 'chimney':
          app.audio.play('windup', { confidence: e.sure });
          tenseUp();
          break;
        case 'swap':
        case 'trade':
        case 'aim':
          app.audio.play('dash', { its: true });
          break;
        case 'leap':
          app.audio.play(id === 2 ? 'angry' : 'leapt');
          break;
        case 'hold':
          app.audio.play('grow', { pot: 1 });
          break;
        case 'grow':
          pulse = 1;
          app.audio.play('grow', { pot: e.pot });
          break;
        case 'warn':
          app.audio.play('crackle');
          tenseUp();
          break;
        case 'weak':
          app.audio.play('knock');
          break;
        case 'shard':
          app.audio.play('clack');
          break;
        case 'safe':
          app.audio.play('step');
          break;
        case 'final':
          tempo = app.reducedMotion() ? 1 : 0.22;
          slowFor = 0.5;
          freeze = 0.16;
          fx.shake(1);
          fx.flash(P.light, 0.85, 0.5);
          app.audio.play('betrayal', { k: 1 });
          app.audio.play('glass', { k: 1 });
          break;
        case 'won':
          end(2.1);
          app.audio.play('win');
          break;
        case 'lost':
          end(1.05);
          app.audio.play('lose');
          break;
      }
      view.on(e, s, L, fx);
    }
  }

  let won = null; // what this fight gave you: { power, rank }
  let endIn = 0;
  function end(dur) {
    phase = 'end';
    phaseTime = 0;
    endIn = dur;
    if (saved) return;
    saved = true;
    const now = readRun(app.save.data);
    const next = today ? afterDaily(now, daily, s) : life ? afterLife(now, fooledBy(life, s)) : foe ? afterBoss(now, foe, s, rank) : afterAct(now, id, s);
    const show = fair ? afterFight(next, s, { used: level, slower }) : next;
    if (fair) fairLine = fairWords(level, levelFor(show, { act: id, boss: foe, rank }));
    won = { power: newPower(now, show), rank: foe && !given && bossRun(show, foe).rank > bossRun(now, foe).rank ? rank : 0 };
    if (won.power && show.power !== 'none') show.power = won.power; // you take the new one along at once
    kind = typeOf(now);
    keepFight(app, { s, act, id });
    app.save.set({ show: remember(show, { act: id, boss }, s.path.slice(told)) });
  }

  function finish() {
    phase = 'over';
    if (life) s.won ? fight(nextLife(life, s)) : openLifeCard();
    else if (!s.won) openLostCard();
    else if (today) openDailyCard();
    else if (foe) openWonCard();
    else app.go('story', { after: id });
  }

  // The fight report and "You play like THE FOX", over the buttons.
  function addLines() {
    const lines = fightLines(app, { before: kind });
    if (lines) card.querySelector('.poster-actions').before(lines);
  }

  // What you won, and what comes next.
  function prize(next) {
    const mine = getPower(won?.power);
    if (mine) return `<p class="poster-prize">${powerArt(mine.id)}<span><b>NEW POWER: ${mine.name}</b>${mine.line} Use it once in a fight.</span></p>`;
    if (won?.rank === 2 && powerFrom(foe)) return `<p class="poster-line">Now you can use ${powerFrom(foe).name} twice in a fight.</p>`;
    if (won?.rank === 3) return `<p class="poster-line">You mastered ${act.name.replace('The', 'the')}. Nothing harder is left.</p>`;
    if (!next) return '<p class="poster-line">You beat every fight there is.</p>';
    const they = foeOf(next.boss);
    return `<p class="poster-line">Next: ${they.name}${next.rank > 1 ? ` ${ROMAN[next.rank]}, ${twistNames(twistsOf(next.boss, next.rank))}` : `. ${they.line}`}.</p>`;
  }
  const go = (params) => () => {
    app.audio.play('click');
    params ? app.go('act', { act: 1, ...params }) : app.go('title');
  };

  // The daily challenge, won: your result of today, and a button to tell a friend.
  function openDailyCard() {
    const { best, streak } = dailyRun(readRun(app.save.data), daily);
    const mine = Math.max(1, Math.round(s.you));
    card = document.createElement('section');
    card.className = 'poster lost-card won-card';
    card.innerHTML = `
      <h2 class="poster-title"><span class="poster-title-top">YOU FOOLED ${act.they ? 'THEM' : 'IT'}</span></h2>
      <p class="poster-verdict">Today’s challenge is won.</p>
      <hr class="poster-rule">
      <div class="final-stats">
        <p><b>${mine}</b><span>health left</span></p>
        <p><b>${best}</b><span>best today</span></p>
        <p><b>${streak}</b><span>${streak === 1 ? 'day' : 'days in a row'}</span></p>
      </div>
      <div class="poster-actions final-share"></div>
      <div class="poster-actions">
        <button class="btn btn-primary" type="button" data-go="title">TITLE</button>
        <button class="btn btn-secondary" type="button" data-go="again">AGAIN</button>
      </div>`;
    applyLevelColors(card, act);
    addLines();
    app.ui.appendChild(card);
    createShareButton(app, null, { label: 'SHARE RESULT', text: dailyText(daily, act.name.replace('The', 'the'), twistNames(today.twists), best), title: 'Share your result', className: 'in-card', root: card.querySelector('.final-share') });
    card.querySelector('[data-go="again"]').addEventListener('click', go({ ...here, retry: true }));
    card.querySelector('[data-go="title"]').addEventListener('click', go(null));
    card.querySelector('.btn-primary').focus({ preventScroll: true });
    say(`Today’s challenge is won, with ${mine} health left. ${streak} ${streak === 1 ? 'day' : 'days'} in a row.`);
  }

  // Another boss beaten, or a harder fight: on to the next one, or once more.
  function openWonCard() {
    const now = readRun(app.save.data);
    const next = nextFight(now, foe);
    const { best, tries } = bossRun(now, foe);
    card = document.createElement('section');
    card.className = 'poster lost-card won-card';
    card.innerHTML = `
      <h2 class="poster-title"><span class="poster-title-top">YOU FOOLED ${act.they ? 'THEM' : 'IT'}</span></h2>
      <p class="poster-verdict">${act.name}${rank > 1 ? ` ${ROMAN[rank]}` : ''} ${act.they ? 'are' : 'is'} beaten.</p>
      <hr class="poster-rule">
      <div class="final-stats">
        <p><b>${s.best}</b><span>hardest lie</span></p>
        <p><b>${Math.round(s.you)}</b><span>health left</span></p>
        <p><b>${tries}</b><span>${tries === 1 ? 'try' : 'tries'}</span></p>
      </div>
      ${prize(next)}
      ${fairLine ? `<p class="poster-fair">${fairLine}</p>` : ''}
      <div class="poster-actions">
        ${next ? `<button class="btn btn-primary" type="button" data-go="next">${next.rank > 1 ? `${foeOf(next.boss).name.replace('The ', '').toUpperCase()} ${ROMAN[next.rank]}` : 'NEXT BOSS'}</button>` : '<button class="btn btn-primary" type="button" data-go="again">PLAY AGAIN</button>'}
        <button class="btn btn-secondary" type="button" data-go="title">TITLE</button>
      </div>`;
    applyLevelColors(card, act);
    addLines();
    app.ui.appendChild(card);
    card.querySelector('[data-go="next"]')?.addEventListener('click', go(next));
    card.querySelector('[data-go="again"]')?.addEventListener('click', go({ ...here, retry: true }));
    card.querySelector('[data-go="title"]').addEventListener('click', go(null));
    card.querySelector('.btn-primary').focus({ preventScroll: true });
    say(`You fooled ${act.they ? 'them' : 'it'}. ${act.name} ${act.they ? 'are' : 'is'} beaten. Hardest lie ${best}.`);
  }

  // Lost: one key and you're back in it.
  function openLostCard() {
    const now = readRun(app.save.data);
    const again = (opts) => {
      app.audio.play('click');
      app.go('act', { ...here, retry: true, slower, ...opts });
    };
    const they = act.they ? 'they' : 'it';
    const near = s.last ? 'One blow away!' : s.boss <= 34 ? `So close: ${they} had ${Math.max(1, Math.round(s.boss))}% left.` : s.boss >= 100 ? `You didn’t hurt ${act.they ? 'them' : 'it'} yet.` : `${act.they ? 'They' : 'It'} had ${Math.round(s.boss)}% left.`;
    card = document.createElement('section');
    card.className = 'poster lost-card';
    card.innerHTML = `
      <h2 class="poster-title"><span class="poster-title-top">${act.they ? 'THEY' : 'IT'} READ YOU</span></h2>
      <p class="poster-verdict">${near}</p>
      <hr class="poster-rule">
      <p class="poster-line">${act.lost[why] ?? 'Teach it a habit first. Then break it.'}</p>
      ${fairLine ? `<p class="poster-fair">${fairLine}</p>` : ''}
      <div class="poster-actions">
        <button class="btn btn-primary" type="button" data-go="again">TRY AGAIN</button>
        <button class="btn btn-secondary" type="button" data-go="title">TITLE</button>
      </div>
      ${!today && (foe ? bossMayGoSlower(now, foe) : mayGoSlower(now, id)) && !slower ? '<div class="poster-offer"><p>Too fast? Play it a little slower.</p><button class="btn btn-secondary" type="button" data-go="slower">SLOWER</button></div>' : ''}`;
    applyLevelColors(card, act);
    addLines();
    app.ui.appendChild(card);
    card.querySelector('[data-go="again"]').addEventListener('click', () => again());
    card.querySelector('[data-go="slower"]')?.addEventListener('click', () => again({ slower: true }));
    card.querySelector('[data-go="title"]').addEventListener('click', () => {
      app.audio.play('click');
      app.go('title');
    });
    card.querySelector('[data-go="again"]').focus({ preventScroll: true });
    say(`${act.they ? 'They' : 'It'} read you. ${near} ${fairLine}`);
  }

  // ONE LIFE, over: how many you fooled, and once more from the start.
  function openLifeCard() {
    card = createLifeEnd(app, { life, act, fooled: fooledBy(life, s), why: act.lost[why], onAgain: () => fight(newLife(readRun(app.save.data))) });
    addLines();
    app.ui.appendChild(card);
    card.querySelector('.btn-primary').focus({ preventScroll: true });
    say(card.querySelector('.poster-verdict').textContent);
  }

  const model = (gdt) => ({ L: layout(), s, dt: gdt, dpr: app.stage.dpr, fx, phase, phaseTime, help, touch, calm: app.reducedMotion(), slow, playing: phase === 'play' && !banner, time: performance.now() / 1000 });

  return {
    update(dt) {
      if (paused) return;
      powerBtn?.show(playing() || (phase === 'play' && banner));
      phaseTime += dt;
      pulse = Math.max(0, pulse - dt * 3.2);
      if (letGoIn !== null) {
        letGoIn -= dt;
        if (letGoIn <= 0) release(true);
      }
      fx.update(freeze > 0 ? dt * 0.35 : dt);
      for (const k in shown) shown[k] += (s[k] - shown[k]) * Math.min(1, dt * 4);

      // the drum
      if (phase === 'play' || phase === 'intro') {
        beatIn -= dt;
        if (beatIn <= 0) {
          beatIn += BEAT[s.stage] * (s.slowed > 0 ? 1.6 : 1);
          off = !off;
          if (phase === 'play') app.audio.play('beat', { stage: s.stage, off });
          if (!s.last) app.audio.music(tune.beat({ gap: beatIn, stage: s.stage, pot: s.pot, sure: isTense(), soft: phase === 'intro' }));
        }
      }
      if (phase === 'play' && s.you < 30) {
        heart -= dt;
        if (heart <= 0) {
          heart = 0.55 + s.you / 60;
          app.audio.play('heartbeat');
        }
      }

      if (freeze > 0) {
        freeze -= dt;
        return;
      }
      if (slowFor > 0) {
        slowFor -= dt * tempo;
        if (slowFor <= 0) tempo = 1;
      }
      let gdt = 0;
      if (phase === 'ready' && phaseTime > theme.timing.curtainOpen + 0.08) {
        phase = 'play';
        phaseTime = 0;
        if (bout) callOut();
      }
      if (banner) {
        banner.t += dt;
        if (banner.t >= banner.dur) banner = null;
      } else if (phase === 'play') {
        help = lesson ? act.teach(s, touch) : null;
        if (help) say(help.text);
        if (!help?.hold) {
          gdt = dt;
          game.update(dt);
        }
        react(); // also while the help stops the clock: the first turn has to show its claw
      } else help = null;
      view.update(dt * tempo * (s.slowed > 0 ? 0.6 : 1), model(gdt));
      if (phase === 'end' && !banner && phaseTime >= endIn) finish();
    },

    draw(ctx) {
      const m = model(0);
      const { L } = m;
      ctx.save();
      ctx.translate(fx.offset.x, fx.offset.y);
      view.draw(ctx, m);
      fx.drawWorld(ctx, L.w);
      ctx.restore();
      drawEdges(ctx, L, P.night, 0.25 + 0.16 * s.stage);
      if (s.you < 45) drawEdges(ctx, L, P.pulse, (1 - s.you / 45) * 0.85);
      if (s.slowed > 0) drawEdges(ctx, L, P.light, 0.3 * Math.min(1, s.slowed));
      fx.drawScreen(ctx, L.w, L.h);
      if (phase === 'intro') {
        ctx.fillStyle = 'rgba(0,0,0,0.42)';
        ctx.fillRect(0, 0, L.w, L.h);
        const I = introLayout(L);
        drawTitleCard(ctx, { x: L.w / 2, y: L.hint.y, kicker: act.kicker ?? `ACT ${ROMAN[id]}`, title: act.name.toUpperCase(), size: I.title, kickerSize: I.kicker, color: P.bone, maxWidth: L.w * 0.8 }, P, theme.font);
        ctx.font = `600 ${Math.round(L.hint.size)}px ${theme.font.body}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = alphaPulse(P, phaseTime, m.calm);
        ctx.fillText(touch ? 'Tap to begin' : 'Press any key', L.w / 2, I.prompt);
        return;
      }
      if (phase === 'over') return;
      drawBars(ctx, L, s, shown, P, 1 + 0.25 * Math.max(0, s.you < 30 ? Math.sin(m.time * 9) : 0));
      if (!s.over && !s.last) drawPot(ctx, L, s.pot, m.calm ? 0 : pulse, P, s.double);
      if (help && !banner) drawHelp(ctx, L, help.text, help.hold, P, view.helpY?.(L) ?? L.hint.y);
      drawBanner(ctx, L, banner, P);
    },

    debug: () => ({ act: id, boss, foe, rank, daily, life, power: game.power, phase, state: s, banner, help, paused, freeze, game, slow, level, harm: ease.harm }),
    pause,
    tapOrigin: () => view.tapOrigin?.(layout()) ?? { x: layout().arena.cx, y: layout().arena.cy, deadZone: 1 },
    exit() {
      offDir();
      offAny();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointerdown', onHoldDown);
      canvas.removeEventListener('pointermove', onHoldMove);
      canvas.removeEventListener('pointerup', onHoldUp);
      canvas.removeEventListener('pointercancel', onHoldUp);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKeyUp);
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('blur', onBlur);
      menu?.close();
      note?.remove();
      card?.remove();
      corner.remove();
      powerBtn?.remove();
      said.remove();
    },
  };
}

const alphaPulse = (P, t, calm) => `rgba(239,229,207,${calm ? 1 : 0.65 + 0.35 * Math.sin(t * 4)})`;
