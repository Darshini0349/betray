// Pictures: paint something once onto its own canvas, then reuse it until it changes. The map does
// this with its masks, because painting nine of them from scratch 60 times a second is too slow.
//
//   const pics = createPictures({ perFrame: 3 });
//   pics.frame();                                      // once, at the start of every frame
//   pics.draw(ctx, 'act-3', look, { x, y, half }, (c) => drawMask(c, { cx: 0, cy: 0, r }, ...));
//
//   look: a text that says what it looks like now. A new look means a new picture, but at most
//         `perFrame` repaints a frame: the rest keep their old one for a frame or two. (A first
//         picture, or one for a new screen size, is always painted.)
//   half: half the picture's width and height around (x, y). It lands on whole pixels, so it's as
//         sharp as painting straight onto the screen.

export function createPictures({ perFrame = 3 } = {}) {
  const made = new Map();
  let left = perFrame;
  let painted = 0;

  return {
    frame() {
      left = perFrame;
    },
    draw(ctx, name, look, { x, y, half }, paint) {
      const m = ctx.getTransform();
      const scale = Math.hypot(m.a, m.b) || 1; // real pixels per unit
      const size = Math.max(2, Math.ceil(half * scale) * 2);
      let pic = made.get(name);
      const fresh = !pic || pic.size !== size || pic.scale !== scale;
      if (fresh || (pic.look !== look && left > 0)) {
        if (fresh) {
          const canvas = document.createElement('canvas');
          canvas.width = canvas.height = size;
          pic = { canvas, size, scale };
          made.set(name, pic);
        } else left -= 1;
        const c = pic.canvas.getContext('2d');
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.clearRect(0, 0, size, size);
        c.setTransform(scale, 0, 0, scale, size / 2, size / 2);
        c.save(); // (whatever paint() sets must not reach the next repaint)
        paint(c);
        c.restore();
        pic.look = look;
        painted += 1;
      }
      const snap = (v) => Math.round(v * scale) / scale;
      const s = size / scale;
      ctx.drawImage(pic.canvas, snap(x) - s / 2, snap(y) - s / 2, s, s);
    },
    get painted() {
      return painted;
    },
  };
}
