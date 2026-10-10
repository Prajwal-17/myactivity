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
    [1280, 'light', 200],
    [390, 'dark', 200],
    [320, 'light', 200],
    [761, 'dark', 200],
    [1280, 'light', 401],
    [390, 'dark', 503],
  ] as Array<[number, string, number]>) {
    const context = await browser.newContext({
      viewport: { width, height: 850 },
      serviceWorkers: 'block',
      reducedMotion:
        width < 761 && theme === 'dark' ? 'reduce' : 'no-preference',
    });
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date('2026-10-07T09:00:00Z'));
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (
        message.type() === 'error' &&
        /hydration|did not match|server rendered/i.test(message.text())
      )
        errors.push(message.text());
    });
    await page.addInitScript((theme) => {
      localStorage.setItem('todo-theme', theme);
      (window as unknown as Record<string, unknown>).authFlashed = false;
      new MutationObserver(() => {
        if (document.body?.textContent?.includes('Continue with Google'))
          (window as unknown as Record<string, unknown>).authFlashed = true;
      }).observe(document, { childList: true, subtree: true });
    }, theme);
    let release!: () => void;
    const signInRequests: Array<Record<string, unknown>> = [];
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route('**/api/**', async (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path === '/api/auth/sign-in/social') {
        signInRequests.push(
          route.request().postDataJSON() as Record<string, unknown>,
        );
        return route.fulfill({
          status: 503,
          json: { message: 'Google sign-in is unavailable.' },
        });
      }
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
        return route.fulfill({
          json: {
            projects: [
              {
                id: 'work',
                name: 'Work',
                color: 'blue',
                archived: false,
                position: 0,
              },
            ],
          },
        });
      if (path === '/api/tasks')
        return route.fulfill({
          json: {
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
                createdAt: '2026-10-07T09:00:00Z',
                updatedAt: '2026-10-07T09:00:00Z',
              },
              {
                id: 'fixture-subtask',
                title: 'Review the priorities',
                notes: '',
                projectId: 'work',
                parentId: 'fixture-task',
                date: '2026-10-07',
                time: null,
                completedAt: null,
                position: 2048,
                createdAt: '2026-10-07T09:00:00Z',
                updatedAt: '2026-10-07T09:00:00Z',
              },
            ],
          },
        });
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
    const html = (await response?.text()) ?? '';
    assert(
      !html.includes('Continue with Google'),
      'SSR must not render login before checking authentication',
    );
    const loading = page.getByTestId('workspace-loading');
    await loading.locator('[data-loading-week="41"]').waitFor();
    assert.equal(await loading.locator('[data-loading-date]').count(), 7);
    assert.equal(
      await loading
        .locator('[data-selected="true"]')
        .getAttribute('data-loading-date'),
      '2026-10-07',
    );
    assert.equal(
      await loading.getByRole('button').count(),
      0,
      'Loading controls must remain noninteractive',
    );
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
      'Loading must fit the viewport',
    );
    const loadingTitle = await loading.locator('h1').boundingBox();
    const loadingHeader = await loading
      .locator('[data-loading-header]')
      .boundingBox();
    const loadingDays = await loading
      .locator('[data-loading-days]')
      .boundingBox();
    const loadingTaskHeading = await loading
      .locator('[data-loading-task-heading]')
      .first()
      .boundingBox();
    const loadingNav = await loading
      .locator('[data-loading-mobile-nav]')
      .boundingBox();
    const loadingFab = await loading
      .locator('[data-loading-fab]')
      .boundingBox();
    assert.equal(
      await loading.locator('[data-loading-mobile-nav]').isVisible(),
      width < 761,
    );
    assert.equal(
      await loading.locator('[data-loading-week-navigator]').isVisible(),
      width > 760,
    );
    assert.equal(
      await loading.locator('[data-loading-inline-add]').isVisible(),
      width > 760,
      'The mobile loading screen must omit the inline capture footer',
    );
    assert.equal(
      await loading.locator('[data-loading-fab]').isVisible(),
      width < 761,
      'The mobile loading screen keeps its round capture placeholder',
    );
    if (width < 761) {
      assert.deepEqual(
        await loading.locator('[data-loading-nav-item]').allTextContents(),
        ['Someday', 'Week 41', 'Projects', 'Profile'],
      );
      if (theme === 'dark')
        assert.equal(
          await loading.evaluate(
            (element) => element.getAnimations({ subtree: true }).length,
          ),
          0,
          'Reduced motion must disable the loading pulse',
        );
    }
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
      await page.locator('[data-task-id="fixture-task"]').waitFor();
      for (const [label, before, after] of [
        [
          'title',
          loadingTitle,
          await page
            .getByRole('heading', { name: 'Week 41', exact: true })
            .boundingBox(),
        ],
        [
          'header',
          loadingHeader,
          await page.locator('.page-title').locator('..').boundingBox(),
        ],
        [
          'days',
          loadingDays,
          await page.getByRole('tablist', { name: /Week of/ }).boundingBox(),
        ],
        [
          'task heading',
          loadingTaskHeading,
          await page
            .locator('[data-task-id="fixture-task"] > .task-row .task-heading')
            .boundingBox(),
        ],
        ...(width < 761
          ? ([
              [
                'navigation',
                loadingNav,
                await page
                  .getByRole('navigation', { name: 'Mobile navigation' })
                  .boundingBox(),
              ],
              [
                'capture',
                loadingFab,
                await page.locator('.mobile-fab').boundingBox(),
              ],
            ] as const)
          : []),
      ] as const) {
        assert(before && after, `${label} must be measurable`);
        for (const dimension of ['x', 'y', 'width', 'height'] as const)
          assert(
            Math.abs(before[dimension] - after[dimension]) < 2,
            `${label} ${dimension} shifted from ${before[dimension]} to ${after[dimension]} after loading`,
          );
      }
      await page.screenshot({
        path: `outputs/startup-browser/${width}-${theme}-${status}-loaded.png`,
        animations: 'disabled',
      });
      assert.equal(
        await page.evaluate(
          () => (window as unknown as Record<string, unknown>).authFlashed,
        ),
        false,
        'Authenticated startup flashed login',
      );
    } else if (status === 401) {
      const signIn = page.getByRole('button', { name: 'Continue with Google' });
      await signIn.waitFor();
      await signIn.click();
      await page.getByRole('alert').waitFor();
      const signInRequest = signInRequests.at(-1);
      assert(signInRequest, 'Sign-in must call the Google endpoint');
      assert.equal(
        new URL(signInRequest.callbackURL as string, base).pathname,
        '/week',
      );
      const errorCallback = new URL(
        signInRequest.errorCallbackURL as string,
        base,
      );
      assert.equal(errorCallback.pathname, '/week');
      assert.equal(errorCallback.searchParams.get('error'), 'google');
      await page.goto(errorCallback.href, { waitUntil: 'networkidle' });
      await page.getByRole('alert').waitFor();
      assert.match(
        await page.getByRole('alert').innerText(),
        /Could not sign in/,
      );
      await signIn.waitFor();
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
    assert.deepEqual(
      errors,
      [],
      'Startup must not produce hydration or runtime errors',
    );
    console.log(`PASS startup ${width}px ${theme}, session ${status}`);
    await context.close();
  }
} finally {
  await browser.close();
}
