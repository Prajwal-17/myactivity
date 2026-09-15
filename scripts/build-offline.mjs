import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { build } from 'esbuild';
const files = await readdir('dist/client', { recursive: true });
const assets = files
  .filter(
    (file) =>
      /\.(?:js|css|woff2?|png|svg|webmanifest)$/.test(file) && file !== 'sw.js',
  )
  .map((file) => '/' + file.replaceAll('\\', '/'));
const hash = createHash('sha256');
for (const asset of assets.sort())
  hash.update(await readFile('dist/client' + asset));
await build({
  entryPoints: ['scripts/service-worker.ts'],
  outfile: 'dist/client/sw.js',
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2022',
  define: {
    __ASSETS__: JSON.stringify(assets),
    __BUILD__: JSON.stringify(hash.digest('hex').slice(0, 12)),
  },
});
await writeFile(
  'dist/client/_headers',
  '/sw.js\n  Cache-Control: no-cache\n/manifest.webmanifest\n  Content-Type: application/manifest+json\n',
);
console.log(`Offline shell: ${assets.length} assets precached.`);
