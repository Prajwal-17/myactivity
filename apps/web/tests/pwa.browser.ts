// Run against pnpm start (production build); API fixtures remain isolated.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.BROWSER_BASE_URL || 'http://localhost:3000';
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
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const paint = canvas.getContext('2d', { willReadFrequently: true })!;
    function neutralMark(image: HTMLImageElement) {
      paint.clearRect(0, 0, 1, 1);
      paint.drawImage(
        image,
        image.naturalWidth / 2,
        image.naturalHeight / 2,
        1,
        1,
        0,
        0,
        1,
        1,
      );
      const rgb = [...paint.getImageData(0, 0, 1, 1).data].slice(0, 3);
      return Math.max(...rgb) - Math.min(...rgb) <= 16;
    }
    await logo.decode();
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
        neutral: neutralMark(image),
      });
    }
    const apple = new Image();
    apple.src = document.querySelector<HTMLLinkElement>(
      'link[rel="apple-touch-icon"]',
    )!.href;
    await apple.decode();
    const cache = await caches.open('myactivity-shell-v4');
    return {
      name: manifest.name,
      shortName: manifest.short_name,
      title: document.title,
      wordmark: document.querySelector('.brand')?.textContent?.trim(),
      icons,
      logo: new URL(logo.src).pathname + new URL(logo.src).search,
      neutralLogo: neutralMark(logo),
      neutralAppleIcon: neutralMark(apple),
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
  assert.equal(branding.logo, '/favicon.svg?v=4');
  assert(branding.neutralLogo && branding.neutralAppleIcon);
  assert(
    branding.svg?.endsWith(branding.logo),
    'The app and tab must use the same logo',
  );
  assert(branding.ico?.endsWith('/favicon.ico?v=4'));
  assert.equal(branding.apple, '180x180');
  assert.equal(branding.icons.length, 3);
  for (const icon of branding.icons) {
    assert.equal(icon.actual, icon.declared);
    assert(icon.neutral, `${icon.src} must use the web palette`);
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
      await (await caches.open('myactivity-shell-v4')).match('/projects'),
    ),
  );
  await page.evaluate(async () => {
    const cache = await caches.open('myactivity-shell-v4');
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
  await context.close();
} finally {
  await browser.close();
}
