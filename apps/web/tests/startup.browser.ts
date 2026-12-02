// Isolated browser fixtures: no real sign-in or account data is used.
import assert from 'node:assert/strict';
import { chromium, type Page } from 'playwright';
import { mkdir } from 'node:fs/promises';

const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});
const base = process.env.BROWSER_BASE_URL || 'http://127.0.0.1:3000';
await mkdir('outputs/startup-browser', { recursive: true });
const stamp = '2026-10-07T09:00:00Z';

function deferred() {
  let release!: () => void;
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { promise, release };
}

async function fixture(page: Page, status: number, resourceStatus = 200) {
  const session = deferred();
  const resources = deferred();
  const requests: string[] = [];
  const signIns: Record<string, unknown>[] = [];
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (
      message.type() === 'error' &&
      /hydration|did not match|server rendered/i.test(message.text())
    )
      errors.push(message.text());
  });
  await page.clock.setFixedTime(new Date(stamp));
  await page.addInitScript(() => {
    (window as unknown as Record<string, unknown>).startupScreens = [];
    new MutationObserver(() => {
      const screens = (window as unknown as { startupScreens: string[] })
        .startupScreens;
      if (document.querySelector('[data-testid="workspace-loading"]'))
        screens.push('workspace');
      if (document.body?.textContent?.includes('Continue with Google'))
        screens.push('auth');
    }).observe(document, { childList: true, subtree: true });
  });
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    requests.push(path);
    if (path === '/api/me') {
      await session.promise;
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
    if (path === '/api/auth/sign-in/social') {
      signIns.push(route.request().postDataJSON() as Record<string, unknown>);
      return route.fulfill({
        status: 503,
        json: { message: 'Google sign-in is unavailable.' },
      });
    }
    if (path === '/api/auth/sign-out') {
      status = 401;
      return route.fulfill({ json: { success: true } });
    }
    if (path === '/api/projects' || path === '/api/tasks') {
      await resources.promise;
      if (resourceStatus !== 200)
        return route.fulfill({
          status: resourceStatus,
          json: { error: 'Could not load tasks' },
        });
      return route.fulfill({
        json:
          path === '/api/projects'
            ? {
                projects: [
                  {
                    id: 'work',
                    name: 'Work',
                    color: 'blue',
                    archived: false,
                    position: 0,
                  },
                ],
              }
            : {
                tasks: [
                  {
                    id: 'fixture-task',
                    title: 'Prepare the weekly plan',
                    notes: '',
                    projectId: 'work',
                    parentId: null,
                    date: '2026-10-07',
                    time: null,
                    completedAt: null,
                    position: 1024,
                    createdAt: stamp,
                    updatedAt: stamp,
                  },
                ],
              },
      });
    }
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
    if (path === '/api/sync') {
      await session.promise;
      if (status !== 200)
        return route.fulfill({
          status: status === 401 ? 401 : 503,
          json: {
            error: status === 401 ? 'Unauthorized' : 'Temporarily unavailable',
          },
        });
      await resources.promise;
      if (resourceStatus !== 200)
        return route.fulfill({
          status: resourceStatus,
          json: { error: 'Could not load tasks' },
        });
      return route.fulfill({
        json: route.request().url().includes('since=')
          ? {
              cursor: 1,
              tasks: [],
              projects: [],
              deletedTaskIds: [],
              deletedProjectIds: [],
              hasAttachments: {},
            }
          : {
              projects: [
                {
                  id: 'work',
                  name: 'Work',
                  color: 'blue',
                  archived: false,
                  position: 0,
                },
              ],
              tasks: [
                {
                  id: 'fixture-task',
                  title: 'Prepare the weekly plan',
                  notes: '',
                  projectId: 'work',
                  parentId: null,
                  date: '2026-10-07',
                  time: null,
                  completedAt: null,
                  position: 1024,
                  createdAt: stamp,
                  updatedAt: stamp,
                },
              ],
              notes: [],
              cursor: 1,
            },
      });
    }
    throw new Error(`Unexpected API request ${path}`);
  });
  return {
    session,
    resources,
    requests,
    signIns,
    errors,
    recover: () => {
      status = 200;
      resourceStatus = 200;
    },
  };
}

async function fits(page: Page) {
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
    'The screen must fit its viewport',
  );
}

