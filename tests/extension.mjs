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
  removed,
  origin,
  plannerWindow,
  options = false,
  creates = 0;
const windows = new Map();
const chrome = {
  action: { onClicked: { addListener: (fn) => (action = fn) } },
  storage: {
    local: { get: async () => (origin ? { origin } : {}) },
    session: {
      get: async () => ({ plannerWindow }),
      set: async (value) => {
        plannerWindow = value.plannerWindow;
      },
      remove: async () => {
        plannerWindow = undefined;
      },
    },
  },
  windows: {
    getLastFocused: async () => ({ width: 1440, height: 900, left: 0, top: 0 }),
    create: async (config) => {
      creates++;
      windows.set(creates, config);
      return { id: creates };
    },
    update: async (id, config) => {
      if (!windows.has(id)) throw new Error('Window closed');
      Object.assign(windows.get(id), config);
    },
    onRemoved: { addListener: (fn) => (removed = fn) },
  },
  runtime: { openOptionsPage: async () => (options = true) },
};
vm.runInNewContext(await readFile('extension/background.js', 'utf8'), {
  chrome,
  URL,
});
await Promise.all([action(), action(), action()]);
assert.equal(creates, 1, 'Repeated clicks share one popup');
assert.equal(windows.get(1).url, 'https://arc.prajwalreddy-dev.workers.dev/');
assert.equal(windows.get(1).type, 'popup');
assert.equal(windows.get(1).width, 420);
assert.equal(windows.get(1).height, 680);
await action();
assert.equal(creates, 1, 'Existing window is focused');
windows.delete(1);
await action();
assert.equal(creates, 2, 'Closed window is replaced');
await removed(2);
assert.equal(plannerWindow, undefined);
origin = 'https://arc.example.com';
await action();
assert.equal(windows.get(3).url, 'https://arc.example.com/');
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
assert.equal(creates, 3);
for (const file of [
  'options.html',
  'options.js',
  'options.css',
  ...Object.values(manifest.icons),
])
  assert((await readFile('extension/' + file)).length > 0);
console.log(
  'PASS: minimal MV3 permissions, compact popup, repeated-click reuse, closed-window recovery, configured origin, invalid URL handling.',
);
