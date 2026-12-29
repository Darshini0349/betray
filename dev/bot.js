// Dev-only: plays one whole game in REAL time (real loop, curtains, timers), from the title
// to the result poster, pressing keys like a person would (0.35s after the guess shows).
//   const { playRealTime } = await import('/dev/bot.js');
//   playRealTime(window.__betray, 'win' | 'loss');   then read window.__bot
// It records frame times, so you can check it holds 60fps through the whole fight.

const K = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown' };
const press = (code) => window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code, bubbles: true }));
const other = (g) => ['up', 'down', 'left', 'right'].find((x) => x !== g);

export function playRealTime(A, goal, { reaction = 0.35 } = {}) {
  // win: follow its guess until it's over 80% sure, then break it. loss: always go left.
  const choose = goal === 'win' ? (t) => (t.confidence > 0.8 ? other(t.guess) : t.guess) : () => 'left';
  const bot = { goal, done: false, screens: [], turns: [], frames: [], start: performance.now(), error: null };
  window.__bot = bot;
  A.hold = false;
  A.go('title', {});
  let pressedOn = null; // the screen object or turn we already pressed for
  let last = null;

  function tick(t) {
    try {
      if (last !== null) {
        bot.frames.push(t - last);
        if (t - last > 25) bot.slow = [...(bot.slow ?? []), { ms: Math.round(t - last), screen: A.screenName, phase: A.screen?.debug?.()?.phase ?? '-', changing: A.changing }];
      }
      last = t;
      const name = A.screenName;
      if (bot.screens[bot.screens.length - 1] !== name) bot.screens.push(name);
      if (!A.changing) {
        if ((name === 'title' || name === 'map') && pressedOn !== A.screen) {
          pressedOn = A.screen;
          setTimeout(() => press('Enter'), 400); // a beat to look at the screen
        } else if (name === 'fight') {
          const d = A.screen.debug();
          if (d.phase === 'intro' && d.phaseTime > 0.8 && pressedOn !== A.screen) {
            pressedOn = A.screen;
            press('Space');
          } else if (d.phase === 'dodge' && pressedOn !== d.turn && d.phaseTime >= reaction) {
            pressedOn = d.turn;
            const move = choose(d.turn);
            bot.turns.push({ n: d.turn.turn, guess: d.turn.guess, c: +d.turn.confidence.toFixed(2), move });
            press(K[move]);
          }
        } else if (name === 'result') {
          bot.done = true;
          bot.ms = Math.round(performance.now() - bot.start);
          bot.poster = document.querySelector('.poster h1')?.getAttribute('aria-label');
          bot.focused = document.activeElement?.textContent?.trim();
          return;
        }
      }
    } catch (e) {
      bot.error = String(e);
      return;
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  return bot;
}

export function frameReport(frames) {
  const s = [...frames].sort((a, b) => a - b);
  const pick = (q) => +s[Math.min(s.length - 1, Math.floor(s.length * q))].toFixed(1);
  return { frames: s.length, median: pick(0.5), p95: pick(0.95), p99: pick(0.99), worst: +s[s.length - 1].toFixed(1), over25ms: s.filter((x) => x > 25).length };
}
