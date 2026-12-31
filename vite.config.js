import { defineConfig } from 'vitest/config';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { offline } from './pwa/offline.js';

// Dev-only: POST a PNG (or JPEG) to /__shot?name=after/1440-mid to save it under docs/screens/.
// Used by dev/drive.js to take full-size screenshots of the canvas.
function screenshotSaver() {
  return {
    name: 'betray-screenshot-saver',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__shot', (req, res) => {
        const name = new URL(req.url, 'http://x').searchParams.get('name') ?? 'shot';
        const safe = normalize(name).replace(/^(\.\.[/\\])+/, '').replace(/[^\w/\\-]/g, '_');
        const type = req.headers['content-type'] === 'image/jpeg' ? 'jpg' : 'png';
        const file = join(process.cwd(), 'docs', 'screens', `${safe}.${type}`);
        const chunks = [];
        req.on('data', (c) => chunks.push(c));
        req.on('end', () => {
          mkdirSync(dirname(file), { recursive: true });
          writeFileSync(file, Buffer.concat(chunks));
          res.end(file);
        });
      });
    },
  };
}

const built = new Date().toISOString();

export default defineConfig({
  base: './', // relative links, so the build works at any address (GitHub Pages serves it under /betray/)
  plugins: [screenshotSaver(), offline(built)],
  define: { __BUILT__: JSON.stringify(built) }, // Settings shows it (src/ui/version.js)
  build: { rolldownOptions: { input: { index: 'index.html', owner: 'owner.html' } } }, // the game, and the owner's private page
  server: { port: 5530, strictPort: true, host: true },
  preview: { port: 5531, strictPort: true, host: true },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
  },
});
