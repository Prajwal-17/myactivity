// Run against the production build served locally, including with runtime
// LOCAL_DEV_MODE=isolated-local and NODE_ENV=development overrides.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { readdir, readFile } from 'node:fs/promises';
const base = process.env.BROWSER_BASE_URL || 'http://127.0.0.1:4173';
assert(['localhost', '127.0.0.1'].includes(new URL(base).hostname));
for (const root of ['dist/server', 'dist/client']) {
  for (const file of await readdir(root, { recursive: true })) {
    if (!file.endsWith('.js')) continue;
    const source = await readFile(`${root}/${file}`, 'utf8');
    assert(
      !source.includes('myactivity-local-session'),
      `Local session implementation leaked into ${file}`,
    );
    assert(
      !source.includes('Open local workspace'),
      `Local sign-in UI leaked into ${file}`,
    );
  }
}
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});
try {
  const context = await browser.newContext();
  await context.addCookies([
    { name: 'myactivity-local-session', value: 'forged', url: base },
  ]);
  for (const method of ['GET', 'POST']) {
    const response = await context.request.fetch(base + '/api/auth/local', {
      method,
      headers: {
        Origin: base,
        'Content-Type': 'application/json',
        'X-Local-Dev': 'true',
      },
      ...(method === 'POST'
        ? {
            data: {
              email: 'production-guard@example.test',
              LOCAL_DEV_MODE: 'isolated-local',
              __LOCAL_DEV__: true,
            },
          }
        : {}),
    });
    assert.equal(response.status(), 404);
    assert.equal(response.headers()['set-cookie'], undefined);
  }
  const me = await context.request.get(base + '/api/me');
  assert.equal(
    me.status(),
    401,
    'A forged local cookie must not authenticate to production',
  );
  for (const method of ['GET', 'POST']) {
    const denied = await context.request.fetch(base + '/api/tasks', {
      method,
      headers: { Origin: base },
      ...(method === 'POST' ? { data: { __LOCAL_DEV__: true } } : {}),
    });
    assert.equal(
      denied.status(),
      401,
      'Local cookies must not grant resource access',
    );
  }
  const page = await context.newPage();
  await page.addInitScript(() => {
    Object.assign(window, { __LOCAL_DEV__: true });
    localStorage.setItem('LOCAL_DEV_MODE', 'isolated-local');
  });
  await page.goto(base + '/sign-in');
  await page.getByRole('button', { name: 'Continue with Google' }).waitFor();
  assert.equal(await page.getByLabel('Local workspace email').count(), 0);
  assert.equal(
    await page.getByRole('button', { name: 'Open local workspace' }).count(),
    0,
  );
  console.log(
    'PASS production auth: runtime flags, direct GET/POST, forged cookie and client tampering cannot enable local sign-in',
  );
} finally {
  await browser.close();
}
