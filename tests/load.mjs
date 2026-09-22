import { build } from 'esbuild';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
export async function load(entry) {
  const dir = await mkdtemp(join(tmpdir(), 'todo-v2-test-'));
  const file = join(dir, 'module.mjs');
  await build({
    entryPoints: [resolve(entry)],
    outfile: file,
    bundle: true,
    platform: 'node',
    format: 'esm',
    external: ['cloudflare:workers'],
  });
  return import(file);
}
