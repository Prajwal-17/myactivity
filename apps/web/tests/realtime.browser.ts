// Realtime socket behavior on the isolated local server (plans/07 §5): a
// change made in one context reaches a second context through the
// WorkspaceRoom without focus or polling, and the socket follows the
// backgrounded/offline pause rules.
import assert from 'node:assert/strict';
import { chromium, type Page, type WebSocket } from 'playwright';
import { mkdir } from 'node:fs/promises';
const base = process.env.BROWSER_BASE_URL || 'http://127.0.0.1:3000';
assert(['127.0.0.1', 'localhost'].includes(new URL(base).hostname));
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});
await mkdir('outputs/realtime', { recursive: true });
const run = Date.now();

function trackSockets(page: Page) {
  const sockets: WebSocket[] = [];
  page.on('websocket', (socket) => {
    if (new URL(socket.url()).pathname === '/api/realtime')
      sockets.push(socket);
  });
  return sockets;
}

async function lastSocket(page: Page, sockets: WebSocket[]) {
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    const socket = sockets.at(-1);
    if (socket && !socket.isClosed()) return socket;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error('The realtime socket never connected.');
}

async function signIn(page: Page, email: string) {
  await page.goto(base + '/sign-in', { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Local workspace email').fill(email);
  await page
    .getByRole('button', { name: 'Open local workspace', exact: true })
    .click();
  await page.waitForURL('**/today');
}

// Hidden/offline are simulated: overriding visibilityState and dispatching the
// same events the browser would fire keeps the suite deterministic.
async function setHidden(page: Page, hidden: boolean) {
  await page.evaluate(
    (state) => {
      Object.defineProperty(document, 'visibilityState', {
        get: () => state,
        configurable: true,
      });
      document.dispatchEvent(new Event('visibilitychange'));
    },
    hidden ? 'hidden' : 'visible',
  );
}

try {
  // --- Two contexts, same account: create in A, watch it appear in B. ---
  const email = `qa-realtime-${run}@example.test`;
  const title = `Realtime task ${run}`;
  const contextA = await browser.newContext({
    viewport: { width: 1280, height: 900 },
  });
  const contextB = await browser.newContext({
    viewport: { width: 1280, height: 900 },
  });
  const pageA = await contextA.newPage();
  const pageB = await contextB.newPage();
  pageA.setDefaultTimeout(30000);
  pageB.setDefaultTimeout(30000);
  const socketsB = trackSockets(pageB);
  await signIn(pageA, email);
  await signIn(pageB, email);
  await lastSocket(pageB, socketsB);

  await pageA.keyboard.press('Alt+n');
  await pageA.getByPlaceholder('What needs to be done?').fill(title);
  await pageA.getByRole('button', { name: 'Create task', exact: true }).click();
  // B stays unfocused; the fallback minute timer is far outside this window.
  await pageB
    .getByRole('button', { name: `Task: ${title}`, exact: true })
    .waitFor({ timeout: 2000 });
  await contextA.close();
  await contextB.close();

  // --- One context: the socket pauses when hidden/offline and returns. ---
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  const sockets = trackSockets(page);
  await signIn(page, `qa-realtime-lifecycle-${run}@example.test`);
  let socket = await lastSocket(page, sockets);

  await setHidden(page, true);
  await socket.waitForEvent('close', { timeout: 5000 });
  // Staying hidden must not reconnect.
  await new Promise((resolve) => setTimeout(resolve, 1000));
  assert.equal(sockets.length, 1);

  await setHidden(page, false);
  socket = await lastSocket(page, sockets);
  await context.setOffline(true);
  await socket.waitForEvent('close', { timeout: 5000 });

  await context.setOffline(false);
  socket = await lastSocket(page, sockets);
  await new Promise((resolve) => setTimeout(resolve, 500));
  assert.ok(!socket.isClosed(), 'the socket should reconnect and stay open');
  await context.close();
} finally {
  await browser.close();
}
