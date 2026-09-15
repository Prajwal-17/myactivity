import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
const manifest = JSON.parse(await readFile('extension/manifest.json', 'utf8'));
assert.equal(manifest.manifest_version, 3);
assert.deepEqual(manifest.permissions, ['storage']);
assert(!manifest.chrome_url_overrides);
assert(!manifest.content_scripts);
assert(!manifest.host_permissions);
let action,
  origin,
  opened,
  options = false;
const chrome = {
  action: { onClicked: { addListener: (fn) => (action = fn) } },
  storage: { local: { get: async () => (origin ? { origin } : {}) } },
  tabs: { create: async ({ url }) => (opened = url) },
  runtime: { openOptionsPage: async () => (options = true) },
};
vm.runInNewContext(await readFile('extension/background.js', 'utf8'), {
  chrome,
  URL,
});
await action();
assert.equal(opened, 'https://arc.prajwalreddy-dev.workers.dev/');
origin = 'https://arc.example.com';
await action();
assert.equal(opened, 'https://arc.example.com/');
for (const bad of [
  'javascript:alert(1)',
  'http://insecure.example',
  'https://user:pass@arc.example.com',
]) {
  origin = bad;
  options = false;
  await action();
  assert(options);
}
for (const file of [
  'options.html',
  'options.js',
  'options.css',
  ...Object.values(manifest.icons),
])
  assert((await readFile('extension/' + file)).length > 0);
console.log(
  'PASS: minimal MV3 permissions, toolbar navigation, configured origin, invalid URL handling, packaged assets.',
);
