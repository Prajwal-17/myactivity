import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import type { TaskResource } from '@myactivity/shared/domain';

const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});
const base = process.env.BROWSER_BASE_URL!;
const stamp = '2026-10-07T09:00:00Z';
const today = '2026-10-07';
const tomorrow = '2026-10-08';

function task(
  id: string,
  title: string,
  fields: Partial<TaskResource>,
): TaskResource {
  return {
    id,
    title,
    notes: '',
    projectId: null,
    parentId: null,
    date: today,
    dayPart: null,
    time: null,
    end_time: null,
    completedAt: null,
    position: 0,
    createdAt: stamp,
    updatedAt: stamp,
    ...fields,
  };
}

try {
  for (const width of [1280, 390]) {
    const context = await browser.newContext({
      viewport: { width, height: 850 },
      serviceWorkers: 'block',
      hasTouch: width < 760,
      isMobile: width < 760,
    });
    const page = await context.newPage();
    page.setDefaultTimeout(15_000);
    await page.clock.setFixedTime(new Date(stamp));
    const projects = [
      { id: 'work', name: 'Work', color: 'blue', position: 0, archived: false },
    ];
    const tasks = [
      task('earlier', 'Earlier task', { date: '2026-10-06' }),
      task('timed', 'Timed morning task', {
        projectId: 'work',
        dayPart: 'morning',
        time: '09:30',
        end_time: '10:30',
        position: 1024,
      }),
      task('second', 'Second task', { dayPart: 'morning', position: 2048 }),
      task('completed', 'Completed today fixture', {
        completedAt: stamp,
        position: 3072,
      }),
    ];
    const writes: { id: string; payload: Partial<TaskResource> }[] = [];
    await page.route('**/api/**', async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      const method = request.method();
      if (url.pathname === '/api/me')
        return route.fulfill({
          json: { user: { id: 'planner', email: 'planner@example.test' } },
        });
      if (url.pathname === '/api/sync')
        return route.fulfill({
          json: { tasks, projects, notes: [], cursor: 1 },
        });
      if (url.pathname === '/api/tasks' && method === 'POST') {
        const payload: TaskResource = request.postDataJSON();
        tasks.push({ ...payload, createdAt: stamp, updatedAt: stamp });
        writes.push({ id: payload.id, payload });
        return route.fulfill({ json: { task: payload }, status: 201 });
      }
      if (method === 'PATCH' && url.pathname.startsWith('/api/tasks/')) {
        const id = decodeURIComponent(url.pathname.split('/').at(-1)!);
        const payload = request.postDataJSON() as Partial<TaskResource>;
        const row = tasks.find((item) => item.id === id);
        assert(row);
        Object.assign(row, payload);
        writes.push({ id, payload });
        return route.fulfill({ json: { task: row } });
      }
      return route.fulfill({ json: { attachments: [] } });
    });

    await page.goto(base + '/today');
    await page.getByRole('heading', { name: 'Earlier', exact: true }).waitFor();
    await page.getByRole('heading', { name: 'Morning', exact: true }).waitFor();
    await page
      .getByRole('button', { name: 'Task: Timed morning task' })
      .waitFor();
    assert.equal(await page.getByText('9:30 AM', { exact: true }).count(), 0);
    assert.equal(
      await page
        .getByRole('button', { name: 'Task: Completed today fixture' })
        .isVisible(),
      false,
    );
    await page.getByText('Completed (1)', { exact: true }).click();
    await page
      .getByRole('button', { name: 'Task: Completed today fixture' })
      .waitFor();

    await page.goto(base + '/week?date=' + today + '&layout=board');
    await page.waitForURL('**/week?date=' + today);
    const columns = page.locator('[data-week-column]');
    await columns.first().waitFor();
    assert.equal(await columns.count(), 7);
    assert.equal(
      await page.getByRole('button', { name: 'Board view' }).count(),
      0,
    );
    assert.equal(
      await page.getByRole('button', { name: 'List view' }).count(),
      0,
    );

    const firstDay = page.locator(`[data-week-column="${today}"]`);
    await firstDay.getByRole('button', { name: /^Add task for / }).click();
    await page
      .getByRole('textbox', { name: 'Task name' })
      .fill('Added to this day');
    await page.getByLabel('Time of day').selectOption('evening');
    const created = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        response.url().endsWith('/api/tasks'),
    );
    await page
      .getByRole('button', { name: 'Create task', exact: true })
      .click();
    await created;
    const row = tasks.find((item) => item.title === 'Added to this day')!;
    assert.deepEqual(
      [row.date, row.dayPart, row.time],
      [today, 'evening', null],
    );

    await firstDay
      .getByRole('button', { name: 'Options for Added to this day' })
      .click();
    const reordered = page.waitForResponse(
      (response) =>
        response.request().method() === 'PATCH' &&
        response.url().endsWith('/api/tasks/' + row.id),
    );
    await page.getByRole('menuitem', { name: 'Move up' }).click();
    await reordered;
    assert.deepEqual(Object.keys(writes.at(-1)!.payload), ['position']);

    if (width >= 1100) {
      const source = await firstDay
        .getByRole('button', { name: 'Task: Timed morning task' })
        .boundingBox();
      const destination = await page
        .locator(`[data-week-column="${tomorrow}"]`)
        .boundingBox();
      assert(source && destination);
      const moved = page.waitForResponse(
        (response) =>
          response.request().method() === 'PATCH' &&
          response.url().endsWith('/api/tasks/timed'),
      );
      await page.mouse.move(
        source.x + source.width / 2,
        source.y + source.height / 2,
      );
      await page.mouse.down();
      await page.mouse.move(
        destination.x + destination.width / 2,
        destination.y + destination.height / 2,
        { steps: 18 },
      );
      await page.mouse.up();
      await moved;
      assert.deepEqual(writes.at(-1)!.payload, { date: tomorrow });
    }

    await firstDay
      .getByRole('checkbox', { name: 'Complete task: Added to this day' })
      .click();
    const completed = page
      .locator('details')
      .filter({ hasText: 'Completed (' });
    assert.equal(
      await completed
        .getByRole('checkbox', { name: 'Reopen task: Added to this day' })
        .isVisible(),
      false,
    );
    await completed.locator('summary').click();
    await completed
      .getByRole('checkbox', { name: 'Reopen task: Added to this day' })
      .waitFor();
    await context.close();
  }
  console.log(
    'PASS Today and Upcoming lists, day-part capture, completion, and sparse move writes',
  );
} finally {
  await browser.close();
}
