// Dev-only: steers an act to a wanted moment for screenshots and checks (see drive.js).
//   const a = await (await import('/dev/act.js')).createAct(window.__betray, 5);
import { createDriver } from '/dev/drive.js';
import { getLevel } from '/src/levels/index.js';
import { createRng } from '/src/engine/rng.js';
import { createFight } from '/src/engine/fight.js';
import { bots } from '/tests/bots.js';

const K = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown' };

export async function createAct(A, id = 4) {
  const d = createDriver(A);
  const level = getLevel(id);
  const rng = createRng(5);
  const now = () => A.screen.debug();
  const act = {
    d,
    level,
    // seenHints: false plays the first-fight hints
    start(seenHints = true, lv = level) {
      A.save.set({ tutorials: Object.fromEntries([2, 3, 4, 5, 6, 7, 8, 9, 10].filter((n) => seenHints || n !== id).map((n) => [n, true])) });
      A.go('fight', { level: lv, retry: true }, { instant: true });
    },
    toDodge() {
      for (let i = 0; i < 120 && now().phase !== 'dodge'; i++) A.step(1 / 60);
      return now().turn;
    },
    // (Act VII: [direction, 'early' | 'late'], and it waits for the tick)
    press(m) {
      const [dir, at] = [m].flat();
      if (at === 'late') for (let i = 0; i < 400 && now().half !== 'late' && now().phase !== 'strike'; i++) A.step(1 / 60);
      if (dir) d.press(K[dir]);
    },
    move(m) {
      act.press(m);
      d.finishTurn();
    },
    // repeat `habit` until it's at least `sure`
    sit(habit, sure) {
      for (let i = 0; i < 14; i++) {
        const t = act.toDodge();
        if (t.guess === habit && t.confidence >= sure) return t;
        act.move(habit);
      }
      return act.toDodge();
    },
    // a new fight where it has seen `exits` from `habit`, and is sure again
    eyes(habit, exits) {
      act.start();
      for (const e of exits) {
        act.sit(habit, 0.7);
        act.move(e);
      }
      return act.sit(habit, 0.6);
    },
    // a whole fight played by one of the test bots; stops on the result card and returns its words
    play(name) {
      const move = bots[name].make ? bots[name].make() : bots[name];
      act.start();
      for (let i = 0; i < 9000 && A.screenName === 'fight'; i++) {
        const { phase, turn } = now();
        if (phase === 'end') A.step(2);
        else if (phase === 'dodge') act.move(move({ ...turn, rng }));
        else A.step(1 / 60);
      }
      A.step(1);
      return now().text;
    },
    // Finds a fight where a turn passes `pred(turn)`, played by a test bot, and stops the real
    // screen on that turn. The search runs on the engine alone, so it's quick; the screen then
    // replays the same fight (same seed, same moves).
    want(pred, name, seenHints = true) {
      const stop = performance.now() + 2500; // never hang the page on a rare moment
      for (let seed = 1; seed <= 3000 && performance.now() < stop; seed++) {
        const seeded = { ...level, brain: (params) => level.brain(params, createRng(seed)) };
        const fight = createFight(seeded, { seed });
        const move = bots[name].make ? bots[name].make() : bots[name];
        const r = createRng(seed);
        const moves = [];
        while (!fight.state.over) {
          const turn = fight.startTurn();
          if (pred(turn)) {
            act.start(seenHints, seeded);
            for (const m of moves) act.quick(m);
            act.toMove();
            for (let k = 0; k < 24; k++) A.step(1 / 60);
            return now().turn;
          }
          moves.push(move({ ...turn, rng: r }));
          fight.resolve(...[moves[moves.length - 1]].flat());
        }
      }
      return null;
    },
    // a turn nobody looks at: big steps, so replaying a long fight takes seconds, not a minute
    quick(m) {
      act.toMove(0.05);
      act.press(m);
      if (!m) for (let i = 0; i < 90 && now().phase !== 'strike'; i++) A.step(0.05); // too slow
      for (let i = 0; i < 60 && now().phase === 'strike'; i++) A.step(0.05);
    },
    // until you may move (a hint that holds the clock waits in the windup)
    toMove(dt = 1 / 60) {
      for (let i = 0; i < 120 && now().phase !== 'dodge' && !(now().phase === 'windup' && now().phaseDur === Infinity); i++) A.step(dt);
    },
    async full(name) {
      A.step(0);
      const b = await new Promise((r) => A.stage.canvas.toBlob(r));
      await fetch(`/__shot?name=${name}`, { method: 'POST', body: b });
    },
  };
  return act;
}
