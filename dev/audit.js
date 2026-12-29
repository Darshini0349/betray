// Dev-only layout audit for the page layer (poster, menus, buttons).
//   const { audit } = await import('/dev/audit.js'); await audit(window.__betray);
// Visits each screen and reports text that is off-screen, spills out of its box,
// overlaps other text, or leaves one word alone on its last line.

import { createDriver } from './drive.js';
import { theme } from '../src/theme.js';

export async function audit(A) {
  const D = createDriver(A);
  const issues = [];
  const vw = innerWidth;
  const vh = innerHeight;

  function check(where) {
    if (innerWidth !== vw || innerHeight !== vh) {
      issues.push(`${where}: the window changed size during the audit (${innerWidth}x${innerHeight}): run it again`);
      return;
    }
    // with dialogs open, only the top one is visible; with none, the whole page layer
    const dialogs = document.querySelectorAll('#ui .modal-backdrop');
    const root = dialogs.length ? dialogs[dialogs.length - 1] : document.getElementById('ui');
    const texts = [...root.querySelectorAll('*')].filter(
      (el) => el.childNodes.length && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && el.getClientRects().length && !el.closest('.sr-only'),
    );
    const boxes = [];
    for (const el of texts) {
      const name = `${where}: "${el.textContent.trim().slice(0, 30)}"`;
      const r = el.getBoundingClientRect();
      if (r.left < -0.5 || r.top < -0.5 || r.right > vw + 0.5 || r.bottom > vh + 0.5) issues.push(`${name} is off-screen`);
      if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== 'visible') issues.push(`${name} is cut off`);
      const box = el.closest('.poster, .sheet');
      if (box) {
        const b = box.getBoundingClientRect();
        if (r.left < b.left - 0.5 || r.right > b.right + 0.5) issues.push(`${name} spills out of its card`);
      }
      // one word alone on the last line
      const range = document.createRange();
      range.selectNodeContents(el);
      // group the text's boxes into rows: boxes that share most of their height are one row
      // (a small key badge like "Enter" sits a bit higher than the word next to it)
      const rows = [];
      for (const x of [...range.getClientRects()].filter((x) => x.width > 0).sort((a, b) => a.top - b.top)) {
        const row = rows.find((w) => Math.min(w.bottom, x.bottom) - Math.max(w.top, x.top) > Math.min(x.height, w.bottom - w.top) * 0.5);
        if (row) {
          row.width += x.width;
          row.top = Math.min(row.top, x.top);
          row.bottom = Math.max(row.bottom, x.bottom);
        } else rows.push({ top: x.top, bottom: x.bottom, width: x.width });
      }
      if (rows.length > 1) {
        const last = rows[rows.length - 1].width;
        const words = el.textContent.trim().split(/\s+/);
        const lastWord = words[words.length - 1];
        const font = getComputedStyle(el);
        const ctx = document.createElement('canvas').getContext('2d');
        ctx.font = `${font.fontWeight} ${font.fontSize} ${font.fontFamily}`;
        if (last <= ctx.measureText(lastWord).width * 1.25 + 4) issues.push(`${name} leaves "${lastWord}" alone on its last line`);
      }
      boxes.push({ name, r, el });
    }
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i];
        const b = boxes[j];
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
        const h = a.el.closest('h1, h2');
        if (h && h === b.el.closest('h1, h2')) continue; // a stacked headline sits tight on purpose
        const ox = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
        const oy = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
        if (ox > 2 && oy > 2) issues.push(`${a.name} overlaps ${b.name}`);
      }
    // the poster stays below the top drape, and below the button in the corner
    const poster = document.querySelector('.poster');
    const drape = Math.max(44, vh * theme.stage.valance);
    if (poster && poster.getBoundingClientRect().top < drape - 0.5) issues.push(`${where}: the poster covers the top curtain`);
    const corner = document.querySelector('.share-btn')?.getBoundingClientRect();
    if (poster && corner) {
      // (the button is 44 px high for thumbs, its word only 13: a few px of overlap can't be seen)
      const b = poster.getBoundingClientRect();
      if (b.top < corner.bottom - 6 && b.bottom > corner.top + 6 && b.right > corner.left && b.left < corner.right) issues.push(`${where}: the poster covers the SHARE button`);
    }
    // nothing scrolls
    if (document.scrollingElement.scrollHeight > vh + 1 || document.scrollingElement.scrollWidth > vw + 1) issues.push(`${where}: the page scrolls`);
    for (const s of document.querySelectorAll('.sheet')) if (s.scrollHeight > s.clientHeight + 1) issues.push(`${where}: the dialog needs scrolling`);
  }

  const seen = [];
  // A hidden tab delivers its resize event late: make the canvas match the window first.
  window.dispatchEvent(new Event('resize'));
  A.step(0.05);
  A.go('title', {}, { instant: true });
  A.step(0.5);
  check('title');
  seen.push('title');
  // The install steps for each kind of browser
  const { openInstallHelp, INSTALL_STEPS } = await import('/src/ui/install.js');
  for (const way of Object.keys(INSTALL_STEPS)) {
    const dlg = openInstallHelp(A, way);
    check(`install steps (${way})`);
    seen.push(`install steps (${way})`);
    dlg.close();
  }
  A.go('map', {}, { instant: true });
  A.step(0.5);
  check('map');
  seen.push('map');
  // The note before every act: it fits between the act's name and "press any key".
  const { getLevel: noteLevel } = await import('/src/levels/index.js');
  const { fightLayout, introLayout } = await import('/src/render/layout.js');
  for (let id = 1; id <= 10; id++) {
    const level = noteLevel(id);
    A.go('fight', { level }, { instant: true });
    A.step(0.1);
    check(`Act ${id} note`);
    seen.push(`Act ${id} note`);
    const n = document.querySelector('.act-note').getBoundingClientRect();
    const I = introLayout(fightLayout(vw, vh, { twins: level.twins, wings: Boolean(level.masks) }));
    if (n.top < I.top - 1 || n.bottom > I.bottom + 1) issues.push(`Act ${id} note is ${Math.round(n.height)} px high, but there is room for ${Math.round(I.bottom - I.top)}`);
  }
  await D.win();
  A.step(1);
  document.getAnimations().forEach((a) => a.finish());
  check('win poster');
  seen.push('win poster');
  // The card for browsers that can neither share nor copy
  const { openCopyCard, shareText, gameLink } = await import('/src/ui/share.js');
  const words = openCopyCard(A, `${shareText({ level: noteLevel(6), turns: 48, helped: true })}\n${gameLink()}`);
  check('share card');
  const box = document.querySelector('.share-words');
  if (box.scrollHeight > box.clientHeight + 1) issues.push('share card: the words need scrolling');
  seen.push('share card');
  words.close();
  await D.loss();
  A.step(1);
  document.getAnimations().forEach((a) => a.finish());
  check('loss poster');
  seen.push('loss poster');
  await D.habit('left', 2);
  A.screen.pause();
  check('pause');
  seen.push('pause');
  document.querySelector('.sheet.pause [data-go="settings"]').click();
  check('settings');
  seen.push('settings');
  document.querySelector('.sheet-done').click();
  document.querySelector('.pause-resume').click();

  // Act II's words are longer (its tip, its name): its posters and pause menu too.
  const L2 = (await import('/src/levels/index.js')).getLevel(2);
  if (L2) {
    const record = { wins: 3, plays: 12 };
    // a long fight (40 turns, every kind of mark) and the longest tip
    const kinds = ['read', 'read', 'unfooled', 'betrayal', 'timeout'];
    const history = Array.from({ length: 40 }, (_, i) => ({
      turn: i + 1,
      outcome: kinds[i % 5],
      confidence: 0.6 + (i % 4) * 0.08,
      guess: 'up',
      move: kinds[i % 5] === 'read' ? 'up' : 'left',
      doubting: i % 5 === 0,
    }));
    const stats = { lies: 16, believed: 8, reads: 16, timeouts: 2, bluffs: 0, bestLie: { confidence: 0.84, guess: 'up', move: 'left', turn: 4 } };
    A.go('result', { level: L2, won: false, stats, record, history }, { instant: true });
    A.step(1);
    document.getAnimations().forEach((a) => a.finish());
    check('Act II loss poster (tip)');
    seen.push('Act II loss poster');
    const bestLie = { confidence: 0.75, guess: 'up', move: 'left', turn: 9 };
    A.go('result', { level: L2, won: true, stats: { lies: 6, believed: 5, bestLie }, record }, { instant: true });
    A.step(1);
    document.getAnimations().forEach((a) => a.finish());
    check('Act II win poster');
    seen.push('Act II win poster');
    A.go('fight', { level: L2, retry: true }, { instant: true });
    A.step(0.6);
    A.screen.pause();
    check('Act II pause');
    seen.push('Act II pause');
    document.querySelector('.pause-resume').click();
  }

  // Act III's poster has the most words: a third line about caught fakes, and a sixth mark.
  const L3 = (await import('/src/levels/index.js')).getLevel(3);
  if (L3) {
    const record = { wins: 3, plays: 12 };
    const kinds = ['read', 'unfooled', 'betrayal', 'tricked', 'timeout', 'read'];
    const history = Array.from({ length: 40 }, (_, i) => ({
      turn: i + 1,
      outcome: kinds[i % 6],
      confidence: 0.6 + (i % 4) * 0.08,
      guess: 'up',
      move: kinds[i % 6] === 'read' ? 'up' : 'left',
      fake: kinds[i % 6] === 'tricked',
    }));
    const stats = { lies: 16, believed: 8, reads: 16, timeouts: 2, tricked: 7, caught: 3, bestLie: { confidence: 0.84, guess: 'up', move: 'left', turn: 4 } };
    for (const won of [false, true]) {
      A.go('result', { level: L3, won, stats, record, history }, { instant: true });
      A.step(1);
      document.getAnimations().forEach((a) => a.finish());
      check(`Act III ${won ? 'win' : 'loss'} poster`);
      seen.push(`Act III ${won ? 'win' : 'loss'} poster`);
    }
  }

  // Act IV's own mark, "seen" ("seen before" was too long for a phone held sideways).
  const L4 = (await import('/src/levels/index.js')).getLevel(4);
  if (L4) {
    const record = { wins: 3, plays: 12 };
    const kinds = ['read', 'unfooled', 'betrayal', 'seen', 'timeout', 'read'];
    const history = Array.from({ length: 40 }, (_, i) => ({
      turn: i + 1,
      outcome: kinds[i % 6],
      confidence: 0.6 + (i % 4) * 0.08,
      guess: 'up',
      move: kinds[i % 6] === 'read' ? 'up' : 'left',
    }));
    const stats = { lies: 16, believed: 8, reads: 16, timeouts: 2, seen: 7, bestLie: { confidence: 0.84, guess: 'up', move: 'left', turn: 4 } };
    for (const won of [false, true]) {
      A.go('result', { level: L4, won, stats, record, history }, { instant: true });
      A.step(1);
      document.getAnimations().forEach((a) => a.finish());
      check(`Act IV ${won ? 'win' : 'loss'} poster`);
      seen.push(`Act IV ${won ? 'win' : 'loss'} poster`);
    }
  }
  // Act V can have every mark at once, and the third line about caught fakes.
  const L5 = (await import('/src/levels/index.js')).getLevel(5);
  if (L5) {
    const record = { wins: 3, plays: 12 };
    const kinds = ['read', 'unfooled', 'betrayal', 'seen', 'timeout', 'tricked'];
    const history = Array.from({ length: 30 }, (_, i) => ({
      turn: i + 1,
      outcome: kinds[i % 6],
      confidence: 0.6 + (i % 4) * 0.08,
      guess: 'up',
      move: kinds[i % 6] === 'read' ? 'up' : 'left',
      fake: kinds[i % 6] === 'tricked',
      watch: true,
    }));
    const bestLie = { confidence: 0.84, guess: 'up', move: 'left', turn: 4 };
    const cards = [
      ['loss poster', false, { tricked: 7 }],
      ['loss poster (red nails)', false, { tricked: 1 }],
      ['win poster', true, { tricked: 7 }],
    ];
    for (const [name, won, over] of cards) {
      const stats = { lies: 16, believed: 8, reads: 16, timeouts: 2, seen: 7, caught: 3, bestLie, ...over };
      A.go('result', { level: L5, won, stats, record, history }, { instant: true });
      A.step(1);
      document.getAnimations().forEach((a) => a.finish());
      check(`Act V ${name}`);
      seen.push(`Act V ${name}`);
    }
  }
  // Act VI: its longest tips, and its two-sentence hints are on the canvas (checked by eye).
  const L6 = (await import('/src/levels/index.js')).getLevel(6);
  if (L6) {
    const record = { wins: 3, plays: 12 };
    const entry = (outcome, confidence, i) => ({ turn: i + 1, outcome, confidence, guess: 'up', move: outcome === 'read' ? 'up' : 'left' });
    const sure = Array.from({ length: 30 }, (_, i) => entry(['read', 'read', 'betrayal', 'unfooled', 'timeout'][i % 5], 0.64, i));
    const stray = Array.from({ length: 30 }, (_, i) => entry(['betrayal', 'read', 'unfooled'][i % 3], i % 3 ? 0.33 : 0.64, i));
    const stats = { lies: 16, believed: 8, reads: 16, timeouts: 2, bestLie: { confidence: 0.64, guess: 'up', move: 'left', turn: 8 } };
    for (const [name, won, history] of [['loss poster', false, sure], ['loss poster (strayed)', false, stray], ['win poster', true, sure]]) {
      A.go('result', { level: L6, won, stats, record, history }, { instant: true });
      A.step(1);
      document.getAnimations().forEach((a) => a.finish());
      check(`Act VI ${name}`);
      seen.push(`Act VI ${name}`);
    }
  }
  // Act VII: the best lie names a time too, so its line is longer.
  const L7 = (await import('/src/levels/index.js')).getLevel(7);
  if (L7) {
    const record = { wins: 3, plays: 12 };
    const history = Array.from({ length: 30 }, (_, i) => {
      const outcome = ['read', 'read', 'betrayal', 'unfooled', 'timeout'][i % 5];
      return { turn: i + 1, outcome, confidence: 0.58, guess: 'right', move: outcome === 'read' ? 'right' : 'down', when: 'early', at: outcome === 'read' ? 'early' : 'late' };
    });
    const bestLie = { confidence: 0.69, guess: 'right', move: 'right', turn: 8, when: 'early', at: 'late' };
    for (const [name, won, over] of [['loss poster', false, {}], ['win poster', true, {}], ['win poster (both)', true, { move: 'down' }]]) {
      const stats = { lies: 16, believed: 8, reads: 16, timeouts: 2, bestLie: { ...bestLie, ...over } };
      A.go('result', { level: L7, won, stats, record, history }, { instant: true });
      A.step(1);
      document.getAnimations().forEach((a) => a.finish());
      check(`Act VII ${name}`);
      seen.push(`Act VII ${name}`);
    }
  }
  // Act VIII: THEY instead of IT, two splits-and-crashes sentences, both Twins' guesses, longer tips.
  const L8 = (await import('/src/levels/index.js')).getLevel(8);
  if (L8) {
    const record = { wins: 3, plays: 12 };
    const second = { guess: 'right', confidence: 0.6 };
    const make = (kinds, over = {}) => Array.from({ length: 32 }, (_, i) => ({ turn: i + 1, outcome: kinds[i % kinds.length], confidence: 0.64, guess: 'left', move: 'down', second, by: 'both', ...over }));
    const all = ['read', 'split', 'betrayal', 'unfooled', 'timeout'];
    const cards = [
      ['loss poster', false, make(all)],
      ['loss poster (no crash)', false, make(['read', 'split', 'read'])],
      ['loss poster (Comedy)', false, make(['read', 'split', 'betrayal'], { by: 'second' })],
      ['loss poster (went back)', false, make(['read', 'split', 'betrayal'], { by: 'first' })],
      ['loss poster (never split)', false, make(['read'])],
      ['win poster', true, make(all)],
      ['win poster (Comedy)', true, make(all, { by: 'second' })],
    ];
    for (const [name, won, history] of cards) {
      const count = (o) => history.filter((h) => h.outcome === o).length;
      const stats = { lies: 12, believed: count('betrayal'), splits: count('split'), reads: count('read'), timeouts: 2, bestLie: { confidence: 0.76, guess: 'left', move: 'down', turn: 8, second } };
      A.go('result', { level: L8, won, stats, record, history }, { instant: true });
      A.step(1);
      document.getAnimations().forEach((a) => a.finish());
      check(`Act VIII ${name}`);
      seen.push(`Act VIII ${name}`);
    }
  }
  // Act IX: falling masks are counted, and each mask has its own tip.
  const L9 = (await import('/src/levels/index.js')).getLevel(9);
  if (L9) {
    const record = { wins: 3, plays: 12 };
    const make = (part, outcome, over = {}) =>
      Array.from({ length: 30 }, (_, i) => {
        const o = ['read', 'betrayal', outcome, 'unfooled', 'timeout'][i % 5];
        return { turn: i + 1, outcome: o, confidence: 0.72, guess: 'right', move: o === 'read' ? 'right' : 'down', part: i % 5 === 1 ? 'counter' : part, ...over };
      });
    const cards = [
      ['loss poster (Critic)', false, make('critic', 'seen')],
      ['loss poster (Actor)', false, make('actor', 'tricked')],
      ['loss poster (Doubter)', false, make('doubter', 'read', { doubting: true })],
      ['loss poster (Conductor)', false, make('conductor', 'read')],
      ['loss poster (Prompter)', false, make('prompter', 'read', { when: 'early', at: 'early' })],
      ['loss poster (plan)', false, make('counter', 'read').slice(0, 9)],
      ['win poster', true, make('prompter', 'betrayal', { when: 'early', at: 'late' })],
      ['win poster (Critic)', true, make('critic', 'seen')],
    ];
    for (const [name, won, history] of cards) {
      const count = (o) => history.filter((h) => h.outcome === o).length;
      const bestLie = { confidence: 0.81, guess: 'right', move: 'down', turn: 8, when: history[0].when ?? null, at: history[0].at ?? null };
      const stats = { lies: 14, believed: count('betrayal'), caught: 3, tricked: count('tricked'), seen: count('seen'), reads: count('read'), timeouts: 2, bestLie };
      A.go('result', { level: L9, won, stats, record, history }, { instant: true });
      A.step(1);
      document.getAnimations().forEach((a) => a.finish());
      check(`Act IX ${name}`);
      seen.push(`Act IX ${name}`);
    }
  }
  // Act X: whole fights by the bots (every kind of mark, up to 50 turns), and one poster per tip.
  const L10 = (await import('/src/levels/index.js')).getLevel(10);
  if (L10) {
    const { bots, playFight } = await import('/tests/bots.js');
    const record = { wins: 3, plays: 12 };
    const show = (name, won, stats, history) => {
      A.go('result', { level: L10, won, stats, record, history }, { instant: true });
      A.step(1);
      document.getAnimations().forEach((a) => a.finish());
      check(`Act X ${name}`);
      seen.push(`Act X ${name}`);
    };
    for (const [bot, seed] of [['knowsItself', 1], ['knowsCarefully', 3], ['knowsBadly', 5], ['metersOnly', 7]]) {
      const f = playFight(L10, bots[bot], seed);
      show(`${f.winner === 'player' ? 'win' : 'loss'} poster (${bot})`, f.winner === 'player', f.stats, f.history);
    }
    const kinds = ['read', 'betrayal', 'strike', 'caught', 'unfooled', 'timeout', 'seen', 'early', 'fooled'];
    const make = (over) =>
      Array.from({ length: 48 }, (_, i) => {
        const outcome = kinds[i % 9];
        return { turn: i + 1, outcome, confidence: 0.72, guess: 'right', move: 'down', goes: 'up', mirrored: false, playerDamage: 0, bossDamage: 0, ...over(outcome) };
      });
    const cost = (o, extra) => make((k) => (k === o ? { playerDamage: 25, ...extra } : {}));
    const cards = { smile: cost('fooled', { move: 'right' }), order: cost('fooled', {}), mirror: cost('early', { mirrored: true, goes: 'right', move: 'left' }), soon: cost('early', {}), old: cost('seen', {}) };
    const stats = { lies: 14, believed: 11, catches: 5, fooled: 6, seen: 5, reads: 12, timeouts: 2, bestLie: { confidence: 0.81, guess: 'right', move: 'down', turn: 8 } };
    for (const [name, history] of Object.entries(cards)) for (const won of [false, true]) show(`${won ? 'win' : 'loss'} poster (${name})`, won, stats, history);
  }
  // The offer after three losses, on a long fight's poster in every act, and a win with help.
  const { offerPoster, LOSERS, KINDS } = await import('./offers.js');
  for (const id of Object.keys(LOSERS))
    for (const kind of Object.keys(KINDS)) {
      offerPoster(A, Number(id), kind);
      check(`Act ${id} poster (${kind})`);
      seen.push(`Act ${id} poster (${kind})`);
    }
  return { size: `${vw}x${vh}`, seen, issues: [...new Set(issues)] };
}
