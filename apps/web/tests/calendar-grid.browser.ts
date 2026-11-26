// Day-grid behavior suite (plans/05 Phase 4): create by click/span, move,
// resize, drop from the Tasks panel, all-day drops, now-line presence and
// grid keyboard. Run against pnpm dev. All API traffic is mocked; no account
// data is modified.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});
const stamp = '2026-10-07T09:00:00Z'; // 14:30 in the app's Asia/Kolkata zone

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
  await page.clock.setFixedTime(new Date(stamp));
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const writes: Array<{ method: string; path: string; body: unknown }> = [];
  const tasks: FixtureTask[] = [
    {
      id: 'gym',
      title: 'Gym',
      notes: '',
      projectId: 'work',
      parentId: null,
      date: '2026-10-07',
      time: '09:00',
      end_time: null,
      completedAt: null,
      position: 0,
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: 'deep-work',
      title: 'Deep work',
      notes: '',
      projectId: 'work',
      parentId: null,
      date: '2026-10-07',
      time: '10:00',
      end_time: '11:00',
      completedAt: null,
      position: 1024,
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: 'read',
      title: 'Read the article',
      notes: '',
      projectId: 'home',
      parentId: null,
      date: '2026-10-07',
      time: null,
      end_time: null,
      completedAt: null,
      position: 2048,
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: 'plan-sprint',
      title: 'Plan the sprint',
      notes: '',
      projectId: null,
      parentId: null,
      date: null,
      time: null,
      end_time: null,
      completedAt: null,
      position: 3072,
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
    if (method === 'POST' && path === '/api/tasks') {
      const body = request.postDataJSON() as FixtureTask;
      tasks.push({
        ...body,
        end_time: body.end_time ?? null,
        createdAt: stamp,
        updatedAt: stamp,
      });
      return route.fulfill({ status: 201, json: { task: body } });
    }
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
        ? { user: { id: 'grid', email: 'grid@example.test' } }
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
    process.env.BROWSER_BASE_URL + '/calendar?view=day&date=2026-10-07',
    { waitUntil: 'networkidle' },
  );

  // --- Frame ---------------------------------------------------------------
  const grid = page.locator('[data-time-grid]');
  await grid.waitFor();
  assert.equal(await page.locator('[data-time-grid]').count(), 1);
  // Today greeting is present; the date appears only in the toolbar.
  assert.ok(await page.locator('[data-today-header]').isVisible());
  assert.equal(await page.locator('[data-date-card]').count(), 0);
  assert.ok(
    await page
      .getByRole('heading', { name: 'Wednesday, October 7' })
      .isVisible(),
  );
  assert.equal(
    await page.getByText('Good afternoon', { exact: false }).count(),
    1,
  );
  // The gutter labels hours; the now-line sits on today only.
  assert.ok(
    await page.locator('[data-time-grid] [data-slot]').first().isVisible(),
  );
  assert.equal(await page.locator('[data-now-line]').count(), 1);
  // Blocks render for the two timed tasks; an all-day chip for the untimed one.
  await page.locator('[data-block-id="gym"]').waitFor();
  await page.locator('[data-block-id="deep-work"]').waitFor();
  assert.equal(await page.locator('[data-all-day-chip="read"]').count(), 1);
  const gymTop = await page
    .locator('[data-block-id="gym"]')
    .evaluate((node) => node.getBoundingClientRect().top);
  const nineSlotTop = await page
    .locator('[data-slot="540"]')
    .evaluate((node) => node.getBoundingClientRect().top);
  assert.ok(
    Math.abs(gymTop - nineSlotTop) < 2,
    'A 9:00 block must align with the 9:00 slot line',
  );

  // --- Click create --------------------------------------------------------
  await page.locator('[data-slot="780"]').click(); // 13:00
  await page.locator('[data-quick-create]').waitFor();
  await page
    .locator('[data-quick-create] [data-quick-create-title]')
    .fill('Review the plan');
  assert.equal(
    await page
      .locator('[data-quick-create]')
      .getByText('1:00 PM', { exact: true })
      .count(),
    1,
    'The popover pre-fills the clicked slot time',
  );
  const created = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      new URL(response.request().url()).pathname === '/api/tasks',
  );
  await page.keyboard.press('Enter');
  await created;
  const createdWrite = writes.find(
    (write) => write.method === 'POST' && write.path === '/api/tasks',
  );
  assert(createdWrite, 'Enter must save the quick create');
  assert.deepEqual(
    (createdWrite.body as Record<string, unknown>).date,
    '2026-10-07',
  );
  assert.deepEqual(
    (createdWrite.body as Record<string, unknown>).time,
    '13:00',
  );
  assert.deepEqual(
    (createdWrite.body as Record<string, unknown>).end_time,
    '13:30',
    'Click creates default to a 30-minute end',
  );
  await page.locator('[data-block-title="Review the plan"]').waitFor();

  // --- Drag-span create ----------------------------------------------------
  const spanStart = await page
    .locator('[data-slot="900"]') // 15:00
    .evaluate((node) => node.getBoundingClientRect());
  await page.mouse.move(spanStart.x + spanStart.width / 2, spanStart.y + 4);
  await page.mouse.down();
  await page.mouse.move(
    spanStart.x + spanStart.width / 2,
    spanStart.y + 2 * 56, // two hours down
    { steps: 6 },
  );
  assert.equal(await page.locator('[data-span-preview]').count(), 1);
  await page.mouse.up();
  await page.locator('[data-quick-create]').waitFor();
  assert.equal(
    await page
      .locator('[data-quick-create]')
      .getByText('3:00 PM – 5:00 PM')
      .count(),
    1,
    'The span tooltip time pair prefills the popover',
  );
  const spanCreated = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      new URL(response.request().url()).pathname === '/api/tasks',
  );
  await page
    .locator('[data-quick-create] [data-quick-create-title]')
    .fill('Focus block');
  await page.keyboard.press('Enter');
  await spanCreated;
  const spanWrite = writes
    .filter((write) => write.method === 'POST' && write.path === '/api/tasks')
    .at(-1);
  assert.deepEqual((spanWrite!.body as Record<string, unknown>).time, '15:00');
  assert.deepEqual(
    (spanWrite!.body as Record<string, unknown>).end_time,
    '17:00',
  );

  // --- Select, open, delete with undo --------------------------------------
  const block = page.locator('[data-block-id="gym"]');
  await block.click();
  assert.equal(await block.getAttribute('aria-selected'), 'true');
  await block.click(); // second click opens the editor
  await page.getByPlaceholder('What needs to be done?').waitFor();
  await page.keyboard.press('Escape');
  await page
    .getByPlaceholder('What needs to be done?')
    .waitFor({ state: 'hidden' });
  await block.click();
  await block.press('Enter');
  await page.getByPlaceholder('What needs to be done?').waitFor();
  await page.keyboard.press('Escape');
  await page
    .getByPlaceholder('What needs to be done?')
    .waitFor({ state: 'hidden' });
  await block.click();
  await block.press('Delete');
  await page.getByRole('button', { name: 'Undo' }).waitFor();
  const deleteWrite = writes.find((write) => write.method === 'DELETE');
  assert.equal(deleteWrite?.path, '/api/tasks/gym');

  // --- Move a block --------------------------------------------------------
  const movedBox = await page
    .locator('[data-block-id="deep-work"]')
    .boundingBox();
  const moveTarget = await page
    .locator('[data-slot="1080"]') // 18:00
    .evaluate((node) => node.getBoundingClientRect());
  assert(movedBox, 'The block must be measurable before its move');
  await page.mouse.move(movedBox.x + movedBox.width / 2, movedBox.y + 8);
  await page.mouse.down();
  await page.mouse.move(moveTarget.x + moveTarget.width / 2, moveTarget.y + 8, {
    steps: 10,
  });
  await page.mouse.up();
  const moveWrite = writes.find(
    (write) =>
      write.method === 'PATCH' && write.path === '/api/tasks/deep-work',
  );
  assert(moveWrite, 'Dropping a moved block must save its new time');
  assert.deepEqual((moveWrite.body as Record<string, unknown>).time, '18:00');
  assert.deepEqual(
    (moveWrite.body as Record<string, unknown>).end_time,
    '19:00',
    'A stored span moves with its block',
  );

  // --- Resize a block ------------------------------------------------------
  const resizedBox = await page
    .locator('[data-block-id="deep-work"]')
    .boundingBox();
  assert(resizedBox, 'The block must be measurable before its resize');
  await page.mouse.move(
    resizedBox.x + resizedBox.width / 2,
    resizedBox.y + resizedBox.height - 3,
  );
  await page.mouse.down();
  await page.mouse.move(
    resizedBox.x + resizedBox.width / 2,
    resizedBox.y + resizedBox.height + 28, // +30 minutes
    { steps: 4 },
  );
  await page.mouse.up();
  const resizeWrite = writes
    .filter(
      (write) =>
        write.method === 'PATCH' && write.path === '/api/tasks/deep-work',
    )
    .at(-1);
  assert.deepEqual(
    (resizeWrite!.body as Record<string, unknown>).end_time,
    '19:30',
  );

  // --- Tasks panel: someday drop onto the all-day row ----------------------
  await page.getByRole('button', { name: 'Open Tasks panel' }).click();
  await page.locator('[data-tasks-panel]').waitFor();
  assert.ok(
    await page
      .locator('[data-tasks-panel]')
      .getByText('Without time', { exact: true })
      .isVisible(),
  );
  assert.ok(
    await page
      .locator('[data-tasks-panel]')
      .getByText('Plan the sprint', { exact: true })
      .isVisible(),
  );
  const panelRow = await page
    .locator('[data-panel-task="plan-sprint"]')
    .boundingBox();
  const allDay = await page.locator('[data-all-day-row]').boundingBox();
  assert(panelRow && allDay, 'The panel row and all-day row must be visible');
  await page.mouse.move(
    panelRow.x + panelRow.width / 2,
    panelRow.y + panelRow.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    allDay.x + allDay.width / 2,
    allDay.y + allDay.height / 2,
    { steps: 10 },
  );
  await page.mouse.up();
  const allDayWrite = writes.find(
    (write) =>
      write.method === 'PATCH' && write.path === '/api/tasks/plan-sprint',
  );
  assert(allDayWrite, 'The all-day drop must save a date-only change');
  assert.deepEqual(
    (allDayWrite.body as Record<string, unknown>).date,
    '2026-10-07',
  );
  assert.deepEqual(
    Object.keys(allDayWrite.body as Record<string, unknown>).sort(),
    ['date'],
    'An all-day drop must not touch other fields',
  );

  // --- Tasks panel: drop onto the grid schedules date + time ---------------
  const gridTarget = await page
    .locator('[data-slot="840"]') // 14:00
    .evaluate((node) => node.getBoundingClientRect());
  const panelAgain = await page
    .locator('[data-panel-task="plan-sprint"]')
    .boundingBox();
  assert(panelAgain, 'The scheduled row stays in the panel as a dated stub');
  await page.mouse.move(
    panelAgain.x + panelAgain.width / 2,
    panelAgain.y + panelAgain.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(gridTarget.x + 40, gridTarget.y + 8, { steps: 12 });
  await page.mouse.up();
  const scheduleWrite = writes
    .filter(
      (write) =>
        write.method === 'PATCH' && write.path === '/api/tasks/plan-sprint',
    )
    .at(-1);
  assert(scheduleWrite, 'Dropping from the panel must schedule the task');
  assert.deepEqual(
    (scheduleWrite.body as Record<string, unknown>).time,
    '14:00',
  );
  assert.deepEqual(
    (scheduleWrite.body as Record<string, unknown>).end_time,
    '14:30',
    'Panel drops gain the default 30-minute end',
  );

  // --- Grid keyboard -------------------------------------------------------
  await page.locator('[data-slot="900"]').focus();
  await page.keyboard.press('ArrowDown');
  assert.equal(
    await page.evaluate(() =>
      document.activeElement?.getAttribute('data-slot'),
    ),
    '930',
  );
  await page.keyboard.press('ArrowUp');
  assert.equal(
    await page.evaluate(() =>
      document.activeElement?.getAttribute('data-slot'),
    ),
    '900',
  );
  await page.keyboard.press('KeyC');
  await page.locator('[data-quick-create]').waitFor();
  assert.equal(
    await page
      .locator('[data-quick-create]')
      .getByText('3:00 PM', { exact: true })
      .count(),
    1,
    'C quick-creates at the selected slot',
  );
  await page.keyboard.press('Escape');
  await page.locator('[data-quick-create]').waitFor({ state: 'hidden' });

  // --- Add task bar --------------------------------------------------------
  await page.locator('[data-add-task-bar] input').fill('Evening review');
  const barCreated = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      new URL(response.request().url()).pathname === '/api/tasks',
  );
  await page.keyboard.press('Enter');
  await barCreated;
  const barWrite = writes
    .filter((write) => write.method === 'POST' && write.path === '/api/tasks')
    .at(-1);
  assert.deepEqual(
    (barWrite!.body as Record<string, unknown>).date,
    '2026-10-07',
  );

  assert.deepEqual(errors, []);
  console.log('PASS day grid: frame, create, span, move, resize, panel, keys');
  await context.close();
} finally {
  await browser.close();
}