try {
  for (const [width, theme, path, status] of [
    [1280, 'dark', '/', 200],
    [390, 'light', '/', 200],
    [1280, 'light', '/sign-in?next=%2Fprojects%2Fwork', 200],
    [390, 'dark', '/sign-in', 200],
    [320, 'light', '/sign-in', 401],
    [761, 'dark', '/', 401],
    [1280, 'light', '/week?date=2026-10-07', 401],
    [390, 'dark', '/projects/work', 401],
    [1280, 'dark', '/', 503],
    [390, 'light', '/sign-in', 503],
  ] as Array<[number, string, string, number]>) {
    const context = await browser.newContext({
      viewport: { width, height: 850 },
      serviceWorkers: 'block',
      reducedMotion: theme === 'dark' ? 'reduce' : 'no-preference',
    });
    const page = await context.newPage();
    await page.addInitScript(
      (theme) => localStorage.setItem('myactivity-theme', theme),
      theme,
    );
    const f = await fixture(page, status);
    await page.goto(base + path, { waitUntil: 'domcontentloaded' });
    // No SSR shell anymore: the neutral loader is rendered client-side before
    // the session resolves, and nothing else may appear in its place.
    const sessionLoader = page.getByTestId('session-loading');
    await sessionLoader.waitFor();
    assert.match(
      await sessionLoader.innerText(),
      /Checking your session/,
      'Startup must use the neutral session loader',
    );
    assert.equal(
      await page.getByTestId('workspace-loading').count(),
      0,
      'Startup must not show a Week skeleton before the session resolves',
    );
    assert.equal(
      await page.getByRole('button', { name: 'Continue with Google' }).count(),
      0,
      'Startup must not assume sign-out',
    );
    assert.equal(
      f.requests.filter(
        (path) => path === '/api/projects' || path === '/api/tasks',
      ).length,
      0,
      'Resources must wait for session confirmation',
    );
    await fits(page);
    if (theme === 'dark')
      assert.equal(
        await sessionLoader.evaluate(
          (element) => element.getAnimations({ subtree: true }).length,
        ),
        0,
        'Reduced motion disables the spinner',
      );
    f.session.release();
    if (status === 200) {
      const destination = path.includes('next=') ? '/projects/work' : '/today';
      await page.waitForURL((url) => url.pathname === destination);
      const loading = page.getByTestId('workspace-loading');
      await loading.waitFor();
      assert.equal(
        await page
          .getByRole('button', { name: 'Continue with Google' })
          .count(),
        0,
      );
      await fits(page);
      assert.equal(
        await loading.locator('[data-loading-week]').count(),
        0,
        'Startup must not show a Week shell',
      );
      f.resources.release();
      await page.getByRole('button', { name: 'More page options' }).waitFor();
      await page.locator('[data-task-id="fixture-task"]').waitFor();
      assert.equal(
        await page.evaluate(() =>
          (
            window as unknown as { startupScreens: string[] }
          ).startupScreens.includes('auth'),
        ),
        false,
        'Signed-in startup must not flash sign-in',
      );
    } else if (status === 401) {
      await page.waitForURL((url) => url.pathname === '/sign-in');
      const signIn = page.getByRole('button', { name: 'Continue with Google' });
      await signIn.waitFor();
      assert.equal(
        await page.evaluate(() =>
          (
            window as unknown as { startupScreens: string[] }
          ).startupScreens.includes('workspace'),
        ),
        false,
        'Signed-out startup must never show a workspace skeleton',
      );
      await fits(page);
      // Refresh must repeat the neutral check, never the Week shell.
      await page.reload({ waitUntil: 'networkidle' });
      await signIn.waitFor();
      assert.equal(await page.getByTestId('workspace-loading').count(), 0);
      await signIn.click();
      await page.getByRole('alert').waitFor();
      const request = f.signIns.at(-1)!;
      const expected =
        path.startsWith('/week') || path.startsWith('/projects/')
          ? path
          : '/today';
      assert.equal(
        new URL(request.callbackURL as string, base).pathname +
          new URL(request.callbackURL as string, base).search,
        expected,
      );
      const errorUrl = new URL(request.errorCallbackURL as string, base);
      assert.equal(errorUrl.pathname, '/sign-in');
      assert.equal(errorUrl.searchParams.get('error'), 'google');
      await page.goto(errorUrl.href, { waitUntil: 'networkidle' });
      assert.match(
        await page.getByRole('alert').innerText(),
        /Could not sign in/,
      );
    } else {
      await page.getByRole('alert').waitFor();
      assert.match(
        await page.getByRole('alert').innerText(),
        /Temporarily unavailable/,
      );
      assert.equal(
        await page
          .getByRole('button', { name: 'Continue with Google' })
          .count(),
        0,
      );
      f.recover();
      f.resources.release();
      await page.getByRole('button', { name: 'Try again' }).click();
      await page.waitForURL((url) => url.pathname === '/today');
      await page.getByRole('button', { name: 'More page options' }).waitFor();
    }
    await page.screenshot({
      path: `outputs/startup-browser/${width}-${theme}-${status}.png`,
      animations: 'disabled',
    });
    assert.deepEqual(
      f.errors,
      [],
      'Startup must not produce hydration or runtime errors',
    );
    console.log(`PASS startup ${width}px ${theme}, ${path}, session ${status}`);
    await context.close();
  }

  for (const width of [1280, 390]) {
    const context = await browser.newContext({
      viewport: { width, height: 850 },
      serviceWorkers: 'block',
    });
    const page = await context.newPage();
    const f = await fixture(page, 200);
    f.session.release();
    f.resources.release();
    // The Upcoming page anchors to the requested week and keeps list state.
    await page.goto(base + '/week?date=2026-10-07');
    await page.locator('[data-week-column]').first().waitFor();
    assert.equal(
      new URL(page.url()).searchParams.get('date'),
      '2026-10-07',
      '/week must honor its date anchor',
    );
    // A column header opens that day; the URL writes real history entries.
    await page.locator('[data-week-column-header="2026-10-08"]').click();
    await page.locator('[data-time-grid]').waitFor();
    assert.equal(new URL(page.url()).searchParams.get('date'), '2026-10-08');
    await page.goBack();
    await page.locator('[data-week-column-header="2026-10-07"]').waitFor();
    await page.goForward();
    await page.locator('[data-time-grid]').waitFor();
    assert.equal(new URL(page.url()).searchParams.get('date'), '2026-10-08');
    await page.reload({ waitUntil: 'networkidle' });
    await page.locator('[data-time-grid]').waitFor();
    assert.equal(new URL(page.url()).searchParams.get('date'), '2026-10-08');
    await page.goto(base + '/today');
    await page.goto(base + '/today');
    if (width < 761) {
      const nav = page.getByRole('navigation', {
        name: 'Mobile planner navigation',
      });
      await nav.getByRole('link', { name: 'Inbox', exact: true }).click();
      await page.waitForURL((url) => url.pathname === '/inbox');
      await nav.getByRole('link', { name: 'Projects', exact: true }).click();
      await page.waitForURL((url) => url.pathname === '/projects');
      await page.getByRole('link', { name: 'Work' }).click();
      await page.waitForURL((url) => url.pathname === '/projects/work');
    }
    await page.goto(base + '/account');
    await page.waitForURL((url) => url.pathname === '/account');
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await page.waitForURL((url) => url.pathname === '/sign-in');
    await page.getByRole('button', { name: 'Continue with Google' }).waitFor();
    assert.equal(await page.getByTestId('workspace-loading').count(), 0);
    assert.deepEqual(f.errors, []);
    console.log(
      `PASS navigation, URL refresh/history, and sign-out ${width}px`,
    );
    await context.close();
  }

  // An authenticated resource failure on /sign-in must show Retry, not loop in a loader.
  const context = await browser.newContext({ serviceWorkers: 'block' });
  const page = await context.newPage();
  const f = await fixture(page, 200, 503);
  f.session.release();
  f.resources.release();
  await page.goto(base + '/sign-in?next=%2Fprojects%2Fwork');
  await page.getByRole('alert').waitFor();
  assert.match(
    await page.getByRole('alert').innerText(),
    /Could not load tasks/,
  );
  f.recover();
  await page.getByRole('button', { name: 'Try again' }).click();
  await page.waitForURL((url) => url.pathname === '/projects/work');
  await page.locator('[data-task-id="fixture-task"]').waitFor();
  assert.deepEqual(f.errors, []);
  await context.close();
  console.log('PASS authenticated resource failure and retry');
} finally {
  await browser.close();
}
