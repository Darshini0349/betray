// Dev-only helper for screenshots and play-tests from the browser console:
//   const { createDriver } = await import('/dev/drive.js');
//   const d = createDriver(window.__betray); await d.mid();
// It freezes the real clock (app.hold) and advances the game with app.step().

export function createDriver(A) {
  const press = (code) => window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
  const K = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown' };
  const other = (g) => ['up', 'down', 'left', 'right'].find((x) => x !== g);
  const breaker = (t) => (t.confidence > 0.8 ? other(t.guess) : t.guess);
  let level;

  A.hold = true;

  async function fresh({ tutorial = true } = {}) {
    level = level ?? (await import('/src/levels/index.js')).getLevel(1);
    A.save.reset();
    if (!tutorial) A.save.set({ tutorialDone: true });
    A.go('fight', { level }, { instant: true });
    A.step(0.5);
    press('Space');
    A.step(0.05);
  }

  // Wait out the windup, then dodge where `choose(turn)` says.
  function turn(choose) {
    for (let i = 0; i < 120 && A.screen.debug().phase !== 'dodge'; i++) A.step(1 / 60);
    const t = A.screen.debug().turn;
    press(K[choose(t)]);
    return t;
  }

  function finishTurn() {
    for (let i = 0; i < 300 && A.screen.debug?.().phase === 'strike'; i++) A.step(1 / 60);
  }

  function playOut(choose) {
    for (let i = 0; i < 120 && A.screenName === 'fight'; i++) {
      if (A.screen.debug().phase === 'end') {
        A.step(2);
        continue;
      }
      turn(choose);
      finishTurn();
    }
    A.step(1);
  }

  // Save the canvas at full size to docs/screens/<name>.png (dev server only).
  async function shot(name) {
    A.step(0); // make sure the latest frame is drawn
    const blob = await new Promise((r) => A.stage.canvas.toBlob(r, 'image/png'));
    const res = await fetch(`/__shot?name=${encodeURIComponent(name)}`, { method: 'POST', body: blob });
    return res.text();
  }

  // Like shot(), but with the page layer on top (poster, buttons, menus, curtains), so the
  // image matches what you see. The page elements are copied with their computed styles into
  // an SVG and drawn over the canvas. Fonts are embedded so the text looks right.
  async function shotFull(name) {
    A.step(0);
    // Jump CSS animations to their end: in a hidden pane they never run, and the poster
    // would be copied at its first frame (invisible).
    document.getAnimations().forEach((a) => a.finish());
    const c = A.stage.canvas;
    const w = innerWidth;
    const h = innerHeight;
    const wrap = document.createElement('div');
    wrap.setAttribute('style', `position:relative;width:${w}px;height:${h}px;overflow:hidden;`);
    const style = document.createElement('style');
    style.textContent = await embeddedFonts();
    wrap.appendChild(style);
    const layers = [document.getElementById('ui'), document.querySelector('.curtain.active')].filter(Boolean);
    for (const el of layers) wrap.appendChild(styledCopy(el));
    const xml = new XMLSerializer().serializeToString(wrap);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${c.width}" height="${c.height}" viewBox="0 0 ${w} ${h}"><foreignObject x="0" y="0" width="${w}" height="${h}">${xml}</foreignObject></svg>`;
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    await img.decode();
    await sleep(120); // let the embedded fonts settle
    const out = document.createElement('canvas');
    out.width = c.width;
    out.height = c.height;
    const g = out.getContext('2d');
    g.drawImage(c, 0, 0);
    g.drawImage(img, 0, 0, out.width, out.height);
    const blob = await new Promise((r) => out.toBlob(r, 'image/png'));
    return (await fetch(`/__shot?name=${encodeURIComponent(name)}`, { method: 'POST', body: blob })).text();
  }

  // Combine saved shots into one image grid (for quick side-by-side review).
  async function sheet(names, out, { cols = 2, width = 900 } = {}) {
    const imgs = await Promise.all(
      names.map(
        (n) =>
          new Promise((res, rej) => {
            const img = new Image();
            img.onload = () => res(img);
            img.onerror = rej;
            img.src = `/docs/screens/${/\.\w+$/.test(n) ? n : `${n}.png`}?t=${Date.now()}`; // .png unless named
          }),
      ),
    );
    const cellW = width;
    const cellH = Math.round((imgs[0].height / imgs[0].width) * cellW);
    const rows = Math.ceil(imgs.length / cols);
    const c = document.createElement('canvas');
    c.width = cellW * cols + (cols - 1) * 8;
    c.height = cellH * rows + (rows - 1) * 8;
    const g = c.getContext('2d');
    g.fillStyle = '#000';
    g.fillRect(0, 0, c.width, c.height);
    imgs.forEach((img, i) => g.drawImage(img, (i % cols) * (cellW + 8), Math.floor(i / cols) * (cellH + 8), cellW, cellH));
    const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    return (await fetch(`/__shot?name=${encodeURIComponent(out)}`, { method: 'POST', body: blob })).text();
  }

  return {
    sleep,
    press,
    shot,
    shotFull,
    sheet,
    fresh,
    turn,
    finishTurn,
    other,
    breaker,
    // advance until the fight screen reaches `phase` (or give up after `max` seconds)
    until(phase, max = 5) {
      for (let i = 0; i < max * 60 && A.screen.debug?.().phase !== phase; i++) A.step(1 / 60);
      return A.screen.debug?.();
    },
    async intro() {
      level = level ?? (await import('/src/levels/index.js')).getLevel(1);
      A.save.reset();
      A.go('fight', { level }, { instant: true });
      A.step(0.5);
    },
    // Turn 3 of the tutorial: LEFT 73%, mid-dodge.
    async mid() {
      await fresh();
      turn(() => 'left');
      finishTurn();
      turn(() => 'left');
      finishTurn();
      for (let i = 0; i < 120 && A.screen.debug().phase !== 'dodge'; i++) A.step(1 / 60);
      A.step(0.5);
      return A.screen.debug();
    },
    // Teach it `dir` n times, then stop mid-dodge on the next turn (no tutorial).
    async habit(dir, n = 3) {
      await fresh({ tutorial: false });
      for (let i = 0; i < n; i++) {
        turn(() => dir);
        finishTurn();
      }
      for (let i = 0; i < 120 && A.screen.debug().phase !== 'dodge'; i++) A.step(1 / 60);
      A.step(0.4);
      return A.screen.debug();
    },
    // From mid(): break the guess and stop right on the impact.
    betray(after = 0.14) {
      const t = A.screen.debug().turn;
      press(K[other(t.guess)]);
      A.step(after);
      return A.screen.debug();
    },
    async win() {
      await fresh({ tutorial: false });
      playOut(breaker);
      return A.screenName;
    },
    async loss() {
      await fresh({ tutorial: false });
      playOut(() => 'left');
      return A.screenName;
    },
    release() {
      A.hold = false;
    },
  };
}

