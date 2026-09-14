import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';
await mkdir('.wrangler/tests', { recursive: true });
await build({ entryPoints: ['server/api.ts'], bundle: true, platform: 'node', format: 'esm', packages: 'external', outfile: '.wrangler/tests/setup-api.mjs' });
const { api } = await import('../.wrangler/tests/setup-api.mjs');
const token = 'a'.repeat(64);
const env = {
  BETTER_AUTH_URL: 'https://weeknote.example.com', OWNER_EMAIL: 'owner@example.com',
  OWNER_SETUP_TOKEN: token,
  DB: { prepare: () => ({ first: async () => null }) },
};
const request = (headers = {}, email = env.OWNER_EMAIL, bindings = env) => api.request('/api/auth/sign-up/email', {
  method: 'POST', headers: { 'Content-Type': 'application/json', ...headers },
  body: JSON.stringify({ email, name: 'Owner', password: 'test-password-123' }),
}, bindings);
assert.equal((await request()).status, 403);
assert.equal((await request({ 'oai-authenticated-user-email': env.OWNER_EMAIL })).status, 403);
assert.equal((await request({ 'x-owner-setup-token': 'wrong' })).status, 403);
assert.equal((await request({ 'x-owner-setup-token': token }, 'other@example.com')).status, 403);
const existing = { ...env, DB: { prepare: () => ({ first: async () => ({ id: 'owner' }) }) } };
const closed = await request({ 'x-owner-setup-token': token }, env.OWNER_EMAIL, existing);
assert.equal(closed.status, 403);
assert.match((await closed.json()).message, /already exists/);
const missingKey = await request({ 'x-owner-setup-token': token }, env.OWNER_EMAIL, { ...env, OWNER_SETUP_TOKEN: undefined });
assert.equal(missingKey.status, 403);
console.log('PASS: production owner setup rejects missing/wrong keys, asserted identity headers, other emails, and repeated registration.');
