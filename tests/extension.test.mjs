import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { build } from 'esbuild';

const manifest = JSON.parse(await readFile('extension/manifest.json', 'utf8'));

test('manifest is a minimal MV3 toolbar extension', () => {
  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual(manifest.permissions, ['storage']);
  assert.equal(manifest.action.default_popup, 'popup.html');
  assert.ok(manifest.key);
  assert.equal(manifest.options_ui.open_in_tab, true);
  assert.deepEqual(manifest.host_permissions, [
    'https://todo.prajwal.sh/*',
    'https://todo.prajwalreddy-dev.workers.dev/*',
    'http://localhost:3000/*',
    'http://127.0.0.1:3000/*',
  ]);
  assert.match(
    manifest.content_security_policy.extension_pages,
    /script-src 'self'/,
  );
});

test('the API CSRF guard trusts only the pinned extension origin', async () => {
  const result = await build({
    entryPoints: [resolve('src/app/api/_lib/http.ts')],
    bundle: true,
    platform: 'node',
    target: 'node24',
    format: 'esm',
    write: false,
  });
  const source = Buffer.from(result.outputFiles[0].text).toString('base64');
  const http = await import(`data:text/javascript;base64,${source}`);
  const extensionHeaders = {
    origin: 'chrome-extension://hhnnnlneephnomgdpchdpfafcciigcom',
  };
  const webHeaders = {
    origin: 'chrome-extension://another-extension',
  };
  assert.doesNotThrow(() =>
    http.verifyRequest(
      new Request('https://todo.prajwal.sh/api/tasks', {
        method: 'POST',
        headers: extensionHeaders,
      }),
    ),
  );
  assert.throws(
    () =>
      http.verifyRequest(
        new Request('https://todo.prajwal.sh/api/tasks', {
          method: 'POST',
          headers: webHeaders,
        }),
      ),
    (error) => error?.status === 403,
  );
});

test('origin validation only accepts the configured app origins', async () => {
  const source = await readFile('extension/origin.js', 'utf8');
  const transformed = source
    .replace(/export const /g, 'const ')
    .replace(/export function /g, 'function ')
    .replace(/export async function /g, 'async function ')
    .replace(/export \{[^}]+\};?/g, '');
  const context = {
    URL,
    chrome: { storage: { local: { get: async () => ({}) } } },
  };
  vm.runInNewContext(
    `${transformed}\nthis.result = { appOrigin, defaultOrigin, allowedOrigins };`,
    context,
  );
  assert.equal(context.result.appOrigin(), 'https://todo.prajwal.sh');
  assert.equal(
    context.result.appOrigin('http://localhost:3000/'),
    'http://localhost:3000',
  );
  for (const value of [
    'https://todo.prajwal.sh/tasks',
    'https://user:pass@todo.prajwal.sh',
    'https://example.com',
    'javascript:alert(1)',
  ])
    assert.throws(() => context.result.appOrigin(value));
});

test('extension pages and icon asset are packaged', async () => {
  for (const file of [
    'popup.html',
    'popup.js',
    'popup.css',
    'options.html',
    'options.js',
    'options.css',
    'api.js',
    'date.js',
    'origin.js',
    'icon-192.png',
  ]) {
    const contents = await readFile('extension/' + file);
    assert.ok(contents.length > 0, `${file} should not be empty`);
  }
});
