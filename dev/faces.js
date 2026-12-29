// Dev-only: one mask in many moods on one picture, saved to docs/screens/<name>.png.
//   await (await import('/dev/faces.js')).faces(5, 'tmp-faces');   (Act VI: faces(6, 'x', { moods: SONG }), Act VII: CUE)
import { drawMask, makeCrack } from '/src/render/mask.js';
import { paletteFor } from '/src/theme.js';
import { getLevel } from '/src/levels/index.js';

const memory = { left: 3.4, right: 0.6, up: 1.3, down: 0.2 };
const cracks = [[11, 0.4], [905, 0.8], [77, 0.6]].map(([seed, size]) => ({ geom: makeCrack(seed, size), grow: 1 }));
export const MOODS = [
  ['real, left', { gazeX: -1, squint: 0.6 }],
  ['real, right', { gazeX: 1, squint: 0.6 }],
  ['real, up', { gazeY: -1, squint: 0.7 }],
  ['real, down', { gazeY: 1, squint: 0.7 }],
  ['fake', { stare: 1, squint: 0.7 }],
  ['fake, cracked', { stare: 1, squint: 0.7, cracks }],
  ['a lie lands', { shock: 1, squint: 0.7, cracks }],
  ['old lie', { smirk: 1, glint: 1, squint: 0.7 }],
  ['it won', { laugh: 1, squint: 0.4, cracks }],
  ['small', { gazeX: 1, squint: 0.4, tallies: false, small: true }],
];

// Act VI never fakes: its eyes are closed until a lie lands.
export const SONG = [
  ['listening, unsure', { gazeX: -0.6, squint: 0.1, tilt: -0.045, guess: 'left', closed: 'up' }],
  ['listening, sure', { gazeX: 1, squint: 0.55, tilt: 0.075, guess: 'right', closed: 'left' }],
  ['a lie lands', { shock: 1, squint: 0.5, guess: 'left', closed: 'up', cracks: cracks.slice(0, 1) }],
  ['it hit you', { smirk: 0.55, squint: 0.5, guess: 'left', closed: 'up' }],
  ['not fooled', { smirk: 1, squint: 0.3, guess: 'left', closed: 'up' }],
  ['cracked', { squint: 0.5, guess: 'left', closed: 'up', cracks }],
  ['it won', { laugh: 1, squint: 0.4, cracks }],
  ['you won', { shock: 1, split: 0.35, cracks }],
  ['bare', { tallies: false }],
  ['small', { squint: 0.4, tallies: false, small: true }],
];

// Act VII: the clock in its eye runs, and the half it expects is shaded.
const timed = { ...memory, early: 4.2, late: 1.3 };
const CUE_BASE = { memory: timed, when: 'early', squint: 0.4 };
export const CUE = [
  ['expects early', { gazeX: -1, clock: 0.2 }],
  ['late, and it expected early', { gazeX: -1, clock: 0.7 }],
  ['expects late', { gazeX: 1, clock: 0.3, when: 'late' }],
  ['a lie lands', { shock: 1, clock: 0.6, cracks: cracks.slice(0, 1) }],
  ['it hit you', { smirk: 0.55, clock: 0.3 }],
  ['not fooled', { smirk: 1, clock: 0.6 }],
  ['cracked', { gazeY: -1, clock: 0.45, cracks }],
  ['it won', { laugh: 1, when: null, cracks }],
  ['you won', { shock: 1, split: 0.35, when: null, cracks }],
  ['small', { tallies: false, small: true, when: null }],
].map(([label, pose]) => [label, { ...CUE_BASE, ...pose }]);

// Act VIII: each mood for Tragedy and Comedy.
const twin = (label, pose) => ['tragedy', 'comedy'].map((look) => [`${look}: ${label}`, { look, last: look === 'comedy' && pose.tallies !== false ? 'left' : null, ...pose }]);
export const PAIR = [
  twin('looking', { gazeX: -1, squint: 0.4 }),
  twin('sure', { gazeY: 1, squint: 0.7 }),
  twin('crash', { shock: 1, squint: 0.5, cracks: cracks.slice(0, 1) }),
  twin('it hit you', { smirk: 0.55, squint: 0.4 }),
  twin('not fooled', { smirk: 1, squint: 0.4 }),
  twin('cracked', { gazeX: 1, squint: 0.5, cracks }),
  twin('it won', { laugh: 1, cracks }),
  twin('you won', { shock: 1, split: 0.35, cracks }),
  [['bare', { tallies: false }], ['small, on the map', { tallies: false, small: true }]],
].flat();

export async function faces(id, name, { cell = 380, cols = 5, moods = MOODS } = {}) {
  const level = getLevel(id);
  const P = paletteFor(level);
  const c = document.createElement('canvas');
  c.width = cols * cell;
  c.height = Math.ceil(moods.length / cols) * cell;
  const g = c.getContext('2d');
  g.fillStyle = P.bg;
  g.fillRect(0, 0, c.width, c.height);
  moods.forEach(([label, pose], i) => {
    const x = (i % cols) * cell;
    const y = Math.floor(i / cols) * cell;
    const full = { look: level.look, memory, guess: pose.gazeX === 1 ? 'right' : pose.gazeY === -1 ? 'up' : pose.gazeY === 1 ? 'down' : 'left', ...pose };
    if (pose.small) {
      // the sizes on the map: a laptop, a phone
      for (const [r, dx, dy] of [[40, 0.3, 0.3], [30, 0.7, 0.3], [75, 0.5, 0.68]]) drawMask(g, { cx: x + cell * dx, cy: y + cell * dy, r }, full, P);
    } else drawMask(g, { cx: x + cell / 2, cy: y + cell * 0.47, r: cell * 0.42 }, full, P);
    g.fillStyle = P.bone;
    g.font = `600 ${Math.round(cell * 0.045)}px Inter`;
    g.textAlign = 'center';
    g.fillText(label, x + cell / 2, y + cell * 0.97);
  });
  const b = await new Promise((r) => c.toBlob(r));
  await fetch(`/__shot?name=${name}`, { method: 'POST', body: b });
}
