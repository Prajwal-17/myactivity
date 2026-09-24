import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.THREAD_TEST_URL || 'http://localhost:3000';
const today = new Date();
const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
const completedAt = Date.now() - 60_000;
const makeTask = (id, title, done) => ({
  id,
  title,
  notes: '',
  projectId: null,
  done,
  date,
  time: null,
  createdAt: completedAt - 60_000,
  completedAt: done ? completedAt : null,
  subtasks: [],
});
const browser = await chromium.launch({ headless: true });
try {
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    let revision = 0;
    let workspace = {
      projects: [],
      tasks: [
        { ...makeTask('open', 'Plan release', false), status: 'doing' },
        makeTask('done', 'Review notes', true),
      ],
    };
    const page = await browser.newPage({ viewport });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/api/**', async (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path === '/api/me')
        return route.fulfill({
          json: { user: { id: 'owner', email: 'owner@example.com' } },
        });
      if (path === '/api/workspace') {
        if (route.request().method() === 'PUT') {
          const body = route.request().postDataJSON();
          workspace = body.workspace;
          revision += 1;
          return route.fulfill({ json: { revision } });
        }
        return route.fulfill({
          json: {
            workspace,
            revision,
            preferences: { sidebarCollapsed: false, layout: 'board' },
          },
        });
      }
      if (path === '/api/preferences')
        return route.fulfill({ json: { ok: true } });
      return route.continue();
    });
    assert.equal(
      (await page.goto(base, { waitUntil: 'networkidle' }))?.status(),
      200,
    );
    await page.getByText('Plan release').waitFor();
    assert.equal(await page.locator('.kanban-board').count(), 0);
    assert.equal(
      await page.getByRole('button', { name: 'Switch to board' }).count(),
      0,
    );

    await page.locator('.inline-add-trigger').click();
    const composer = page.locator('.task-composer');
    if (process.env.THREAD_CAPTURE_UI)
      await composer.screenshot({
        path: `/tmp/thread-composer-${viewport.width}.png`,
      });
    await composer.getByPlaceholder('Add a task…').fill('Ship update');
    assert.equal(await page.locator('.task-dialog').count(), 0);
    await composer.getByRole('button', { name: 'Add task' }).click();
    await page.getByText('Ship update').waitFor();
    await page
      .getByRole('checkbox', { name: 'Complete task: Plan release' })
      .click();
    await page
      .locator('.completed-toggle')
      .getByText('2', { exact: true })
      .waitFor();
    assert.ok(
      workspace.tasks.find((task) => task.id === 'open').completedAt >
        completedAt,
    );

    await page.locator('.completed-toggle').click();
    assert.equal(
      await page
        .getByRole('textbox', { name: 'Search completed tasks' })
        .count(),
      0,
    );
    await page
      .locator('.completed-in-list .task-row')
      .getByText(/^Completed .*\d{4}.*\d/)
      .first()
      .waitFor();
    await (
      viewport.width < 760
        ? page.locator('.mobile-fab')
        : page.locator('.sidebar-add')
    ).click();
    const quickDialog = page.getByRole('dialog');
    await quickDialog.locator('.task-composer').waitFor();
    assert.ok((await quickDialog.boundingBox()).height < 260);
    await quickDialog.getByRole('button', { name: 'Cancel' }).click();
    const nav =
      viewport.width < 760
        ? page.getByRole('navigation', { name: 'Mobile navigation' })
        : page.getByRole('navigation', { name: 'Task lists' });
    await nav.getByRole('button', { name: /Today/ }).click();
    assert.equal(await page.locator('.kanban-board').count(), 0);
    assert.equal(
      await page.getByRole('button', { name: 'Switch to board' }).count(),
      0,
    );
    await nav.getByRole('button', { name: /Upcoming/ }).click();
    await page.locator('.week-strip').waitFor();
    assert.ok(
      (await page.locator('.upcoming-calendar').boundingBox()).height < 100,
    );
    if (process.env.THREAD_CAPTURE_UI)
      await page
        .locator('.upcoming-calendar')
        .screenshot({ path: `/tmp/thread-upcoming-${viewport.width}.png` });
    await page.locator('.kanban-board').waitFor();
    assert.equal(
      await page.getByText('In progress', { exact: true }).count(),
      0,
    );
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log(
    'Thread workspace: list-only Inbox, compact composer, and completion timestamp passed.',
  );
} finally {
  await browser.close();
}
