// No real account data: every API request is intercepted.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';

const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});
const base = process.env.BROWSER_BASE_URL || 'http://127.0.0.1:3000';
await mkdir('outputs/startup-browser', { recursive: true });
try {
  for (const [width, theme, status] of [
    [1280, 'dark', 200],
    [390, 'light', 200],
    [1280, 'light', 401],
    [390, 'dark', 503],
  ] as Array<[number, string, number]>) {
    const context = await browser.newContext({
      viewport: { width, height: 850 },
      serviceWorkers: 'block',
    });
    const page = await context.newPage();
    await page.addInitScript((theme) => {
      localStorage.setItem('todo-theme', theme);
      (window as unknown as Record<string, unknown>).authFlashed = false;
      new MutationObserver(() => {
        if (document.body?.textContent?.includes('Continue with Google'))
          (window as unknown as Record<string, unknown>).authFlashed = true;
      }).observe(document, { childList: true, subtree: true });
    }, theme);
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route('**/api/**', async (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path === '/api/me') {
        await gate;
        return route.fulfill({
          status,
          json:
            status === 200
              ? { user: { id: 'fixture', email: 'fixture@example.test' } }
              : {
                  error:
                    status === 401 ? 'Unauthorized' : 'Temporarily unavailable',
                },
        });
      }
      if (path === '/api/projects')
        return route.fulfill({ json: { projects: [] } });
      if (path === '/api/tasks') return route.fulfill({ json: { tasks: [] } });
      if (path.startsWith('/api/weeks/'))
        return route.fulfill({
          json: {
            weeklyNote: {
              weekStart: path.split('/').at(-1),
              plan: '',
              review: '',
              updatedAt: null,
            },
          },
        });
      throw new Error(`Unexpected API request ${path}`);
    });
    const response = await page.goto(base, { waitUntil: 'domcontentloaded' });
    const html = await response?.text() ?? '';
    assert(
      !html.includes('Continue with Google'),
      'SSR must not render login before checking authentication',
    );
    await page.getByTestId('workspace-loading').waitFor();
    assert.equal(
      await page.getByRole('button', { name: 'Continue with Google' }).count(),
      0,
    );
    await page.screenshot({
      path: `outputs/startup-browser/${width}-${theme}-${status}.png`,
      animations: 'disabled',
    });
    release();
    if (status === 200) {
      await page.getByRole('button', { name: 'More page options' }).waitFor();
      assert.equal(
        await page.evaluate(
          () => (window as unknown as Record<string, unknown>).authFlashed,
        ),
        false,
        'Authenticated startup flashed login',
      );
    } else if (status === 401) {
      await page
        .getByRole('button', { name: 'Continue with Google' })
        .waitFor();
    } else {
      await page
        .getByText('Temporarily unavailable', { exact: true })
        .waitFor();
      assert.equal(
        await page.evaluate(
          () => (window as unknown as Record<string, unknown>).authFlashed,
        ),
        false,
        'Server error was shown as sign-out',
      );
    }
    console.log(`PASS startup ${width}px ${theme}, session ${status}`);
    await context.close();
  }
} finally {
  await browser.close();
}
