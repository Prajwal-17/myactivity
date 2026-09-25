import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { betterAuth } from 'better-auth';
import { memoryAdapter } from 'better-auth/adapters/memory';
await build({
  entryPoints: ['app/api/_lib/auth.ts', 'app/api/_lib/http.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  packages: 'external',
  outdir: '.wrangler/tests/origins',
  logLevel: 'silent',
});
const { getAuth, authOrigins } =
  await import('../.wrangler/tests/origins/auth.js');
const { verifyRequest } = await import('../.wrangler/tests/origins/http.js');
const origins = [
  'https://todo.example.com',
  'https://example.com',
  'https://todo.test-account.workers.dev',
  'http://localhost:3000',
];
const env = {
  BETTER_AUTH_URL: origins.join(', '),
  BETTER_AUTH_SECRET: 'test-only-origin-secret-32-characters-long',
  OWNER_EMAIL: 'owner@example.com',
  GOOGLE_CLIENT_ID: 'fixture.apps.googleusercontent.com',
  GOOGLE_CLIENT_SECRET: 'fixture-only',
  DB: {},
};
assert.deepEqual(
  authOrigins(
    ' https://EXAMPLE.com/,\nhttps://todo.example.com\nhttps://example.com ',
  ),
  origins.slice(0, 2).reverse(),
);
for (const invalid of [
  '',
  ', ,',
  'example.com',
  'https://example.com/api/auth',
  'https://example.com?x=1',
  'https://user:pass@example.com',
  'https://*.workers.dev',
  'http://example.com',
  'javascript:alert(1)',
  null,
  undefined,
  42,
  {},
  [],
  [42],
  [['https://example.com']],
  '[invalid',
])
  assert.throws(() => authOrigins(invalid), /BETTER_AUTH_URL/);
assert.deepEqual(authOrigins('http://127.0.0.1:3000,http://[::1]:3000'), [
  'http://127.0.0.1:3000',
  'http://[::1]:3000',
]);
assert.deepEqual(authOrigins(origins), origins);
assert.deepEqual(authOrigins(JSON.stringify(origins)), origins);
const request = (origin, extra = {}) =>
  new Request(origin + '/api/auth/sign-in/social', {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json', ...extra },
    body: JSON.stringify({ provider: 'google', callbackURL: '/' }),
  });
for (const origin of origins) {
  const req = request(origin, {
    'X-Forwarded-Host': 'evil.example',
    'X-Forwarded-Proto': 'http',
    Host: 'evil.example',
  });
  const options = getAuth({ ...env, BETTER_AUTH_URL: origins }, req).options;
  assert.equal(options.session.expiresIn, 20 * 24 * 60 * 60);
  assert.equal(options.session.updateAge, 24 * 60 * 60);
  assert.equal(options.baseURL, origin);
  assert.deepEqual(options.trustedOrigins, origins);
  // Exercise Better Auth's real OAuth URL + state-cookie creation without contacting Google.
  // Only the database adapter/rate limiter is replaced with an isolated memory fixture.
  const auth = betterAuth({
    ...options,
    database: memoryAdapter({}),
    rateLimit: { enabled: false },
  });
  const response = await auth.handler(req);
  assert.equal(response.status, 200, await response.clone().text());
  const data = await response.json(),
    url = new URL(data.url);
  assert.equal(url.hostname, 'accounts.google.com');
  assert.equal(
    url.searchParams.get('redirect_uri'),
    origin + '/api/auth/callback/google',
  );
  assert.ok(url.searchParams.get('state'));
  const cookies = response.headers.getSetCookie();
  assert.ok(cookies.length);
  assert.ok(
    cookies.every((cookie) => !/(?:^|;)\s*Domain=/i.test(cookie)),
    'cookies remain host-only',
  );
  assert.equal(
    cookies.some((cookie) => /;\s*Secure(?:;|$)/i.test(cookie)),
    origin.startsWith('https:'),
  );
  assert.equal(
    await auth.api.getSession({ headers: new Headers() }),
    null,
    'server session reads retain the resolved origin even with no Host header',
  );
  const bad = await auth.handler(
    request(origin, {
      Origin: 'https://evil.example',
      Cookie: 'csrf-fixture=1',
    }),
  );
  assert.equal(bad.status, 403);
}
assert.equal(
  getAuth({ ...env, BETTER_AUTH_URL: origins[0] }, request(origins[0])).options
    .baseURL,
  origins[0],
  'existing single-URL configurations remain valid',
);
assert.throws(
  () =>
    getAuth(
      env,
      request('https://unlisted.example', {
        'X-Forwarded-Host': 'todo.example.com',
        Host: 'todo.example.com',
      }),
    ),
  (error) => error.status === 403,
);
assert.throws(
  () => verifyRequest(request(origins[0], { Origin: origins[1] })),
  (error) => error.status === 403,
);
const previousURL = process.env.BETTER_AUTH_URL;
process.env.BETTER_AUTH_URL = JSON.stringify(origins);
try {
  await build({
    entryPoints: ['lib/auth-client.ts'],
    bundle: true,
    platform: 'node',
    format: 'esm',
    packages: 'external',
    outfile: '.wrangler/tests/origins/client.js',
    logLevel: 'silent',
  });
  const { authClient } = await import('../.wrangler/tests/origins/client.js');
  assert.equal(
    typeof authClient.signIn.social,
    'function',
    'SSR client accepts the comma-separated runtime value',
  );
} finally {
  if (previousURL === undefined) delete process.env.BETTER_AUTH_URL;
  else process.env.BETTER_AUTH_URL = previousURL;
}
console.log(
  'PASS: multiple origins, legacy single URL, normalized lists, invalid config rejection, exact Google callbacks on each host, secure host-only cookies, session lookup, hostile hosts/forwarded headers, and cross-site rejection.',
);
