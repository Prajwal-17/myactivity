import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'node:https';
import { mkdtemp, cp, readFile, writeFile, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { login, base } from './auth.mjs';

// Only the copied test extension is pointed at this local HTTPS proxy.
const tmp = await mkdtemp('/tmp/todo-panel-test-');
let context, server;
let disconnected = false;
const title = 'Toolbar fixture ' + crypto.randomUUID();
try {
  execFileSync(
    'openssl',
    [
      'req',
      '-x509',
      '-newkey',
      'rsa:2048',
      '-nodes',
      '-keyout',
      tmp + '/key.pem',
      '-out',
      tmp + '/cert.pem',
      '-days',
      '1',
      '-subj',
      '/CN=localhost',
    ],
    { stdio: 'ignore' },
  );
  server = createServer(
    {
      key: await readFile(tmp + '/key.pem'),
      cert: await readFile(tmp + '/cert.pem'),
    },
    async (req, res) => {
      if (disconnected) {
        res.writeHead(503);
        res.end();
        return;
      }
      try {
        const body = [];
        for await (const chunk of req) body.push(chunk);
        const headers = { ...req.headers, host: new URL(base).host };
        if (headers.origin) headers.origin = base;
        delete headers['content-length'];
        const upstream = await fetch(base + req.url, {
          method: req.method,
          headers,
          ...(body.length ? { body: Buffer.concat(body) } : {}),
          redirect: 'manual',
        });
        res.writeHead(
          upstream.status,
          Object.fromEntries(
            [...upstream.headers].filter(
              ([key]) =>
                ![
                  'content-encoding',
                  'content-length',
                  'transfer-encoding',
                ].includes(key),
            ),
          ),
        );
        res.end(Buffer.from(await upstream.arrayBuffer()));
      } catch {
        res.writeHead(502);
        res.end();
      }
    },
  );
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const origin = 'https://localhost:' + server.address().port;
  const extension = tmp + '/extension';
  await cp('extension', extension, { recursive: true });
  const manifest = JSON.parse(
    await readFile(extension + '/manifest.json', 'utf8'),
  );
  manifest.host_permissions = ['https://localhost/*'];
  manifest.content_security_policy.extension_pages =
    "script-src 'self'; object-src 'none'; frame-src https://localhost:*";
  // A fixture worker lets the test invoke Chrome's native toolbar action programmatically.
  manifest.background = { service_worker: 'test-worker.js' };
  await writeFile(extension + '/manifest.json', JSON.stringify(manifest));
  await writeFile(
    extension + '/test-worker.js',
    'chrome.runtime.onInstalled.addListener(() => {});',
  );
  await writeFile(
    extension + '/origin.js',
    (await readFile(extension + '/origin.js', 'utf8')).replaceAll(
      'https://todo.prajwal.sh',
      origin,
    ),
  );
  context = await chromium.launchPersistentContext(tmp + '/profile', {
    channel: 'chromium',
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
    viewport: null,
    args: [
      '--no-sandbox',
      '--ignore-certificate-errors',
      '--disable-extensions-except=' + extension,
      '--load-extension=' + extension,
    ],
  });
  const cookie = await login();
  await context.addCookies([
    {
      name: 'better-auth.session_token',
      value: cookie.split('=').slice(1).join('='),
      url: origin,
    },
  ]);
  const page = context.pages()[0];
  const response = await page.goto(origin);
  assert.equal(
    response.status(),
    200,
    'The offline shell must return HTTP 200',
  );
  await page.getByRole('button', { name: 'Account', exact: true }).waitFor();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  const cdp = await context.newCDPSession(page);
  assert.deepEqual(
    (await cdp.send('Page.getInstallabilityErrors')).installabilityErrors,
    [],
  );
  const worker = context
    .serviceWorkers()
    .find((w) => w.url().startsWith('chrome-extension:'));
  assert(worker);
  const windowCount = await worker.evaluate(
    async () => (await chrome.windows.getAll()).length,
  );
  await worker.evaluate(() => chrome.action.openPopup());
  const browserCDP = await context.browser().newBrowserCDPSession();
  const targets = (await browserCDP.send('Target.getTargets')).targetInfos;
  const popupTarget = targets.find((t) => t.url.endsWith('/popup.html'));
  assert(popupTarget, 'Native action popup opens');
  assert.equal(
    await worker.evaluate(async () => (await chrome.windows.getAll()).length),
    windowCount,
    'No new browser window',
  );
  await browserCDP.send('Target.closeTarget', {
    targetId: popupTarget.targetId,
  });
  // Playwright does not expose Chrome's native popup target as a Page. Exercise
  // the identical extension document in a test tab after checking the real action.
  const panel = await context.newPage();
  const popupURL = new URL('popup.html', worker.url()).href;
  await panel.goto(popupURL);
  const frame = panel.frameLocator('#planner');
  await frame.getByRole('button', { name: 'Account', exact: true }).waitFor();
  await frame.getByRole('button', { name: 'Account', exact: true }).click();
  for (const name of ['Select tasks', 'Undo last action'])
    assert.equal(
      await frame.getByRole('button', { name, exact: true }).count(),
      0,
    );
  await panel.keyboard.press('Escape');
  assert.equal(await frame.locator('.drag-handle').count(), 0);
  disconnected = true;
  await context.setOffline(true);
  await frame
    .getByRole('textbox', { name: 'New someday task', exact: true })
    .fill(title);
  await frame
    .getByRole('textbox', { name: 'New someday task', exact: true })
    .press('Enter');
  await frame.getByText(title, { exact: true }).waitFor();
  await page.getByText(title, { exact: true }).waitFor();
  // Closing the native popup must not discard the durable outbox.
  await panel.close();
  const reopened = await context.newPage();
  await reopened.goto(popupURL);
  await reopened
    .frameLocator('#planner')
    .getByText(title, { exact: true })
    .waitFor();
  disconnected = false;
  await context.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await page.waitForFunction(
    () =>
      new Promise((resolve) => {
        const r = indexedDB.open('arc-offline-v2');
        r.onsuccess = () => {
          const q = r.result
            .transaction('state')
            .objectStore('state')
            .get('planner');
          q.onsuccess = () => resolve(q.result.jobs.length === 0);
        };
      }),
  );
  let task;
  for (let attempt = 0; attempt < 100; attempt++) {
    const data = await (
      await context.request.get(base + '/api/tasks?all=1', {
        headers: { Cookie: cookie },
      })
    ).json();
    task = data.tasks.find((t) => t.title === title);
    if (task) break;
    await page.waitForTimeout(100);
  }
  assert(task, 'Panel edit reaches D1');
  await context.request.delete(
    base + '/api/tasks/' + task.id + '?revision=' + task.revision,
    { headers: { Cookie: cookie } },
  );
  console.log(
    'PASS: native toolbar panel without a new window, shared session and offline storage, offline close/reopen, D1 sync, HTTP 200 shell and PWA installability.',
  );
} finally {
  await context?.close();
  await new Promise((resolve) => (server ? server.close(resolve) : resolve()));
  await rm(tmp, { recursive: true, force: true });
}
