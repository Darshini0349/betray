import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { share, shareText } from '../src/ui/share.js';
import { offlineFiles } from '../pwa/offline.js';
import level1 from '../src/levels/level-01.js';
import level8 from '../src/levels/level-08.js';
import level10 from '../src/levels/level-10.js';

const win = { text: 'I betrayed THE COUNTER in 17 turns. Can you?', url: 'https://x.test/betray/' };
const oops = (name) => () => Promise.reject(Object.assign(new Error(name), { name }));

describe('the words you share', () => {
  it('say who you beat and how fast', () => {
    expect(shareText({ level: level1, turns: 17 })).toBe('I betrayed THE COUNTER in 17 turns. Can you?');
    expect(shareText({ level: level8, turns: 1 })).toBe('I betrayed THE TWINS in 1 turn. Can you?');
    expect(shareText({ level: level10, turns: 33 })).toBe('I betrayed MYSELF in 33 turns. Can you?');
  });

  it('are honest about a win against the weaker boss', () => {
    expect(shareText({ level: level1, turns: 17, helped: true })).toBe('I betrayed THE COUNTER in 17 turns, with help. Can you?');
    expect(shareText({ level: level1, helped: true })).toBe('I betrayed THE COUNTER with help. Can you?');
  });

  it('still make sense without a turn count', () => {
    expect(shareText({ level: level1 })).toBe('I betrayed THE COUNTER. Can you?');
  });
});

describe('sharing', () => {
  const clipboard = () => ({ writeText: vi.fn(() => Promise.resolve()) });

  it("opens the phone's share window with the words and the link", async () => {
    const nav = { share: vi.fn(() => Promise.resolve()), clipboard: clipboard() };
    expect(await share(win, { touch: true, nav })).toBe('shared');
    expect(nav.share).toHaveBeenCalledWith({ title: 'BETRAY', ...win });
    expect(nav.clipboard.writeText).not.toHaveBeenCalled();
  });

  it('does nothing more if the player closes that window', async () => {
    const nav = { share: oops('AbortError'), clipboard: clipboard() };
    expect(await share(win, { touch: true, nav })).toBe('closed');
    expect(nav.clipboard.writeText).not.toHaveBeenCalled();
  });

  it('copies on a computer, or if the share window breaks', async () => {
    const pc = { share: vi.fn(), clipboard: clipboard() };
    expect(await share(win, { touch: false, nav: pc })).toBe('copied');
    expect(pc.share).not.toHaveBeenCalled();
    expect(pc.clipboard.writeText).toHaveBeenCalledWith(`${win.text}\n${win.url}`);
    expect(await share(win, { touch: true, nav: { share: oops('NotAllowedError'), clipboard: clipboard() } })).toBe('copied');
  });

  it('says so when it can do neither', async () => {
    expect(await share(win, { touch: false, nav: {} })).toBe('failed');
    expect(await share(win, { touch: false, nav: { clipboard: { writeText: oops('NotAllowedError') } } })).toBe('failed');
  });
});

describe('the picture for the link', () => {
  const html = readFileSync('index.html', 'utf8');
  const tag = (name) => html.match(new RegExp(`(?:property|name)="${name}" content="([^"]+)"`))?.[1];
  const jpg = readFileSync('public/share.jpg');

  it('has a full address: chat apps ignore short ones', () => {
    const home = html.match(/rel="canonical" href="([^"]+)"/)[1];
    expect(home).toMatch(/^https:\/\/.+\/$/);
    expect(tag('og:url')).toBe(home);
    expect(tag('og:image')).toBe(`${home}share.jpg`);
    expect(tag('twitter:card')).toBe('summary_large_image');
  });

  it('is a JPEG of the promised size, and light enough for chat apps', () => {
    expect([...jpg.subarray(0, 2)]).toEqual([0xff, 0xd8]);
    let i = 2;
    while (![0xc0, 0xc2].includes(jpg[i + 1])) i += 2 + jpg.readUInt16BE(i + 2); // to the block with the size
    expect(`${jpg.readUInt16BE(i + 7)}x${jpg.readUInt16BE(i + 5)}`).toBe(`${tag('og:image:width')}x${tag('og:image:height')}`);
    expect(jpg.length).toBeLessThan(300_000);
  });

  it('is not kept for offline play: the game never shows it', () => {
    expect(offlineFiles(['share.jpg', 'assets/i.js'])).toEqual(['assets/i.js']);
  });
});
