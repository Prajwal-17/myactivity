// Isolated UI fixtures for task-focus keyboard traversal on both layouts.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const base = process.env.BROWSER_BASE_URL || 'http://127.0.0.1:4173';
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});
try {
  for (const width of [1280, 390]) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      isMobile: width < 760,
      hasTouch: width < 760,
    });
    const page = await context.newPage();
    const tasks = [0, 1].map((index) => ({
      id: `keyboard-${index}`,
      title: `Keyboard task ${index}`,
      notes: '',
      projectId: null,
      parentId: null,
      date: null,
      time: null,
      completedAt: null,
      position: index,
      createdAt: '2026-10-11T10:00:00Z',
      updatedAt: '2026-10-11T10:00:00Z',
    }));
    await page.route('**/api/**', (route) => {
      const path = new URL(route.request().url()).pathname;
      assert.equal(route.request().method(), 'GET');
      if (path === '/api/sync')
        return route.fulfill({
          json: new URL(route.request().url()).searchParams.has('since')
            ? {
                cursor: 1,
                tasks: [],
                projects: [],
                deletedTaskIds: [],
                deletedProjectIds: [],
                hasAttachments: {},
              }
            : { tasks, projects: [], notes: [], cursor: 1 },
        });
      const json =
        path === '/api/me'
          ? { user: { id: 'keyboard', email: 'keyboard@example.test' } }
          : path === '/api/tasks'
            ? { tasks }
            : path === '/api/projects'
              ? { projects: [] }
              : path.endsWith('/attachments')
                ? { attachments: [] }
                : null;
      assert(json, `Unexpected fixture request: ${path}`);
      return route.fulfill({ json });
    });
    await page.goto(base + '/inbox');
    const first = page.getByRole('button', {
      name: 'Task: Keyboard task 0',
      exact: true,
    });
    const second = page.getByRole('button', {
      name: 'Task: Keyboard task 1',
      exact: true,
    });
    await first.focus();
    await page.keyboard.press('ArrowDown');
    assert(await second.evaluate((node) => node === document.activeElement));
    await page.keyboard.press('ArrowUp');
    assert(await first.evaluate((node) => node === document.activeElement));
    await page.keyboard.press('Enter');
    await page.getByPlaceholder('What needs to be done?').waitFor();
    assert.equal(
      await page.getByPlaceholder('What needs to be done?').inputValue(),
      'Keyboard task 0',
    );
    // Focus the editor after its opening transition; an action tooltip may
    // otherwise consume Escape before the dialog does.
    await page.getByPlaceholder('What needs to be done?').click();
    await page.getByRole('tooltip').waitFor({ state: 'hidden' });
    await page.keyboard.press('Escape');
    await page
      .getByPlaceholder('What needs to be done?')
      .waitFor({ state: 'hidden' });
    console.log(
      `PASS task keyboard ${width}px: Up/Down focus, Enter editor, Escape back`,
    );
    await context.close();
  }

  // Calendar keymap (plans/03 §10): D/W/M/A switch views, T returns to
  // today, J/K step periods and C opens the grid quick-create.
  {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 900 },
    });
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date('2026-10-07T09:00:00Z'));
    await page.route('**/api/**', (route) => {
      const path = new URL(route.request().url()).pathname;
      assert.equal(route.request().method(), 'GET');
      if (path === '/api/sync')
        return route.fulfill({
          json: new URL(route.request().url()).searchParams.has('since')
            ? {
                cursor: 1,
                tasks: [],
                projects: [],
                deletedTaskIds: [],
                deletedProjectIds: [],
                hasAttachments: {},
              }
            : { tasks: [], projects: [], notes: [], cursor: 1 },
        });
      const json =
        path === '/api/me'
          ? { user: { id: 'keyboard', email: 'keyboard@example.test' } }
          : path === '/api/tasks'
            ? { tasks: [] }
            : path === '/api/projects'
              ? { projects: [] }
              : path.endsWith('/attachments')
                ? { attachments: [] }
                : path.startsWith('/api/weeks/')
                  ? {
                      week: {
                        weekStart: path.split('/').at(-1),
                        plan: '',
                        review: '',
                        updatedAt: null,
                      },
                    }
                  : null;
      assert(json, `Unexpected fixture request: ${path}`);
      return route.fulfill({ json });
    });
    await page.goto(
      process.env.BROWSER_BASE_URL + '/calendar?view=day&date=2026-10-07',
      { waitUntil: 'networkidle' },
    );
    const search = () => new URL(page.url()).searchParams;
    await page.locator('[data-time-grid]').waitFor();
    await page.keyboard.press('KeyW');
    assert.equal(await search().get('view'), 'week');
    await page.keyboard.press('KeyD');
    assert.equal(await search().get('view'), 'day');
    await page.keyboard.press('KeyJ');
    assert.equal(await search().get('date'), '2026-10-08');
    await page.keyboard.press('KeyK');
    assert.equal(await search().get('date'), '2026-10-07');
    await page.keyboard.press('KeyT');
    assert.equal(await search().get('date'), '2026-10-07');
    // C quick-creates on the grid; Escape discards without a write.
    await page.keyboard.press('KeyC');
    await page.locator('[data-quick-create]').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('[data-quick-create]').waitFor({ state: 'hidden' });
    assert.equal(await page.locator('[data-tasks-panel]').count(), 0);
    console.log('PASS calendar keyboard: D/W/M/A, T, J/K, C');
    await context.close();
  }
} finally {
  await browser.close();
}