// A wait that a hidden tab doesn't slow down. (Chrome runs setTimeout about once a minute in
// a tab that has been hidden a while; message events still run at once.)
export async function sleep(ms) {
  const end = performance.now() + ms;
  const tick = () => new Promise((r) => {
    const ch = new MessageChannel();
    ch.port1.onmessage = () => r();
    ch.port2.postMessage(0);
  });
  while (performance.now() < end) await tick();
}

// ---- helpers for shotFull() ----

// A copy of `el` where every element carries its computed style inline, and ::before/::after
// become real spans (an SVG image can't see the page's style sheets).
function styledCopy(el) {
  if (el.nodeType === Node.TEXT_NODE) return document.createTextNode(el.textContent);
  if (el.nodeType !== Node.ELEMENT_NODE) return document.createTextNode('');
  const copy = document.createElement(el.tagName.toLowerCase());
  // text that fits on one line in the page stays on one line in the copy (the image's text
  // can come out a hair wider and wrap a word that never wraps in the game)
  const oneLine = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim()) && textRows(el) === 1;
  copy.setAttribute('style', styleText(getComputedStyle(el)) + (oneLine ? 'white-space:nowrap;' : ''));
  if (el instanceof HTMLInputElement) copy.setAttribute('value', el.value);
  for (const a of ['type', 'min', 'max', 'step', 'aria-pressed']) if (el.hasAttribute(a)) copy.setAttribute(a, el.getAttribute(a));
  const before = pseudo(el, '::before');
  if (before) copy.appendChild(before);
  for (const child of el.childNodes) copy.appendChild(styledCopy(child));
  const after = pseudo(el, '::after');
  if (after) copy.appendChild(after);
  return copy;
}

function pseudo(el, which) {
  const cs = getComputedStyle(el, which);
  if (!cs.content || cs.content === 'none' || cs.content === 'normal') return null;
  const span = document.createElement('span');
  span.setAttribute('style', styleText(cs));
  span.textContent = cs.content.replace(/^["']|["']$/g, '');
  return span;
}

function styleText(cs) {
  let s = '';
  for (let i = 0; i < cs.length; i++) {
    const p = cs[i];
    if (p === 'content') continue;
    s += `${p}:${cs.getPropertyValue(p)};`;
  }
  return s;
}

let fontCss = null;
async function embeddedFonts() {
  if (fontCss) return fontCss;
  const rules = [];
  for (const sheet of document.styleSheets) {
    let list;
    try {
      list = sheet.cssRules;
    } catch {
      continue;
    }
    for (const r of list) if (r instanceof CSSFontFaceRule) rules.push(r);
  }
  const out = [];
  for (const r of rules) {
    const m = r.style.getPropertyValue('src').match(/url\(["']?([^"')]+)["']?\)/);
    if (!m) continue;
    const bytes = new Uint8Array(await (await fetch(new URL(m[1], r.parentStyleSheet?.href ?? location.href))).arrayBuffer());
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    const st = r.style;
    out.push(
      `@font-face{font-family:${st.getPropertyValue('font-family')};font-weight:${st.getPropertyValue('font-weight')};font-style:${st.getPropertyValue('font-style') || 'normal'};src:url(data:font/woff2;base64,${btoa(bin)}) format('woff2');}`,
    );
  }
  fontCss = out.join('\n');
  return fontCss;
}

// How many rows of text an element shows (boxes sharing most of their height are one row).
function textRows(el) {
  const range = document.createRange();
  range.selectNodeContents(el);
  const rows = [];
  for (const x of [...range.getClientRects()].filter((r) => r.width > 0).sort((a, b) => a.top - b.top)) {
    const row = rows.find((w) => Math.min(w.bottom, x.bottom) - Math.max(w.top, x.top) > Math.min(x.height, w.bottom - w.top) * 0.5);
    if (row) row.bottom = Math.max(row.bottom, x.bottom);
    else rows.push({ top: x.top, bottom: x.bottom });
  }
  return rows.length;
}
