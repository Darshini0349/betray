// The full-screen canvas. Handles sharp drawing on high-DPI screens and window resizes.
// Drawing code always works in CSS pixels (stage.width x stage.height).

const MAX_DPR = 2; // more pixels than this costs frame rate on phones for no visible gain

export function createStage(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const listeners = new Set();
  const stage = { canvas, ctx, width: 0, height: 0, dpr: 1 };

  function resize() {
    stage.dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    stage.width = window.innerWidth;
    stage.height = window.innerHeight;
    canvas.width = Math.round(stage.width * stage.dpr);
    canvas.height = Math.round(stage.height * stage.dpr);
    canvas.style.width = `${stage.width}px`;
    canvas.style.height = `${stage.height}px`;
    ctx.setTransform(stage.dpr, 0, 0, stage.dpr, 0, 0);
    listeners.forEach((fn) => fn(stage));
  }

  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', resize);
  resize();

  stage.onResize = (fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  };
  return stage;
}
