import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { zipSync } from 'fflate';
await mkdir('outputs', { recursive: true });
const files = {};
for (const name of await readdir('extension')) {
  if (!name.endsWith('.md'))
    files[name] = new Uint8Array(await readFile('extension/' + name));
}
const zip = zipSync(files, { level: 9 });
await writeFile('outputs/arc-extension.zip', zip);
console.log(`outputs/arc-extension.zip · ${(zip.length / 1024).toFixed(1)} KB`);
