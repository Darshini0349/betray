import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { INSTALL_STEPS, installWay } from '../src/ui/install.js';
import { fillTemplate, offlineFiles } from '../pwa/offline.js';
import { theme } from '../src/theme.js';

const UA = {
  chromePC: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
  chromeMac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
  safariMac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  firefoxPC: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0',
  firefoxAndroid: 'Mozilla/5.0 (Android 15; Mobile; rv:140.0) Gecko/140.0 Firefox/140.0',
};

describe('the install button', () => {
  it('hides inside the app, even if the browser still offers to install', () => {
    expect(installWay({ inApp: true, canAsk: true, ua: UA.chromePC })).toBe('none');
  });

  it("shows the browser's own window when there is one", () => {
    expect(installWay({ canAsk: true, ua: UA.chromePC })).toBe('ask');
    expect(installWay({ canAsk: true, ua: UA.firefoxAndroid })).toBe('ask');
  });

  it('shows the right steps everywhere else', () => {
    expect(installWay({ ua: UA.iphone, touchPoints: 5 })).toBe('iphone');
    expect(installWay({ ua: UA.safariMac, touchPoints: 5 })).toBe('iphone'); // an iPad says it's a Mac
    expect(installWay({ ua: UA.safariMac })).toBe('mac');
    expect(installWay({ ua: UA.chromeMac })).toBe('computer');
    expect(installWay({ ua: UA.firefoxAndroid, touchPoints: 5 })).toBe('android');
    expect(installWay({ ua: UA.firefoxPC })).toBe('computer');
    expect(installWay({ ua: UA.chromePC })).toBe('computer');
    expect(installWay()).toBe('computer');
  });

  it('every way of explaining it has short steps and one line of help', () => {
    for (const way of ['iphone', 'mac', 'android', 'computer']) {
      const { steps, help, own } = INSTALL_STEPS[way];
      expect(steps.length).toBeGreaterThan(1);
      for (const s of steps) expect(s.length).toBeLessThan(60);
      expect(Boolean(help) || own).toBe(true);
    }
  });
});

describe('the app description (manifest)', () => {
  const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'));

  it('works at any address: no link starts with a slash', () => {
    for (const link of [manifest.start_url, manifest.scope, ...manifest.icons.map((i) => i.src)]) expect(link).not.toMatch(/^\/|:/);
  });

  it("opens in its own window, in the game's colours", () => {
    expect(manifest.display).toBe('standalone');
    expect(manifest.background_color).toBe(theme.color.bgDeep);
    expect(manifest.theme_color).toBe(theme.color.bgDeep);
  });

  it('has real icons of the promised size, one for round Android icons', () => {
    for (const icon of manifest.icons) {
      const png = readFileSync(`public/${icon.src}`);
      expect(png.subarray(1, 4).toString()).toBe('PNG');
      expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`).toBe(icon.sizes);
    }
    expect(manifest.icons.map((i) => `${i.sizes} ${i.purpose}`)).toEqual(['192x192 any', '512x512 any', '512x512 maskable']);
  });
});

// Runs the real helper code against a pretend browser.
function helper({ online = true, status = 200, version = 'new' } = {}) {
  const template = readFileSync('pwa/sw.template.js', 'utf8');
  const on = {};
  const stores = new Map([['betray-old', new Map()], ['portfolio-1', new Map()]]);
  const base = 'https://x.test/betray/';
  const url = (r) => new URL(typeof r === 'string' ? r : r.url, base).href;
  const net = { online, status, asked: [] };
  const sandbox = {
    URL,
    Promise,
    setTimeout: (fn, ms, v) => (net.slow ? fn(v) : 0),
    Request: class {
      constructor(u, o) {
        this.url = new URL(u, base).href;
        this.cache = o?.cache;
      }
    },
    self: { registration: { scope: base }, addEventListener: (name, fn) => (on[name] = fn) },
    caches: {
      open: async (n) => {
        if (!stores.has(n)) stores.set(n, new Map());
        return { addAll: async (rs) => rs.forEach((r) => stores.get(n).set(url(r), `copy of ${url(r)}`)) };
      },
      keys: async () => [...stores.keys()],
      delete: async (n) => stores.delete(n),
      match: async (r) => [...stores.values()].map((s) => s.get(url(r))).find(Boolean),
    },
    fetch: (r, o) => {
      net.asked.push(url(r));
      net.how = o?.cache;
      if (net.slow) return new Promise(() => {});
      return net.online ? Promise.resolve({ ok: net.status < 400, from: 'internet' }) : Promise.reject(new Error('offline'));
    },
  };
  vm.runInNewContext(fillTemplate(template, ['./', 'assets/index-1.js'], version), sandbox);
  const wait = async (name) => {
    let p;
    on[name]({ waitUntil: (x) => (p = x) });
    await p;
  };
  const get = async (path, mode = 'no-cors', method = 'GET') => {
    let p = 'left alone';
    on.fetch({ request: { url: new URL(path, base).href, mode, method }, respondWith: (x) => (p = x) });
    return p;
  };
  return { stores, net, wait, get };
}

describe('playing without internet', () => {
  it('keeps the page, code, styles and fonts, but not the spare files', () => {
    expect(offlineFiles(['assets/a.woff', 'assets/a.woff2', 'assets/i.js', 'assets/i.css', 'font-licenses.txt', 'icons/icon-192.png', 'icons/icon-512.png', 'index.html', 'sw.js', 'version.json'])).toEqual([
      'assets/a.woff2',
      'assets/i.js',
      'assets/i.css',
      'icons/icon-192.png',
      './',
    ]);
  });

  it('opens from the copy when offline, when the site is broken, or when it hangs', async () => {
    const h = helper();
    await h.wait('install');
    const copy = 'copy of https://x.test/betray/';
    h.net.online = false;
    expect(await h.get('./?v=2', 'navigate')).toBe(copy);
    expect(await h.get('assets/index-1.js')).toBe('copy of https://x.test/betray/assets/index-1.js');
    h.net.online = true;
    h.net.status = 503;
    expect(await h.get('./', 'navigate')).toBe(copy);
    h.net.slow = true;
    expect(await h.get('./', 'navigate')).toBe(copy);
  });

  it('with internet, the page comes fresh, so a new version always arrives', async () => {
    const h = helper();
    await h.wait('install');
    expect((await h.get('./', 'navigate')).from).toBe('internet');
    expect(h.net.how).toBe('no-cache'); // never the page the browser kept from ten minutes ago
    expect((await h.get('assets/index-2.js')).from).toBe('internet'); // a file only the new version has
  });

  it('throws away its own old copies only, never another site’s on the same address', async () => {
    const h = helper();
    await h.wait('install');
    await h.wait('activate');
    expect([...h.stores.keys()].sort()).toEqual(['betray-new', 'portfolio-1']);
  });

  it('leaves everything outside the game alone', async () => {
    const h = helper();
    expect(await h.get('https://x.test/other/')).toBe('left alone');
    expect(await h.get('./', 'navigate', 'POST')).toBe('left alone');
  });
});
