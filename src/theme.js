// ONE place for the look and feel: colours, fonts, spacing, sizes and timings.
// Canvas code reads this directly; CSS gets the same values as custom properties
// (applyThemeToCss, called once at start-up), so style.css has no colours of its own.
// A level can override colours with its own `theme` object (see src/levels/level-01.js), and may
// add colours for its mask only: `paint`, greasepaint (Acts III and IV) or varnish (Act VI) or a painted hand (Act VII) or tears and curls (Act VIII), `metal`,
// a monocle (Acts IV and V) or a clock's rim (Act VII), and `patchBlue`, `patchPlum`, `patchGreen`, the pieces Act V's mask is sewn from.
// Game RULES (damage, dodge time limits) live in the level config, not here.
//
// Colour rule: oxblood and velvet for the room, bone for the actors, and brass ONLY
// for things the player must notice right now.

export const theme = {
  color: {
    bg: '#4a0e16', // oxblood: the back curtain
    bgDeep: '#16040a',
    night: '#080103', // near-black: shadows, bar tracks
    velvet: '#5a1120', // front curtains
    velvetLight: '#7f2032', // fold highlights
    velvetDark: '#1c0307', // fold shadows
    floor: '#24060c', // stage boards
    light: '#ffe7c2', // the warm spotlight
    bone: '#efe5cf',
    boneShade: '#c9bea6',
    boneDim: '#857a6b', // shapes only: too dim for small text
    muted: '#a89c88', // small quiet text (passes 4.5:1 on the dark stage)
    shine: '#fffcf4', // the light edge of a scratch or crack
    brass: '#dba844', // ONLY for things the player must notice
    ink: '#1a0508',
    blood: '#c22c41',
    pulse: '#780a18', // low-HP heartbeat at the screen edges
    // The chart of the fight report, on the bone card. Checked: the first two also differ for colour-blind
    // eyes, and each has its own shape. calm is the quiet rest.
    chartLie: '#a86c00',
    chartMiss: '#a3142c',
    chartCalm: '#a59a8b',
  },

  // Both fonts are bundled (npm @fontsource, OFL licence): nothing loads from the web.
  font: {
    display: "'Cinzel', Georgia, 'Times New Roman', serif", // titles and numbers
    body: "'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif", // everything else
  },

  // Spacing scale in CSS pixels (also used by the DOM cards).
  space: { xs: 4, s: 8, m: 16, l: 24, xl: 40 },

  timing: {
    windup: 0.4, // guess on screen before the dodge clock starts (you may already move)
    impact: 0.09, // seconds into the strike when the hit lands
    resolve: 0.44, // key press -> next guess. Betrayal adds its freeze (0.10-0.24s): max ~0.68s
    dash: 0.05, // your move takes 50ms
    curtainClose: 0.1, // curtains between screens: close + open = 0.24s
    curtainOpen: 0.14,
    teachTick: 5, // Act VII's first fight: the clock while a hint tells you to wait for the tick (its middle)
    swap: 1.15, // Act IX: the clock waits while it changes masks
    slowTimer: 1.5, // "Slower timer" setting: this much more time to dodge
    resumeHold: 0.35, // after un-pausing, a beat to find the screen again
  },

  // Fight sizes are fractions of the arena step or the mask radius.
  fight: {
    clawSize: 0.9, // x arena step
    clawLift: 0.22, // how far outside its spot the claw's talons hover (x step)
    playerSize: 0.4, // x arena step
    ringRadius: 0.46, // x arena step
    // The "Ready to betray" mark on the meter. Not a rule: any lie past the BETRAYAL line
    // (55%) works, but past this one it hits hard. The poster's tips use it too.
    // A level can set its own `readyLine` (Acts VI and VII: 55%, because waiting loses there).
    readyLine: 0.8,
    meterMark: 0.8, // how far the 55% and 80% marks stick up above the meter, x bar height
    readyFlash: 0.45, // seconds the meter flashes brass when it passes the ready line
    pin: 0.38, // Acts III and V: the "you run here" pin: how far it hangs below the meter, x bar height
    clawShadow: 0.44, // Acts III and V: half width of a real claw's shadow, x arena step
    floorEye: 0.32, // Acts IV and V: half width of the eye on a spot it has seen, x arena step
    // Act VII: the ring's two halves, x its usual width: the half it expects is thick, the other thin.
    halfThick: 2.1,
    halfThin: 0.7,
    waitLift: 0.3, // Act VII: how much higher the claw hangs in the half it doesn't expect, x arena step
    twinClaw: 0.76, // Act VIII: two claws, so each is smaller, x arena step
    twinApart: 0.3, // ... and on the same spot they sit this far to each side, x arena step
    nextMask: 0.42, // Act IX: the mask waiting at the side, x the big one's radius
    handSize: 1.02, // Act X: the claw in your hand, x arena step
    mirror: 1.62, // Act X: half width of the mirror around your reflection, x arena step
    closedSpot: 0.32, // Act VI: half width of the no-entry sign on your last spot, x arena step
  },

  // The theatre around the fight.
  stage: {
    curtain: 0.1, // side curtain width, x screen width (laptop)
    curtainTall: 0.055, // ... on a phone
    curtainShort: 0.06, // ... on a phone held sideways (room for the two-column poster)
    valance: 0.065, // top drape depth, x screen height
    folds: 5, // folds per side curtain
    beam: 2.6, // spotlight width where it hits the floor, x arena step
    dust: 48, // specks floating in the light (phones get 60% of this)
  },
};

export function paletteFor(level) {
  return { ...theme.color, ...(level?.theme ?? {}) };
}

// Only the colours a level's mask adds: the map hangs every mask in Act I's room.
export function maskColors(level) {
  const own = level?.theme ?? {};
  return Object.fromEntries(['paint', 'metal', 'patchBlue', 'patchPlum', 'patchGreen'].filter((k) => own[k]).map((k) => [k, own[k]]));
}

// alpha('#efe5cf', 0.3) -> 'rgba(239,229,207,0.3)'. Lets drawing code fade a theme colour
// instead of hard-coding rgba() numbers.
const rgbCache = new Map();
export function alpha(hex, a) {
  let rgb = rgbCache.get(hex);
  if (!rgb) {
    const n = parseInt(hex.slice(1), 16);
    rgb = `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
    rgbCache.set(hex, rgb);
  }
  return `rgba(${rgb},${a})`;
}

// A level's colour overrides as CSS custom properties on one element (the poster, the pause
// menu), so its paper and buttons match that level's stage.
export function applyLevelColors(el, level) {
  for (const [k, v] of Object.entries(level?.theme ?? {})) el.style.setProperty(`--${kebab(k)}`, v);
}

const kebab = (s) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

// Copy the theme into CSS custom properties: --bone, --font-display, --space-m ...
export function applyThemeToCss(root = document.documentElement) {
  for (const [k, v] of Object.entries(theme.color)) root.style.setProperty(`--${kebab(k)}`, v);
  root.style.setProperty('--font-display', theme.font.display);
  root.style.setProperty('--font-body', theme.font.body);
  for (const [k, v] of Object.entries(theme.space)) root.style.setProperty(`--space-${k}`, `${v}px`);
}
