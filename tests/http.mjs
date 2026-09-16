import assert from 'node:assert/strict';
import { build } from 'esbuild';
await build({
  entryPoints: ['app/api/_lib/http.ts'],
  outfile: '.wrangler/tests/http.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  logLevel: 'silent',
});
const { verifyRequest, readBytes, readJson } =
  await import('../.wrangler/tests/http.mjs');
const request = (body, headers = {}) =>
  new Request('https://todo.test/api/tasks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body,
    duplex: 'half',
  });
assert.throws(
  () => verifyRequest(request('{}', { Origin: 'https://other.test' })),
  (e) => e.status === 403,
);
assert.throws(
  () => verifyRequest(request('{}', { 'Content-Type': 'text/plain' })),
  (e) => e.status === 415,
);
assert.throws(
  () => verifyRequest(request('{}', { 'Content-Length': '65537' })),
  (e) => e.status === 413,
);
assert.deepEqual(await readJson(request('{"title":"Keep this"}')), {
  title: 'Keep this',
});
for (const body of ['[1]', 'null', 'oops'])
  await assert.rejects(readJson(request(body)), (e) => e.status === 400);
let cancelled = false;
const stream = new ReadableStream({
  pull(controller) {
    controller.enqueue(new Uint8Array(32769));
  },
  cancel() {
    cancelled = true;
  },
});
await assert.rejects(readBytes(request(stream)), (e) => e.status === 413);
assert(cancelled, 'chunked requests exceeding the limit are cancelled');
assert.equal(
  (await readBytes(request(new Uint8Array(65536)))).byteLength,
  65536,
);
console.log(
  'PASS: native request origin/type checks, JSON validation, and streamed body limits.',
);
