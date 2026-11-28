// Run against pnpm start (production build); API fixtures remain isolated.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.BROWSER_BASE_URL || 'http://127.0.0.1:3000';
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 850 },
  });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/api/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/me')
      return route.fulfill({ status: 401, json: { error: 'Unauthorized' } });
    throw new Error(`Unexpected signed-out request ${path}`);
  });
  await page.goto(base + '/sign-in');
  await page.getByRole('button', { name: 'Continue with Google' }).waitFor();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Continue with Google' }).waitFor();
  const branding = await page.evaluate(async () => {
    const manifestLink = document.querySelector<HTMLLinkElement>(
      'link[rel="manifest"]',
    )!;
    const manifest = (await (await fetch(manifestLink.href)).json()) as {
      name: string;
      short_name: string;
      icons: { src: string; sizes: string; purpose: string }[];
    };
    const logo = document.querySelector<HTMLImageElement>('.brand-mark')!;
    const icons = [];
    for (const icon of manifest.icons) {
      const image = new Image();
      image.src = icon.src;
      await image.decode();
      icons.push({
        src: icon.src,
        declared: icon.sizes,
        actual: `${image.naturalWidth}x${image.naturalHeight}`,
        purpose: icon.purpose,
      });
    }
    const apple = new Image();
    apple.src = document.querySelector<HTMLLinkElement>(
      'link[rel="apple-touch-icon"]',
    )!.href;
    await apple.decode();
    const cache = await caches.open('myactivity-shell-v2');
    return {
      name: manifest.name,
      shortName: manifest.short_name,
      title: document.title,
      wordmark: document.querySelector('.brand')?.textContent?.trim(),
      icons,
      logo: new URL(logo.src).pathname + new URL(logo.src).search,
      svg: Array.from(
        document.querySelectorAll<HTMLLinkElement>('link[rel="icon"]'),
      ).find((link) => link.type === 'image/svg+xml')?.href,
      ico: Array.from(
        document.querySelectorAll<HTMLLinkElement>('link[rel="icon"]'),
      ).find((link) => link.type === 'image/x-icon')?.href,
      apple: `${apple.naturalWidth}x${apple.naturalHeight}`,
      keys: (await cache.keys()).map(
        (request) =>
          new URL(request.url).pathname + new URL(request.url).search,
      ),
    };
  });
  assert.equal(branding.name, 'MyActivity');
  assert.equal(branding.shortName, 'MyActivity');
  assert.equal(branding.title, 'MyActivity');
  assert.equal(branding.wordmark, 'MyActivity.');
  assert.equal(branding.logo, '/favicon.svg?v=3');
  assert(
    branding.svg?.endsWith(branding.logo),
    'The app and tab must use the same logo',
  );
  assert(branding.ico?.endsWith('/favicon.ico?v=3'));
  assert.equal(branding.apple, '180x180');
  assert.equal(branding.icons.length, 3);
  for (const icon of branding.icons) {
    assert.equal(icon.actual, icon.declared);
    assert(
      branding.keys.includes(icon.src),
      'The installed worker must cache each new icon',
    );
  }
  assert(branding.icons.some((icon) => icon.purpose === 'maskable'));
  assert(
    branding.keys.includes('/sign-in'),
    'Navigation HTML must be cached under its own route',
  );
  await page.goto(base + '/projects');
  await page.waitForURL((url) => url.pathname === '/sign-in');
  await page.waitForFunction(async () =>
    Boolean(
      await (await caches.open('myactivity-shell-v2')).match('/projects'),
    ),
  );
  await page.evaluate(async () => {
    const cache = await caches.open('myactivity-shell-v2');
    // Give each cached route a distinct shell to prove the worker uses the URL.
    await cache.put(
      '/projects',
      new Response('<html><body>Cached projects route</body></html>', {
        headers: { 'Content-Type': 'text/html' },
      }),
    );
  });
  await context.setOffline(true);
  await page.goto(base + '/projects');
  assert.equal(await page.locator('body').innerText(), 'Cached projects route');
  await page.goto(base + '/sign-in');
  await page.getByRole('button', { name: 'Continue with Google' }).waitFor();
  assert.equal(
    await page.getByTestId('workspace-loading').count(),
    0,
    'Offline sign-in must not display the Week skeleton',
  );
  assert.deepEqual(errors, []);
  console.log(
    'PASS PWA icon decoding, shared logo, cache update, and offline route/sign-in refresh',
  );
  await context.setOffline(false);
  await page.unroute('**/api/**');
  let offline = false;
  const note = {
    id: 'offline-note',
    title: 'Saved note',
    body: 'Cached content',
    createdAt: '2026-10-07T09:00:00Z',
    updatedAt: '2026-10-07T09:00:00Z',
    revision: 1,
  };
  await page.route('**/api/**', (route) => {
    if (offline) return route.abort('internetdisconnected');
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/me')
      return route.fulfill({
        json: { user: { id: 'pwa-notes', email: 'pwa@example.test' } },
      });
    if (path === '/api/sync')
      return route.fulfill({
        json: { tasks: [], projects: [], notes: [note], cursor: 1 },
      });
    return route.fulfill({ status: 404, json: { error: 'Not found' } });
  });
  await page.goto(base + '/notes');
  await page.getByRole('link', { name: /Saved note/ }).waitFor();
  offline = true;
  await context.setOffline(true);
  await page.goto(base + '/notes/' + note.id);
  await page.getByLabel('Title', { exact: true }).waitFor();
  assert.equal(await page.getByLabel('Note body').inputValue(), note.body);
  await page.getByLabel('Note body').fill('Offline edit');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByText('Offline edit', { exact: true }).waitFor();
  await page.reload();
  await page.getByText('Offline edit', { exact: true }).waitFor();
  console.log(
    'PASS PWA offline note route, explicit save, and reload from the account cache',
  );
  await context.close();
} finally {
  await browser.close();
}
