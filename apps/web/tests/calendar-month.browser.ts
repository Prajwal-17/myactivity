// Month view behavior suite (plans/05 Phase 5): the 6×7 grid, completable
// chips, the +N overflow popover, day navigation, chip reschedule drag and
// the compact mobile form. Run against pnpm dev. All API traffic is mocked;
// no account data is modified.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});
const stamp = '2026-10-07T09:00:00Z'; // 14:30 in the app's Asia/Kolkata zone
const today = '2026-10-07';

interface FixtureTask {
  id: string;
  title: string;
  notes: string;
  projectId: string | null;
  parentId: string | null;
  date: string | null;
  time: string | null;
  end_time?: string | null;
  completedAt: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
  [key: string]: unknown;
}

try {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
  });
  const page = await context.newPage();
  await page.addInitScript(() => {
    localStorage.setItem(
      'myactivity-hidden-projects:month',
      JSON.stringify(['work']),
    );
  });
  await page.clock.setFixedTime(new Date(stamp));
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const writes: Array<{ method: string; path: string; body: unknown }> = [];
  const tasks: FixtureTask[] = [
    ...Array.from({ length: 5 }, (_, index) => ({
      id: `day-task-${index}`,
      title: `Month task ${index + 1}`,
      notes: '',
      projectId: index % 2 ? 'home' : 'work',
      parentId: null,
      date: today,
      time: index === 0 ? '14:00' : null,
      end_time: null,
      completedAt: null,
      position: index * 1024,
      createdAt: stamp,
      updatedAt: stamp,
    })),
    {
      id: 'someday-task',
      title: 'Undated someday task',
      notes: '',
      projectId: null,
      parentId: null,
      date: null,
      time: null,
      end_time: null,
      completedAt: null,
      position: 8192,
      createdAt: stamp,
      updatedAt: stamp,
    },
  ];
  const findTask = (id: string) =>
    tasks.find((task) => task.id === id) as FixtureTask | undefined;

  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const method = request.method();
    if (!['GET', 'HEAD'].includes(method))
      writes.push({ method, path, body: request.postDataJSON() });
    if (method === 'PATCH' && path.startsWith('/api/tasks/')) {
      const id = decodeURIComponent(path.split('/').at(-1) ?? '');
      const row = findTask(id);
      if (row) Object.assign(row, request.postDataJSON());
      return route.fulfill({ json: { task: row } });
    }
    if (method === 'DELETE' && path.startsWith('/api/tasks/')) {
      const id = decodeURIComponent(path.split('/').at(-1) ?? '');
      return route.fulfill({ json: { ok: findTask(id) !== undefined } });
    }
    const json =
      path === '/api/me'
        ? { user: { id: 'month', email: 'month@example.test' } }
        : path === '/api/sync'
          ? {
              cursor: 1,
              tasks,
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
          : path === '/api/tasks'
            ? { tasks }
            : path.endsWith('/attachments')
              ? { attachments: [] }
              : {};
    return route.fulfill({ json });
  });

  await page.goto(process.env.BROWSER_BASE_URL || 'http://127.0.0.1:3000', {
    waitUntil: 'networkidle',
    timeout: 60000,
  });
  await page.goto(
    process.env.BROWSER_BASE_URL + '/calendar?view=month&date=2026-10-07',
    { waitUntil: 'networkidle' },
  );

  // --- Frame: six Monday-first weeks ---------------------------------------
  const grid = page.locator('[data-month-grid]');
  await grid.waitFor();
  assert.equal(await page.locator('[data-month-day]').count(), 42);
  assert.deepEqual(
    await page.locator('[data-month-week]').allTextContents(),
    ['40', '41', '42', '43', '44', '45'],
    'Week numbers follow the Monday-first calendar, including adjacent months',
  );
  assert.equal(
    await page
      .locator('[data-month-day="2026-10-07"]')
      .evaluate((cell) => getComputedStyle(cell).borderLeftStyle),
    'solid',
    'Day cells have a visible boundary',
  );
  // Monday starts the grid: October 2026 opens on Monday, Sep 28.
  assert.ok(await page.locator('[data-month-day="2026-09-28"]').isVisible());
  assert.ok(
    await page
      .locator('[data-month-grid]')
      .getByText('Mon', { exact: true })
      .first()
      .isVisible(),
  );
  // Today renders as the filled date circle.
  assert.equal(
    await page
      .locator('[data-month-day-number="2026-10-07"] [aria-current="date"]')
      .count(),
    1,
  );

  // --- Chips fit inside the viewport, with the remainder in overflow -------
  await page.locator('[data-month-chip="day-task-0"]').waitFor();
  assert.equal(
    await page
      .getByRole('checkbox', { name: /(?:hide|show) work in calendar views/i })
      .count(),
    0,
    'The sidebar no longer offers project visibility checkboxes',
  );
  const chipCount = await page
    .locator(`[data-month-day="${today}"] [data-month-chip]`)
    .count();
  assert.ok(chipCount >= 3, 'Taller desktop cells show at least three tasks');
  assert.equal(
    await page.locator('[data-month-grid] [data-month-overflow]').textContent(),
    `+${5 - chipCount} more`,
  );
  assert.ok(
    await grid
      .locator('[role="row"]')
      .nth(1)
      .evaluate((node) => node.getBoundingClientRect().height >= 152),
    'Desktop week rows remain tall enough to show multiple tasks',
  );
  const containment = await page
    .locator(`[data-month-day="${today}"]`)
    .evaluate((cell) => {
      const bounds = cell.getBoundingClientRect();
      return Array.from(
        cell.querySelectorAll('[data-month-chip], [data-month-overflow]'),
      ).every((item) => item.getBoundingClientRect().bottom <= bounds.bottom);
    });
  assert.ok(containment, 'Day contents must stay inside their week row');
  await page.setViewportSize({ width: 1280, height: 700 });
  assert.ok(
    (await page
      .locator(`[data-month-day="${today}"] [data-month-chip]`)
      .count()) >= 3,
    'A shorter viewport still shows at least three tasks per day',
  );
  assert.ok(
    await page
      .locator('[data-month-rows]')
      .evaluate((node) => node.scrollHeight > node.clientHeight),
    'The month scrolls when its taller weeks do not fit',
  );
  assert.ok(
    await page.locator(`[data-month-day="${today}"]`).evaluate((cell) => {
      const bounds = cell.getBoundingClientRect();
      return Array.from(
        cell.querySelectorAll('[data-month-chip], [data-month-overflow]'),
      ).every((item) => item.getBoundingClientRect().bottom <= bounds.bottom);
    }),
    'Rows still contain their contents at a shorter viewport',
  );
  await page.setViewportSize({ width: 1280, height: 900 });
  // A timed chip carries its time prefix; all-day chips do not.
  assert.ok(
    await page
      .locator('[data-month-chip="day-task-0"]')
      .getByText('2:00 PM', { exact: true })
      .isVisible(),
  );
  // The someday task never appears in the month grid.
  assert.equal(
    await page.locator('[data-month-chip="someday-task"]').count(),
    0,
  );

  // --- Overflow popover lists the rest of the day ---------------------------
  await page.locator('[data-month-overflow]').click();
  const overflowDialog = page.getByRole('dialog', {
    name: 'All tasks on 2026-10-07',
  });
  await overflowDialog.waitFor();
  assert.ok(
    await overflowDialog.getByText('Month task 5', { exact: true }).isVisible(),
    'The overflow popover lists every task of the day',
  );
  await overflowDialog.getByRole('button', { name: /Month task 5/ }).click();
  await page.getByPlaceholder('What needs to be done?').waitFor();
  await page
    .getByRole('dialog', { name: 'Task details' })
    .getByRole('button', { name: 'Close', exact: true })
    .click();
  await page
    .getByPlaceholder('What needs to be done?')
    .waitFor({ state: 'hidden' });

  // --- Chip completion in place --------------------------------------------
  const completedWrite = page.waitForResponse(
    (response) =>
      response.request().method() === 'PATCH' &&
      response.url().endsWith('/api/tasks/day-task-1'),
  );
  await page
    .getByRole('checkbox', { name: 'Complete task: Month task 2' })
    .click();
  await completedWrite;
  const completeWrite = writes.find(
    (write) =>
      write.method === 'PATCH' && write.path === '/api/tasks/day-task-1',
  );
  assert(completeWrite, 'The chip checkbox must complete the task');
  assert.notEqual(
    (completeWrite.body as Record<string, unknown>).completedAt,
    null,
  );

  // --- Select, open and keyboard-delete a chip ------------------------------
  const chip = page.locator('[data-month-chip="day-task-0"]');
  await chip.click();
  assert.equal(
    await chip.getAttribute('data-month-chip-selected'),
    'true',
    'A click selects the chip',
  );
  await chip.click();
  await page.getByPlaceholder('What needs to be done?').waitFor();
  await page.keyboard.press('Escape');
  await page
    .getByPlaceholder('What needs to be done?')
    .waitFor({ state: 'hidden' });
  await page.locator('[data-month-chip="day-task-1"]').click();
  const deleted = page.waitForResponse(
    (response) =>
      response.request().method() === 'DELETE' &&
      response.url().endsWith('/api/tasks/day-task-1'),
  );
  await page.keyboard.press('Delete');
  await page.getByRole('button', { name: 'Undo' }).waitFor();
  await deleted;
  const deleteWrite = writes.find((write) => write.method === 'DELETE');
  assert.equal(deleteWrite?.path, '/api/tasks/day-task-1');

  // --- Chip drag reschedules by date ---------------------------------------
  const dragChip = await page
    .locator('[data-month-chip="day-task-2"]')
    .boundingBox();
  const target = await page
    .locator('[data-month-day="2026-10-09"]')
    .boundingBox();
  assert(dragChip && target, 'The chip and target day must be measurable');
  const dragged = page.waitForResponse(
    (response) =>
      response.request().method() === 'PATCH' &&
      response.url().endsWith('/api/tasks/day-task-2'),
  );
  await page.mouse.move(dragChip.x + dragChip.width / 2, dragChip.y + 10);
  await page.mouse.down();
  await page.mouse.move(target.x + target.width / 2, target.y + 12, {
    steps: 10,
  });
  await page.mouse.up();
  await dragged;
  const dragWrite = writes.find(
    (write) =>
      write.method === 'PATCH' && write.path === '/api/tasks/day-task-2',
  );
  assert(dragWrite, 'The chip drop must commit the date change');
  assert.deepEqual(
    (dragWrite.body as Record<string, unknown>).date,
    '2026-10-09',
  );
  assert.deepEqual(
    Object.keys(dragWrite.body as Record<string, unknown>).sort(),
    ['date'],
    'A month chip drop only changes the date',
  );

  // --- Day navigation -------------------------------------------------------
  await page.locator('[data-month-day-number="2026-10-15"]').click();
  await page.waitForURL((url) =>
    url.href.includes('/calendar?view=day&date=2026-10-15'),
  );
  await page.locator('[data-time-grid]').waitFor();
  await page.goBack();
  await page.locator('[data-month-grid]').waitFor();

  // A copy: assert.deepEqual's assertion narrows its actual to never[],
  // which would break the mobile section's shared pushes below.
  assert.deepEqual([...errors], []);
  console.log(
    'PASS month view: 6×7 grid, chips, overflow, completion, drag reschedule, day navigation',
  );
  await context.close();

  // --- Mobile: compact dots, tap-through to the day view --------------------
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 900 },
    isMobile: true,
    hasTouch: true,
  });
  const mobilePage = await mobile.newPage();
  await mobilePage.clock.setFixedTime(new Date(stamp));
  mobilePage.on('pageerror', (error) => errors.push(error.message));
  await mobilePage.route('**/api/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    const method = route.request().method();
    if (method === 'PATCH' && path.startsWith('/api/tasks/')) {
      const id = decodeURIComponent(path.split('/').at(-1) ?? '');
      const row = findTask(id);
      if (row) Object.assign(row, route.request().postDataJSON());
      return route.fulfill({ json: { task: row } });
    }
    const json =
      path === '/api/me'
        ? { user: { id: 'month', email: 'month@example.test' } }
        : path === '/api/sync'
          ? {
              cursor: 1,
              tasks,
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
          : path === '/api/tasks'
            ? { tasks }
            : path.endsWith('/attachments')
              ? { attachments: [] }
              : {};
    return route.fulfill({ json });
  });
  await mobilePage.goto(
    process.env.BROWSER_BASE_URL + '/calendar?view=month&date=2026-10-07',
    { waitUntil: 'networkidle' },
  );
  await mobilePage.locator('[data-month-grid]').waitFor();
  assert.equal(
    await mobilePage.locator('[data-month-chip]').count(),
    0,
    'Mobile month cells compact to dots',
  );
  const dotCount = await mobilePage
    .locator(
      `[data-month-day="${today}"] .rounded-full:not([data-month-day-number])`,
    )
    .count();
  assert.ok(dotCount > 0, 'Days with tasks show project dots');
  await mobilePage.locator('[data-month-day-number="2026-10-15"]').click();
  await mobilePage.waitForURL((url) =>
    url.href.includes('/calendar?view=day&date=2026-10-15'),
  );
  assert.deepEqual(errors, []);
  console.log('PASS mobile month: compact dots and tap-to-day');
  await mobile.close();
} finally {
  await browser.close();
}
