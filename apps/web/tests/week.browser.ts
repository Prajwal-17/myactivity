// Week view = "Next 7 days" card columns (plans/05 Phase 4): per-column Add
// Task, cross-column date moves, same-column reordering, completion and the
// weekly notes entry point. Run against pnpm dev. All API traffic is mocked;
// no account data is modified.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { checkPalette } from './visual-checks.browser.ts';

const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});
const stamp = '2026-10-07T09:00:00Z';

interface WeekTask {
  id: string;
  title: string;
  notes: string;
  projectId: string | null;
  parentId: string | null;
  date: string | null;
  time: string | null;
  completedAt: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
  [key: string]: unknown;
}

try {
  await mkdir('outputs/week-browser', { recursive: true });
  for (const width of [1280, 390]) {
    const context = await browser.newContext({
      viewport: { width, height: 850 },
      serviceWorkers: 'block',
      hasTouch: width < 760,
    });
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date(stamp));
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const writes: Array<{ method: string; path: string; body: unknown }> = [];
    const weeklyNotes: Record<string, { plan: string; review: string }> = {};
    const tasks: WeekTask[] = Array.from({ length: 14 }, (_, i) => ({
      id: `task-${i}`,
      title: `Week task ${i + 1}`,
      notes: i === 2 ? 'Has notes' : '',
      projectId: i % 2 ? 'home' : 'work',
      parentId: null,
      date: `2026-10-${String(5 + (i % 7)).padStart(2, '0')}`,
      time: i === 0 ? '09:30' : null,
      completedAt: i === 13 ? stamp : null,
      position: i * 1024,
      createdAt: stamp,
      updatedAt: stamp,
    }));
    tasks.push({
      ...tasks[2],
      id: 'today-completed',
      title: 'Completed today fixture',
      completedAt: stamp,
      position: 20000,
    });
    tasks.push({
      ...tasks[2],
      id: 'today-timed',
      title: 'Timed today fixture',
      time: '14:30',
      position: 21000,
    });
    await page.route('**/api/**', async (route) => {
      const req = route.request();
      const path = new URL(req.url()).pathname;
      if (!['GET', 'HEAD'].includes(req.method()))
        writes.push({
          method: req.method(),
          path,
          body: req.postDataJSON() as Record<string, unknown>,
        });
      if (req.method() === 'PATCH' && path.startsWith('/api/tasks/')) {
        const row = tasks.find(
          (task) =>
            task.id === decodeURIComponent(path.split('/').at(-1) ?? ''),
        );
        if (row) Object.assign(row, req.postDataJSON());
      }
      if (req.method() === 'POST' && path === '/api/tasks')
        tasks.push({
          ...(req.postDataJSON() as WeekTask),
          createdAt: stamp,
          updatedAt: stamp,
        });
      if (path.startsWith('/api/weeks/')) {
        const key = path.split('/').at(-1) ?? '';
        const note = (weeklyNotes[key] ??= {
          weekStart: key,
          plan: '',
          review: '',
          updatedAt: null,
        } as unknown as { plan: string; review: string });
        if (req.method() === 'PATCH') Object.assign(note, req.postDataJSON());
        return route.fulfill({ json: { weeklyNote: note } });
      }
      const json =
        path === '/api/me'
          ? { user: { id: 'fixture', email: 'fixture@example.test' } }
          : path === '/api/projects'
            ? {
                projects: [
                  {
                    id: 'work',
                    name: 'Work',
                    color: 'blue',
                    archived: false,
                    position: 0,
                    createdAt: stamp,
                    updatedAt: stamp,
                  },
                  {
                    id: 'home',
                    name: 'Home',
                    color: 'green',
                    archived: false,
                    position: 1024,
                    createdAt: stamp,
                    updatedAt: stamp,
                  },
                ],
              }
            : path === '/api/tasks' && req.method() === 'GET'
              ? { tasks }
              : path.endsWith('/attachments')
                ? { attachments: [] }
                : {};
      await route.fulfill({ json });
    });
    await page.goto(process.env.BROWSER_BASE_URL || 'http://127.0.0.1:3000', {
      waitUntil: 'networkidle',
      timeout: 60000,
    });
    await page.goto(
      process.env.BROWSER_BASE_URL + '/calendar?view=week&date=2026-10-07',
      { waitUntil: 'networkidle' },
    );

    await page.goto(process.env.BROWSER_BASE_URL + '/today', {
      waitUntil: 'networkidle',
    });
    await page.getByRole('heading', { name: 'Today', exact: true }).waitFor();
    assert.equal(
      await page.locator('[data-task-id="today-completed"]').count(),
      0,
    );
    const todayTask = page.locator('[data-task-id="today-timed"]');
    await todayTask.waitFor();
    assert.ok(
      await todayTask.getByText('2:30 PM', { exact: true }).isVisible(),
    );
    assert.equal(await todayTask.getByText(/7 Wed/).count(), 0);
    await todayTask.hover();
    assert.equal(await todayTask.locator('.task-actions').count(), 0);
    assert.ok(
      await todayTask.getByText('2:30 PM', { exact: true }).isVisible(),
    );
    assert.equal(
      await page.locator('[data-time-grid], [data-week-time-grid]').count(),
      0,
    );
    await page.goto(
      process.env.BROWSER_BASE_URL + '/calendar?view=agenda&date=2026-10-07',
      { waitUntil: 'networkidle' },
    );
    assert.ok(
      await page.locator('[data-task-id="today-completed"]').isVisible(),
    );
    await page.goto(
      process.env.BROWSER_BASE_URL + '/calendar?view=week&date=2026-10-07',
      { waitUntil: 'networkidle' },
    );
    await page.locator('[data-week-time-grid]').waitFor();
    assert.equal(await page.locator('[data-week-grid-date]').count(), 7);
    assert.equal(
      await page
        .locator('[data-week-grid-date="2026-10-05"] [data-block-id="task-0"]')
        .count(),
      1,
    );
    assert.equal(await page.locator('[data-all-day-chip="task-1"]').count(), 1);
    await page
      .locator('[data-week-grid-date="2026-10-07"] [data-slot="600"]')
      .click();
    await page.locator('[data-quick-create]').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('[data-quick-create]').waitFor({ state: 'hidden' });
    await page.goto(process.env.BROWSER_BASE_URL + '/week?date=2026-10-07', {
      waitUntil: 'networkidle',
    });
    const columns = page.locator('[data-week-column]');
    await columns.first().waitFor();
    assert.equal(await columns.count(), 7, 'Seven day-card columns');
    const todayColumn = page.locator('[data-week-column="2026-10-07"]');
    assert.ok(
      await todayColumn
        .getByRole('button', { name: /Today · Wednesday/ })
        .isVisible(),
    );
    // Column header opens the Day view for that date.
    await page.locator('[data-week-column-header="2026-10-09"]').click();
    await page.locator('[data-time-grid]').waitFor();
    assert.equal(
      new URL(page.url()).searchParams.get('date'),
      '2026-10-09',
      'A column header must open that day',
    );
    await page.goto(process.env.BROWSER_BASE_URL + '/week?date=2026-10-07', {
      waitUntil: 'networkidle',
    });
    await columns.first().waitFor();
    assert.equal(writes.length, 0, 'Navigation must not write task data');

    // Time chips render on timed cards; counts in the headers.
    assert.ok(
      await page
        .locator('[data-week-column="2026-10-05"]')
        .getByText('9:30 AM', { exact: true })
        .isVisible(),
    );

    // Per-column Add Task input creates a task due that date.
    const composer = todayColumn.locator('[data-week-column-composer] input');
    await composer.fill('Capture from column');
    const added = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.request().url()).pathname === '/api/tasks',
    );
    await composer.press('Enter');
    await added;
    const addWrite = writes
      .filter((write) => write.path === '/api/tasks')
      .at(-1);
    assert.deepEqual(
      (addWrite!.body as Record<string, unknown>).date,
      '2026-10-07',
    );
    assert.ok(
      (await composer.inputValue()) === '',
      'The input clears after save',
    );

    // Cross-column drag: a date-only write that keeps time and project.
    async function dragCard(taskId: string, targetDate: string) {
      const source = await page
        .locator(`[data-week-card="${taskId}"]`)
        .boundingBox();
      const target = await page
        .locator(`[data-week-column="${targetDate}"]`)
        .evaluate((node) => {
          const rect = node.getBoundingClientRect();
          return {
            x: rect.left + rect.width / 2,
            y: rect.top + Math.min(rect.height * 0.4, 180),
          };
        });
      assert(source, 'The drag handle must be measurable');
      await page.mouse.move(
        source.x + source.width / 2,
        source.y + source.height / 2,
      );
      await page.mouse.down();
      await page.mouse.move(target.x, target.y, { steps: 14 });
      await page.mouse.up();
      await page.waitForTimeout(200);
    }
    await dragCard('task-1', '2026-10-07');
    const moveWrite = writes.find(
      (write) => write.method === 'PATCH' && write.path === '/api/tasks/task-1',
    );
    assert(moveWrite, 'A cross-column drop must save a date change');
    assert.deepEqual(
      Object.keys(moveWrite.body as Record<string, unknown>).sort(),
      ['date'],
      'Cross-column moves change the date only',
    );
    assert.deepEqual(
      (moveWrite.body as Record<string, unknown>).date,
      '2026-10-07',
    );

    // Same-column reorder: position-only write.
    const column = page.locator('[data-week-column="2026-10-07"]');
    const firstHandle = await column
      .locator('[data-week-card]')
      .first()
      .boundingBox();
    const lastCard = await column
      .locator('[data-week-card]')
      .last()
      .boundingBox();
    assert(firstHandle && lastCard, 'Reorder sources must be measurable');
    await page.mouse.move(
      firstHandle.x + firstHandle.width / 2,
      firstHandle.y + firstHandle.height / 2,
    );
    await page.mouse.down();
    await page.mouse.move(
      lastCard.x + lastCard.width / 2,
      lastCard.y + lastCard.height - 4,
      { steps: 10 },
    );
    await page.mouse.up();
    await page.waitForTimeout(200);
    const reorderWrite = writes
      .filter(
        (write) =>
          write.method === 'PATCH' && write.path.startsWith('/api/tasks/'),
      )
      .at(-1);
    assert(reorderWrite, 'A same-column drop must save an order change');
    assert.deepEqual(
      Object.keys(reorderWrite.body as Record<string, unknown>).sort(),
      ['position'],
      'Same-column reorders change position only',
    );

    // Hide-completed toggle: completed cards leave the column when hidden.
    assert.equal(
      await page.locator('[data-week-card]').count(),
      tasks.filter((task) => task.date).length,
    );
    await page.getByRole('button', { name: 'Hide completed tasks' }).click();
    assert.equal(
      await page.locator('[data-week-card="task-14"]').count(),
      0,
      'Completed cards hide with the toggle',
    );
    await page.getByRole('button', { name: 'Show completed tasks' }).click();

    // Weekly notes stay reachable from the week toolbar.
    await page
      .getByRole('button', { name: 'Weekly plan', exact: true })
      .click();
    await page.getByRole('dialog', { name: /Weekly plan ·/ }).waitFor();
    await page.keyboard.press('Escape');

    // Keyboard: W/D/T still drive the calendar from the week view.
    await page.keyboard.press('KeyD');
    await page.locator('[data-time-grid]').waitFor();
    await page.keyboard.press('KeyW');
    await columns.first().waitFor();

    for (const theme of ['light', 'dark']) {
      await page.evaluate((theme) => {
        localStorage.setItem('myactivity-theme', theme);
        window.dispatchEvent(new Event('myactivity-theme-change'));
      }, theme);
      await page.waitForTimeout(200);
      await checkPalette(page);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({
        animations: 'disabled',
        path: `outputs/week-browser/${width}-${theme}-columns.png`,
      });
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
        'The week columns must not overflow the page',
      );
    }
    assert.deepEqual(errors, []);
    console.log(`PASS week columns at ${width}px`);
    await context.close();
  }
} finally {
  await browser.close();
}
