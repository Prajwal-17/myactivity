import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { appOrigin, allowedOrigins } from '../extension/origin.js';
const manifest = JSON.parse(await readFile('extension/manifest.json', 'utf8'));
assert.equal(manifest.manifest_version, 3);
assert.deepEqual(manifest.permissions, ['storage']);
assert.equal(manifest.action.default_popup, 'popup.html');
assert(!manifest.background);
assert(!manifest.chrome_url_overrides);
assert(!manifest.content_scripts);
assert(!manifest.optional_host_permissions);
assert.deepEqual(
  manifest.host_permissions,
  allowedOrigins.map((origin) => origin + '/*'),
);
assert.equal(appOrigin(), 'https://todo.prajwal.sh');
assert.equal(appOrigin('https://arc.prajwal.sh'), 'https://todo.prajwal.sh');
assert.equal(
  appOrigin('https://arc.prajwalreddy-dev.workers.dev'),
  'https://todo.prajwalreddy-dev.workers.dev',
);
for (const origin of allowedOrigins)
  assert.equal(appOrigin(origin + '/'), origin);
for (const bad of [
  'javascript:alert(1)',
  'https://unrelated.example',
  'http://todo.prajwal.sh',
  'https://user:pass@todo.prajwal.sh',
  'https://todo.prajwal.sh/?x=1',
])
  assert.throws(() => appOrigin(bad));
for (const file of [
  'popup.html',
  'popup.js',
  'popup.css',
  'origin.js',
  'options.html',
  'options.js',
  'options.css',
  ...Object.values(manifest.icons),
])
  assert((await readFile('extension/' + file)).length > 0);
const popup = await readFile('extension/popup.js', 'utf8');
assert(!popup.includes('windows.create'));
assert(!popup.includes('tabs.create'));
console.log(
  'PASS: native toolbar panel, no window/tab launcher, exact ToDo host permissions, origin validation, and extension assets.',
);
