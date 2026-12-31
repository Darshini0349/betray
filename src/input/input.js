// Turns keys, swipes and taps into one thing: a direction ('left' | 'right' | 'up' | 'down').
//
//   const input = createInput(surface);
//   const off = input.onDirection((dir) => ...);
//   input.onAny(() => ...)   // any key / tap, for "press to continue"

const KEYS = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  KeyA: 'left',
  KeyD: 'right',
  KeyW: 'up',
  KeyS: 'down',
};

const SWIPE_MIN = 22; // px before a drag counts as a swipe

// A phone or tablet (a finger, no hover): show "tap" and "swipe" instead of key names.
// A tall window counts too, so a narrow desktop window still reads sensibly.
export function touchFirst(tall = false) {
  const q = (m) => Boolean(globalThis.matchMedia?.(m).matches);
  return q('(hover: none) and (pointer: coarse)') || (tall && !q('(hover: hover)'));
}

export function directionFromVector(dx, dy) {
  if (Math.abs(dx) >= Math.abs(dy)) return dx < 0 ? 'left' : 'right';
  return dy < 0 ? 'up' : 'down';
}

export function createInput(surface, { tapOrigin } = {}) {
  const dirListeners = new Set();
  const anyListeners = new Set();
  let swipe = null;

  const emitDir = (dir, source) => dirListeners.forEach((fn) => fn(dir, source));
  const emitAny = (source) => anyListeners.forEach((fn) => fn(source));

  function onKeyDown(e) {
    if (e.repeat) return;
    const dir = KEYS[e.code];
    if (dir) {
      e.preventDefault();
      emitDir(dir, 'key');
    }
    if (dir || e.code === 'Space' || e.code === 'Enter') emitAny('key');
  }

  function onPointerDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    // A mouse doesn't swipe, so its press counts at once. (A finger's may still become a swipe.)
    if (e.pointerType === 'mouse') {
      tap(e);
      return;
    }
    swipe = { id: e.pointerId, x: e.clientX, y: e.clientY, fired: false };
    // keep the swipe even if the finger slides over a button or off the edge
    try {
      surface.setPointerCapture?.(e.pointerId);
    } catch {
      // the pointer is already gone: fine
    }
  }

  function onPointerMove(e) {
    if (!swipe || swipe.id !== e.pointerId || swipe.fired) return;
    const dx = e.clientX - swipe.x;
    const dy = e.clientY - swipe.y;
    if (Math.hypot(dx, dy) >= SWIPE_MIN) {
      swipe.fired = true; // fire mid-swipe: no need to lift the finger
      emitDir(directionFromVector(dx, dy), 'swipe');
      emitAny('swipe');
    }
  }

  function onPointerUp(e) {
    if (!swipe || swipe.id !== e.pointerId) return;
    const wasSwipe = swipe.fired;
    swipe = null;
    if (!wasSwipe) tap(e);
  }

  // A plain tap: dodge toward where you tapped, measured from the player's spot.
  function tap(e) {
    const origin = tapOrigin?.();
    if (origin) {
      const dx = e.clientX - origin.x;
      const dy = e.clientY - origin.y;
      if (Math.hypot(dx, dy) > origin.deadZone) emitDir(directionFromVector(dx, dy), 'tap');
    }
    emitAny('tap');
  }

  window.addEventListener('keydown', onKeyDown);
  surface.addEventListener('pointerdown', onPointerDown);
  surface.addEventListener('pointermove', onPointerMove);
  surface.addEventListener('pointerup', onPointerUp);
  surface.addEventListener('pointercancel', () => (swipe = null));

  return {
    // This touch was used the moment it landed: lifting that finger must not count as another tap.
    spend() {
      swipe = null;
    },
    onDirection(fn) {
      dirListeners.add(fn);
      return () => dirListeners.delete(fn);
    },
    onAny(fn) {
      anyListeners.add(fn);
      return () => anyListeners.delete(fn);
    },
  };
}
