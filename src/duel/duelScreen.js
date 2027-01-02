// Plays the duel with a friend (rules.js) over the line between the two phones (session.js).

import { fightLayout } from '../render/layout.js';
import { createEffects } from '../render/effects.js';
import { theme, paletteFor } from '../theme.js';
import { touchFirst } from '../input/input.js';
import { getAct } from '../show/acts.js';
import { drawBanner, drawEdges, drawHelp } from '../show/showHud.js';
import { openDialog } from '../ui/dialog.js';
import { DUEL } from './rules.js';
import { createDuelView, drawScore, drawTask } from './duelView.js';

const ROLE = {
  hand: { title: 'YOU ARE THE HAND', sub: 'Pick the spot your friend runs to' },
  runner: { title: 'YOU RUN', sub: 'Pick a spot where the Hand won’t be' },
};

// What stands above the stage right now.
export function taskWords(s) {
  if (s.phase === 'rest' && s.last) {
    const { hit, gold, yours, points } = s.last;
    const what = hit ? (yours ? 'YOU HIT!' : 'CAUGHT!') : yours ? (gold ? 'YOU GOT THE GOLD!' : 'YOU GOT AWAY!') : gold ? 'THEY GOT THE GOLD!' : 'THEY GOT AWAY!';
    return { title: what, sub: yours ? `+${points} for you` : `+${points} for your friend`, hot: yours, left: null };
  }
  if (s.mine) return { title: s.role === 'hand' ? 'READY TO STRIKE' : 'YOU’RE HIDING', sub: 'Waiting for your friend’s pick…', hot: false, left: null };
  return {
    title: s.role === 'hand' ? 'CATCH YOUR FRIEND' : 'DON’T GET CAUGHT',
    sub: s.ready ? 'Your friend has picked. Now you!' : s.role === 'hand' ? `A hit is worth ${DUEL.hit}` : `Gold is worth ${DUEL.gold}, the others ${DUEL.away}`,
    hot: true,
    left: s.phase === 'choose' ? 1 - s.t / s.clock : 1,
  };
}

