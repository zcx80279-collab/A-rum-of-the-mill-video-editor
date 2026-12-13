// Prepares the files the desktop app ships: the built web UI and a single-file server.
// server.ts is bundled as is; only the two desktop-specific changes below are applied to the output.
import { build } from 'esbuild';
import { cp, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');

const desktopServer = {
  name: 'desktop-server',
  setup(b) {
    // The Vite dev server is never used in the packaged app.
    b.onResolve({ filter: /^vite$/ }, () => ({ path: 'vite', namespace: 'stub' }));
    b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export const createServer = undefined;' }));
    // Listen on this computer only, so other devices on the network cannot reach the app.
    b.onLoad({ filter: /[\\/]server\.ts$/ }, async ({ path: file }) => {
      const source = await readFile(file, 'utf8');
      if (!source.includes("'0.0.0.0'")) throw new Error('server.ts: listen address not found');
      return { contents: source.replace("'0.0.0.0'", "'127.0.0.1'"), loader: 'ts' };
    });
  },
};

await build({
  entryPoints: [path.join(root, 'server.ts')],
  outfile: path.join(here, 'server.mjs'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  nodePaths: [path.join(root, 'node_modules')],
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
  plugins: [desktopServer],
});

await rm(path.join(here, 'dist'), { recursive: true, force: true });
await cp(path.join(root, 'dist'), path.join(here, 'dist'), { recursive: true });
