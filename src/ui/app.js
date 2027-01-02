// Wires everything together and runs the frame loop.
// Screens: title -> act I -> story -> act II -> story -> act III -> story -> final (src/show).
//          title -> duel: two friends on two phones (src/duel).
// app.go(name, params) closes the curtains, swaps the screen while they're shut, and opens them.
// A screen is: create(app, params) -> { update(dt), draw(ctx), exit(), tapOrigin?(), debug?() }

import { createStage } from '../render/stage.js';
import { createInput } from '../input/input.js';
import { createBuzz } from '../input/buzz.js';
import { createAudio } from '../audio/audio.js';
import { createSave } from './save.js';
import { createAccount } from '../account/account.js';
import { pickSetup } from '../account/config.js';
import { createCurtain } from './curtain.js';
import { createTitleScreen } from './titleScreen.js';
import { createShowScreen } from '../show/showScreen.js';
import { createStoryScreen } from '../show/storyScreen.js';
import { createFinalScreen } from '../show/finalScreen.js';
import { createDuelScreen } from '../duel/duelScreen.js';

const SCREENS = {
  title: createTitleScreen,
  act: createShowScreen,
  story: createStoryScreen,
  final: createFinalScreen,
  duel: createDuelScreen,
};

const MAX_DT = 1 / 20; // after a tab switch, don't jump the game forward

export function createApp({ canvas, uiRoot }) {
  const stage = createStage(canvas);
  const setup = pickSetup();
  const save = createSave(undefined, setup.pretend ? 'betray.pretend.save' : undefined); // pretend players never touch the real save
  const account = createAccount({ save, setup });
  const audio = createAudio({ muted: save.data.muted, volume: save.data.volume, music: save.data.music });
  const buzz = createBuzz({ on: save.data.buzz });
  const motionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const reducedMotion = () => Boolean(motionQuery?.matches);
  const curtain = createCurtain(document.body, { reducedMotion });

  let screen = null;
  let screenName = null;
  let pending = null; // the screen we're changing to, while the curtains close

  function swap(name, params) {
    screen?.exit?.();
    screenName = name;
    screen = SCREENS[name](app, params);
  }

  const app = {
    stage,
    save,
    account,
    audio,
    buzz,
    curtain,
    ui: uiRoot,
    reducedMotion,
    // Player settings (saved): { muted, volume, music, shake, buzz, slowTimer }
    settings: {
      get data() {
        return save.data;
      },
      set(patch) {
        save.set(patch);
        audio.setMuted(save.data.muted);
        audio.setVolume(save.data.volume);
        audio.setMusic(save.data.music);
        buzz.setOn(save.data.buzz);
      },
    },
    input: createInput(canvas, { tapOrigin: () => screen?.tapOrigin?.() }),
    get screenName() {
      return screenName;
    },
    get screen() {
      return screen;
    },
    get changing() {
      return Boolean(pending);
    },
    // { instant: true } skips the curtains (tests and screenshots).
    go(name, params = {}, { instant = false } = {}) {
      if (name === 'act' && account.mustLogIn(params.act)) {
        // Act I is free. For the others the title opens with the login card, and goes on from there.
        params = { login: params.act };
        name = 'title';
      }
      if (instant) {
        pending = null;
        curtain.snapOpen();
        swap(name, params);
        return;
      }
      if (pending) return; // already on the way somewhere: ignore double presses
      pending = { name, params };
      curtain.close(() => {
        const p = pending;
        pending = null;
        swap(p.name, p.params);
      });
    },
  };

  // Browsers only allow sound after a gesture: unlock on the first key or tap anywhere.
  const unlock = () => audio.unlock();
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);

  function tick(dt) {
    curtain.update(dt);
    screen?.update(dt);
  }

  // Debug/test hook: advance the game by `seconds` in 60fps steps, then draw once.
  app.step = (seconds) => {
    for (let t = 0; t < seconds; t += 1 / 60) tick(1 / 60);
    screen?.draw(stage.ctx);
  };

  // One frame without drawing: checks that play a whole act this way take a second, not a minute.
  app.skip = (dt = 1 / 60) => tick(dt);

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(MAX_DT, (now - last) / 1000);
    last = now;
    if (!app.hold) {
      // app.hold = true freezes the real clock (for screenshots driven by app.step)
      tick(dt);
      screen?.draw(stage.ctx);
    }
    requestAnimationFrame(frame);
  }

  return {
    app,
    start() {
      swap('title', {});
      curtain.startClosed(); // the curtains open on the title
      account.start(); // still logged in from last time? (does nothing for everybody else)
      requestAnimationFrame(frame);
    },
  };
}
