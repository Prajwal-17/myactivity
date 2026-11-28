import assert from 'node:assert/strict';
import { chromium, type Locator } from 'playwright';

const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});
const stamp = '2026-10-07T09:00:00Z';
const allDay = (id: string, title: string, date: string) => ({
  id,
  title,
  notes: '',
  projectId: null,
  parentId: null,
  date,
  time: null,
  end_time: null,
  completedAt: null,
  position: 0,
  createdAt: stamp,
  updatedAt: stamp,
});
const task = allDay('all-day-drag', 'Move all-day task', '2026-10-06');
const others = [
  allDay('overflow-a', 'Overflow task A', '2026-10-06'),
  allDay('overflow-b', 'Overflow task B', '2026-10-06'),
  allDay('other-a', 'Other day task A', '2026-10-08'),
  allDay('other-b', 'Other day task B', '2026-10-08'),
  allDay('other-c', 'Other day task C', '2026-10-08'),
];
try {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 850 },
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date(stamp));
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() === 'PATCH' && path === '/api/tasks/all-day-drag') {
      Object.assign(task, request.postDataJSON());
      return route.fulfill({ json: { task } });
    }
    const json =
      path === '/api/me'
        ? { user: { id: 'all-day-test', email: 'all-day@example.test' } }
        : path === '/api/sync'
          ? { cursor: 1, tasks: [task, ...others], projects: [] }
          : path === '/api/projects'
            ? { projects: [] }
            : path.endsWith('/attachments')
              ? { attachments: [] }
              : {};
    return route.fulfill({ json });
  });
  await page.goto(
    `${process.env.BROWSER_BASE_URL}/calendar?view=week&date=2026-10-07`,
    { waitUntil: 'networkidle' },
  );
  await page.locator('[data-all-day-chip="all-day-drag"]').waitFor();

  // Expanding any day opens every day's all-day list at once, and the
  // expanded lists grow in place instead of scrolling inside a region.
  const monday = page.locator('[data-all-day-overflow="2026-10-06"]');
  const wednesday = page.locator('[data-all-day-overflow="2026-10-08"]');
  assert.equal(await monday.getAttribute('aria-expanded'), 'false');
  assert.equal(await wednesday.getAttribute('aria-expanded'), 'false');
  await monday.click();
  assert.equal(await monday.getAttribute('aria-expanded'), 'true');
  assert.equal(await wednesday.getAttribute('aria-expanded'), 'true');
  assert.equal(
    await page
      .locator('[data-all-day-date="2026-10-06"] [data-all-day-chip]')
      .count(),
    3,
  );
  assert.equal(
    await page
      .locator('[data-all-day-date="2026-10-08"] [data-all-day-chip]')
      .count(),
    3,
  );
  assert.equal(
    await page.locator('[data-all-day-row] [role="region"]').count(),
    0,
    'The expanded list must not become a scroll region',
  );
  await page
    .getByRole('button', { name: 'Show fewer all-day tasks on 2026-10-08' })
    .click();
  assert.equal(await monday.getAttribute('aria-expanded'), 'false');
  assert.equal(await wednesday.getAttribute('aria-expanded'), 'false');
  assert.equal(
    await page
      .locator('[data-all-day-date="2026-10-08"] [data-all-day-chip]')
      .count(),
    2,
  );

  async function drag(source: Locator, target: Locator) {
    await target.scrollIntoViewIfNeeded();
    const from = await source.boundingBox();
    const to = await target.boundingBox();
    assert(from && to, 'Drag source and target are visible');
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, {
      steps: 15,
    });
    await page.mouse.up();
  }
  const nextPatch = () =>
    page.waitForResponse(
      (response) =>
        response.request().method() === 'PATCH' &&
        new URL(response.url()).pathname === '/api/tasks/all-day-drag',
    );
  let saved = nextPatch();
  await drag(
    page.getByRole('button', { name: 'Move all-day task', exact: true }),
    page.locator('[data-all-day-date="2026-10-08"]'),
  );
  let patch = (await saved).request().postDataJSON();
  assert.equal(patch.date, '2026-10-08');
  assert.equal(task.time, null);
  await page
    .locator(
      '[data-all-day-date="2026-10-08"] [data-all-day-chip="all-day-drag"]',
    )
    .waitFor();

  saved = nextPatch();
  await drag(
    page.getByRole('button', { name: 'Move all-day task', exact: true }),
    page.locator('[data-week-grid-date="2026-10-07"] [data-slot="600"]'),
  );
  patch = (await saved).request().postDataJSON();
  assert.equal(patch.date, '2026-10-07');
  assert.equal(patch.time, '10:15');
  await page
    .locator(
      '[data-week-grid-date="2026-10-07"] [data-block-id="all-day-drag"]',
    )
    .waitFor();
  await context.close();
} finally {
  await browser.close();
}