export function createDuelScreen(app, { session }) {
  const { match } = session;
  const P = { ...paletteFor(getAct(1)) };
  const touch = touchFirst(innerHeight > innerWidth * 1.15);
  const fx = createEffects({ reducedMotion: app.reducedMotion, shakeOn: () => app.save.data.shake });
  const view = createDuelView(P, { reducedMotion: app.reducedMotion });
  let duel = null; // changes when you play again
  let history = [];
  let freeze = 0;
  let gone = 0; // seconds without your friend
  let card = null;
  let leave = null;
  let taught = 0; // the "swipe" help, for the first turns
  let tickAt = 0;

  const layout = () => fightLayout(app.stage.width, app.stage.height);
  const said = document.createElement('p');
  said.className = 'sr-only';
  said.setAttribute('role', 'status');
  app.ui.appendChild(said);
  const say = (text) => {
    if (said.textContent !== text) said.textContent = text;
  };

  const corner = document.createElement('button');
  corner.type = 'button';
  corner.className = 'btn-ghost corner-btn duel-leave';
  corner.textContent = 'LEAVE';
  corner.addEventListener('click', () => askLeave());
  app.ui.appendChild(corner);

  const here = () => session.state === 'open';
  const s = () => match.state.duel.state;

  function quit() {
    app.audio.play('click');
    session.close();
    app.go('title');
  }

  function askLeave() {
    if (leave || card || app.changing) return;
    app.audio.play('click');
    leave = openDialog(app.ui, {
      label: 'Leave the game',
      html: `<h2 class="sheet-title">LEAVE?</h2><p class="sheet-help">The game with your friend ends.</p>
        <button class="btn btn-primary sheet-done" type="button" data-go="stay">STAY</button>
        <button class="btn btn-secondary" type="button" data-go="leave">LEAVE</button>`,
      onClose: () => (leave = null),
      onKey(e, close) {
        if (e.code === 'Escape') {
          e.preventDefault();
          close('esc');
        }
      },
    });
    leave.el.classList.add('duel');
    leave.el.querySelector('[data-go="stay"]').addEventListener('click', () => leave.close('stay'));
    leave.el.querySelector('[data-go="leave"]').addEventListener('click', quit);
    leave.el.querySelector('[data-go="stay"]').focus({ preventScroll: true });
  }

  // --- what you do -------------------------------------------------------------------
  const offDir = app.input.onDirection((dir) => {
    if (card || leave || app.changing || !match.state.duel) return;
    match.press(dir); // even if your friend is away: the pick is sent when they're back
    react();
  });
  const offAny = app.input.onAny(() => app.audio.unlock());
  const onKey = (e) => {
    if (e.code !== 'Escape') return;
    e.preventDefault();
    askLeave();
  };
  window.addEventListener('keydown', onKey);

  // --- what happened -----------------------------------------------------------------
  function react() {
    if (match.state.duel !== duel) begin();
    for (const e of match.events()) {
      switch (e.type) {
        case 'pick':
          taught += 1;
          app.audio.play('dash');
          if (e.slow) fx.popup('TOO SLOW', layout().arena.cx, layout().arena.cy - layout().arena.step * 0.4, { size: layout().arena.step * 0.34, color: P.bone, stroke: P.night, life: 0.8 });
          break;
        case 'ready':
          app.audio.play('clack');
          break;
        case 'show':
          history.push({ yours: e.yours });
          freeze = e.points > 1 ? 0.07 : 0.03;
          fx.shake(e.hit ? 0.6 : 0.25);
          fx.flash(e.hit ? P.blood : P.light, e.hit ? 0.34 : 0.14, 0.28);
          app.audio.play(e.hit ? 'swat' : 'smash', { k: 0.4 });
          if (e.hit) app.audio.play('hit');
          if (e.hit) app.buzz.play(e.yours ? 'lie' : 'hit', { k: 0.5 }); // you feel whose hand it was
          if (e.gold) app.audio.play('close', { pot: 4 });
          say(`${taskWords(s()).title} ${taskWords(s()).sub}. You ${s().me}, your friend ${s().friend}.`);
          break;
        case 'roles':
          app.audio.play('whoosh');
          say(`${ROLE[e.role].title}. ${ROLE[e.role].sub}`);
          break;
        case 'over':
          finish();
          break;
      }
      view.on(e, s(), layout(), fx);
    }
  }

  function begin() {
    duel = match.state.duel;
    history = [];
    card?.remove();
    card = null;
    // turns from before a reload: we only know the points, not who was the Hand. Fill the marks.
    for (let i = 0; i < duel.state.n; i++) {
      const [mine, theirs] = [duel.book[session.side][i], duel.book[session.side === 'host' ? 'guest' : 'host'][i]];
      history.push({ yours: (mine === theirs) === duel.handIsYours(i) });
    }
    document.activeElement?.blur?.();
  }

  // --- the end ------------------------------------------------------------------------
  function finish(left = false) {
    if (card) {
      if (!left) return;
      card.remove();
    }
    leave?.close();
    const st = duel?.state;
    const over = Boolean(st?.over);
    if (!left) app.audio.play(st.won === false ? 'lose' : 'win');
    const title = left && !over ? 'YOUR FRIEND LEFT' : st.won === null ? 'A DRAW' : st.won ? 'YOU WIN' : 'YOUR FRIEND WINS';
    const { wins } = match.state;
    const line = left ? (over ? 'Your friend has left.' : 'Send a new link to play again.') : st.won === null ? 'You know each other too well.' : st.won ? 'You read your friend like a book.' : 'Your friend knew where you’d go.';
    card = document.createElement('section');
    card.className = `poster final-card duel-card${st?.won === false ? ' lost' : ''}`;
    card.innerHTML = `
      <h2 class="poster-title"><span class="poster-title-top">${title}</span></h2>
      <p class="poster-verdict" role="status">${line}</p>
      <hr class="poster-rule">
      <div class="final-stats">
        <p><b>${st?.me ?? 0}</b><span>you</span></p>
        <p><b>${st?.friend ?? 0}</b><span>your friend</span></p>
      </div>
      ${wins.me + wins.friend > 1 ? `<p class="duel-wins">Games won: you ${wins.me}, your friend ${wins.friend}</p>` : ''}
      <div class="poster-actions">
        ${left ? '' : '<button class="btn btn-primary" type="button" data-go="again">PLAY AGAIN</button>'}
        <button class="btn btn-secondary" type="button" data-go="title">TITLE</button>
      </div>`;
    app.ui.appendChild(card);
    card.querySelector('[data-go="title"]').addEventListener('click', quit);
    const again = card.querySelector('[data-go="again"]');
    again?.addEventListener('click', () => {
      app.audio.play('click');
      match.again();
      react();
      look();
    });
    (again ?? card.querySelector('[data-go="title"]')).focus({ preventScroll: true });
    look();
  }

  // Who wants to play again?
  function look() {
    const again = card?.querySelector('[data-go="again"]');
    if (!again) return;
    const { again: me, friendAgain } = match.state;
    const line = card.querySelector('.poster-verdict');
    again.disabled = me;
    const button = me ? 'WAITING…' : 'PLAY AGAIN';
    if (again.textContent !== button) again.textContent = button;
    if (friendAgain && !me && line.textContent !== 'Your friend wants to play again!') line.textContent = 'Your friend wants to play again!';
  }

  react();

  return {
    update(dt) {
      fx.update(dt);
      const time = performance.now() / 1000;
      if (match.state.left) {
        if (!card || card.querySelector('[data-go="again"]')) finish(true);
      }
      if (match.state.duel !== duel) react();
      look();
      gone = here() || card ? 0 : gone + dt;
      if (freeze > 0) {
        freeze -= dt;
        return;
      }
      // time stands still while your friend can't be heard
      if (here() && !match.state.left) match.update(dt);
      react();
      const st = s();
      if (st.phase === 'choose' && !st.mine && st.clock - st.t < 2.05 && here()) {
        tickAt -= dt;
        if (tickAt <= 0) {
          tickAt = 0.5;
          app.audio.play('tick');
        }
      } else tickAt = 0;
      view.update(dt, { s: st, calm: app.reducedMotion(), time });
    },

    draw(ctx) {
      const L = layout();
      const st = s();
      const m = { L, s: st, dpr: app.stage.dpr, calm: app.reducedMotion(), time: performance.now() / 1000 };
      ctx.save();
      ctx.translate(fx.offset.x, fx.offset.y);
      view.draw(ctx, m);
      fx.drawWorld(ctx, L.w);
      ctx.restore();
      drawEdges(ctx, L, P.night, 0.25);
      fx.drawScreen(ctx, L.w, L.h);
      if (card) return;
      drawScore(ctx, L, st, history, P);
      if (st.phase !== 'roles' && gone <= 0.6) drawTask(ctx, L, taskWords(st), P);
      if (taught < 2 && st.phase === 'choose' && !st.mine) drawHelp(ctx, L, touch ? 'Swipe, or tap a spot' : 'Arrow keys or WASD, or click a spot', false, P, L.h * (L.tall ? 0.86 : 0.925));
      if (gone > 0.6) drawBanner(ctx, L, { title: 'WAIT…', sub: 'Your friend can’t be heard. Trying again.', t: gone - 0.6, dur: Infinity }, P);
      else if (st.phase === 'roles') {
        const { title, sub } = ROLE[st.role];
        drawBanner(ctx, L, { title, sub: st.extra ? 'It’s level! One turn each.' : sub, t: st.t, dur: DUEL.roles }, P);
      }
    },

    debug: () => ({ session, match, state: s(), here: here(), card: Boolean(card), gone }),
    tapOrigin: () => {
      const { cx, cy, step } = layout().arena;
      return { x: cx, y: cy, deadZone: step * 0.3 };
    },
    exit() {
      offDir();
      offAny();
      window.removeEventListener('keydown', onKey);
      leave?.close();
      card?.remove();
      corner.remove();
      said.remove();
      session.close();
    },
  };
}
