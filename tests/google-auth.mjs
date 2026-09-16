import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';
await mkdir('.wrangler/tests', { recursive: true });
await build({
  entryPoints: ['app/api/_lib/auth.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  packages: 'external',
  outfile: '.wrangler/tests/google-auth.mjs',
});
const { getAuth } = await import('../.wrangler/tests/google-auth.mjs');
const env = {
  BETTER_AUTH_URL: 'http://localhost:3000',
  BETTER_AUTH_SECRET: 'test-only-secret-long-enough-32-characters',
  OWNER_EMAIL: 'owner@example.com',
  GOOGLE_CLIENT_ID: 'test',
  GOOGLE_CLIENT_SECRET: 'test',
  DB: {},
};
const auth = getAuth(
    env,
    new Request('http://localhost:3000/api/auth/get-session'),
  ),
  options = auth.options;
assert.equal(options.emailAndPassword.enabled, false);
assert.ok(options.socialProviders.google);
const before = options.databaseHooks.user.create.before;
assert.equal(
  await before({ email: 'other@example.com', emailVerified: true }),
  false,
);
assert.equal(
  await before({ email: 'owner@example.com', emailVerified: false }),
  false,
);
assert.ok(
  (await before({ email: 'owner@example.com', emailVerified: true })).data,
);
console.log(
  'PASS: Google-only configuration and verified owner registration restriction.',
);
