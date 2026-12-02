// Agenda view behavior suite (plans/05 Phase 5): grouped day headers, quiet
// empty days, windowed forward loading and in-place completion. Run against
// pnpm dev. All API traffic is mocked; no account data is modified.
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
      id: 'today-am',
      title: 'Today morning task',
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
      id: 'today-pm',
      title: 'Today afternoon task',
      notes: '',
      projectId: null,
      parentId: null,
      date: '2026-10-07',
      time: null,
      end_time: null,
      completedAt: null,
      position: 1024,
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: 'tomorrow',
      title: 'Tomorrow task',
      notes: '',
      projectId: 'home',
      parentId: null,
      date: '2026-10-08',
      time: '18:30',
      end_time: null,
      completedAt: null,
      position: 0,
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: 'next-month',
      title: 'Next month task',
      notes: '',
      projectId: null,
      parentId: null,
      date: '2026-11-03',
      time: null,
      end_time: null,
      completedAt: null,
      position: 0,
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: 'beyond-window',
      title: 'Far future task',
      notes: '',
      projectId: null,
      parentId: null,
      date: '2026-12-25',
      time: null,
      end_time: null,
      completedAt: null,
      position: 0,
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: 'undated',
      title: 'Undated someday task',
      notes: '',
      projectId: null,
      parentId: null,
      date: null,
      time: null,
      end_time: null,
      completedAt: null,
      position: 4096,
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
    const json =
      path === '/api/me'
        ? { user: { id: 'agenda', email: 'agenda@example.test' } }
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
    process.env.BROWSER_BASE_URL + '/calendar?view=agenda&date=2026-10-07',
    { waitUntil: 'networkidle' },
  );

  // --- Grouped headers ------------------------------------------------------
  const view = page.locator('[data-agenda-view]');
  await view.waitFor();
  const todayHeader = page.locator('[data-agenda-header="2026-10-07"]');
  await todayHeader.waitFor();
  assert.match(
    await todayHeader.innerText(),
    /Today · October 7/,
    'The start date groups as Today',
  );
  assert.match(
    await page.locator('[data-agenda-header="2026-10-08"]').innerText(),
    /Tomorrow · October 8/,
  );
  // Tasks sit under their own day group; the undated task stays out.
  assert.equal(
    await page.locator('[data-agenda-day="2026-10-07"] [data-task-id]').count(),
    2,
  );
  assert.equal(
    await page.locator('[data-task-id="undated"]').count(),
    0,
    'Undated tasks never render in the agenda',
  );
  // An empty day shows its quiet row.
  assert.ok(
    await page
      .locator('[data-agenda-day="2026-10-09"]')
      .getByText('Nothing planned', { exact: true })
      .isVisible(),
  );

  // --- Rows carry the time chip without the date chip -----------------------
  assert.ok(
    await page
      .locator('[data-task-id="today-am"]')
      .getByText('9:00 AM', { exact: true })
      .filter({ visible: true })
      .isVisible(),
  );
  assert.equal(
    await page
      .locator('[data-task-id="today-am"]')
      .getByText('Oct', { exact: true })
      .count(),
    0,
    'A grouped agenda row never repeats the date',
  );

  // --- Completion in place --------------------------------------------------
  const completedWrite = page.waitForResponse(
    (response) =>
      response.request().method() === 'PATCH' &&
      response.url().endsWith('/api/tasks/today-am'),
  );
  await page
    .getByRole('checkbox', { name: 'Complete task: Today morning task' })
    .click();
  await completedWrite;
  const completeWrite = writes.find(
    (write) => write.method === 'PATCH' && write.path === '/api/tasks/today-am',
  );
  assert(completeWrite, 'The agenda checkbox must complete the task');
  assert.notEqual(
    (completeWrite.body as Record<string, unknown>).completedAt,
    null,
  );

  // --- Windowed loading -----------------------------------------------------
  assert.equal(
    await page.locator('[data-agenda-day="2026-11-03"]').count(),
    1,
    'The first 30-day window reaches next month',
  );
  assert.equal(
    await page.locator('[data-agenda-day="2026-12-25"]').count(),
    0,
    'Days past the window stay out until loaded',
  );
  // The window grows two weeks per load; walk it to the far-future day.
  for (let i = 0; i < 6; i++) {
    if (await page.locator('[data-agenda-day="2026-12-25"]').count()) break;
    await page.locator('[data-agenda-more]').click();
  }
  await page.locator('[data-agenda-day="2026-12-25"]').waitFor();
  assert.ok(
    await page
      .locator('[data-agenda-day="2026-12-25"]')
      .getByText('Far future task', { exact: true })
      .isVisible(),
  );

  // --- Stepping keeps the grouped list anchored -----------------------------
  await page.locator('[data-view-toolbar] [aria-label="Next period"]').click();
  await page.waitForURL((url) =>
    url.href.includes('/calendar?view=agenda&date=2026-11-06'),
  );
  assert.match(
    await page.locator('[data-agenda-header="2026-11-06"]').innerText(),
    /Friday · November 6/,
    'A stepped start date regroups the list from the new anchor',
  );

  assert.deepEqual(errors, []);
  console.log(
    'PASS agenda view: grouped headers, empty days, completion, windowed loading, stepping',
  );
  await context.close();
} finally {
  await browser.close();
}
