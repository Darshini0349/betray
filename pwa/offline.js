// Build step: writes dist/sw.js, the offline helper, with a list of the game's files and a
// version made from what's in them. Any change to the game gives a new version.
// And dist/version.json: when this version was built. Open games ask for it (src/ui/update.js), so it
// must never be one of the kept files.

import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

// What the app keeps for offline play. Not the old .woff fonts (a browser that can run the
// helper uses the smaller .woff2 ones) and not the big icons and the link
// picture (the game itself never shows those), and not the owner's page (it needs internet anyway).
export function offlineFiles(names) {
  return names.filter((n) => n !== 'sw.js' && n !== 'version.json' && !/(\.(woff|txt|map)|-512\.png|share\.jpg)$|(^|\/)owner[-.]/.test(n)).map((n) => (n === 'index.html' ? './' : n));
}

export function fillTemplate(template, files, version) {
  return template.replace('__VERSION__', () => version).replace('__FILES__', () => JSON.stringify(files, null, 2));
}

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));

export function offline(built) {
  let root;
  let out;
  return {
    name: 'betray-offline',
    apply: 'build',
    configResolved(config) {
      root = config.root;
      out = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const names = walk(out).map((f) => relative(out, f).replaceAll('\\', '/')).filter((n) => n !== 'sw.js').sort();
      writeFileSync(join(out, 'version.json'), JSON.stringify({ built }));
      const template = readFileSync(join(root, 'pwa', 'sw.template.js'), 'utf8');
      const hash = createHash('sha256').update(template);
      for (const n of names) hash.update(n).update(readFileSync(join(out, n)));
      writeFileSync(join(out, 'sw.js'), fillTemplate(template, offlineFiles(names), hash.digest('hex').slice(0, 10)));
    },
  };
}
