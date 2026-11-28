import assert from 'node:assert/strict';
import { chromium, type Locator } from 'playwright';

const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});
const stamp = '2026-10-07T09:00:00Z';
const task = {
  id: 'all-day-drag',
  title: 'Move all-day task',
  notes: '',
  projectId: null,
  parentId: null,
  date: '2026-10-06',
  time: null,
  end_time: null,
  completedAt: null,
  position: 0,
  createdAt: stamp,
  updatedAt: stamp,
};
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
        : path === '/api/tasks'
          ? { tasks: [task] }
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
