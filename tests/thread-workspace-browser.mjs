import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.THREAD_TEST_URL || 'http://localhost:3000';
const today = new Date();
const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
const tomorrowDate = new Date(today);
tomorrowDate.setDate(tomorrowDate.getDate() + 1);
const tomorrow = `${tomorrowDate.getFullYear()}-${String(tomorrowDate.getMonth() + 1).padStart(2, '0')}-${String(tomorrowDate.getDate()).padStart(2, '0')}`;
const dayAfterTomorrowDate = new Date(tomorrowDate);
dayAfterTomorrowDate.setDate(dayAfterTomorrowDate.getDate() + 1);
const dayAfterTomorrow = `${dayAfterTomorrowDate.getFullYear()}-${String(dayAfterTomorrowDate.getMonth() + 1).padStart(2, '0')}-${String(dayAfterTomorrowDate.getDate()).padStart(2, '0')}`;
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
        makeTask('scheduled', 'Schedule sprint', false),
        { ...makeTask('tomorrow', 'Tomorrow task', false), date: tomorrow },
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
      if (path === '/api/auth/sign-out')
        return route.fulfill({ json: { success: true } });
      return route.continue();
    });
    assert.equal(
      (await page.goto(base, { waitUntil: 'networkidle' }))?.status(),
      200,
    );
    await page.getByText('Plan release').waitFor();
    if (viewport.width < 760) {
      await page.getByRole('heading', { name: 'Upcoming' }).waitFor();
      await page.locator('.upcoming-board').waitFor();
      await page
        .getByRole('navigation', { name: 'Mobile navigation' })
        .getByRole('button', { name: /Inbox/ })
        .click();
    }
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
    const upcoming = page.locator('.upcoming-board');
    await upcoming.waitFor();
    assert.equal(await upcoming.locator('.upcoming-column').count(), 7);
    assert.equal(
      await page.getByRole('button', { name: 'Switch to list' }).count(),
      0,
    );
    assert.equal(
      await upcoming.getByRole('heading', { name: /To do|Done/ }).count(),
      0,
    );
    assert.equal(await upcoming.getByText('Schedule sprint').count(), 1);
    assert.equal(await upcoming.getByText('Tomorrow task').count(), 1);
    assert.equal(await upcoming.getByText('Review notes').count(), 0);
    const tomorrowColumn = upcoming.locator('.upcoming-column').nth(1);
    await tomorrowColumn.getByRole('button', { name: /Add task for/ }).click();
    const dateComposer = tomorrowColumn.locator('.task-composer');
    await dateComposer.getByPlaceholder('Add a task…').fill('Prepare tomorrow');
    await dateComposer.getByRole('button', { name: 'Add task' }).click();
    await tomorrowColumn.getByText('Prepare tomorrow').waitFor();
    assert.equal(
      workspace.tasks.find((task) => task.title === 'Prepare tomorrow').date,
      tomorrow,
    );
    if (viewport.width >= 760) {
      await tomorrowColumn
        .locator('.sortable-task')
        .filter({ hasText: 'Tomorrow task' })
        .locator('.task-main')
        .dragTo(upcoming.locator('.upcoming-column').nth(2), {
          targetPosition: { x: 120, y: 140 },
          steps: 15,
        });
      assert.equal(
        workspace.tasks.find((task) => task.id === 'tomorrow').date,
        dayAfterTomorrow,
      );
    }
    if (process.env.THREAD_CAPTURE_UI)
      await upcoming.screenshot({
        path: `/tmp/thread-upcoming-${viewport.width}.png`,
      });
    if (viewport.width < 760) {
      await nav.getByRole('button', { name: 'Search tasks' }).click();
      const searchDialog = page.getByRole('dialog', { name: 'Search tasks' });
      await searchDialog.waitFor();
      await page.waitForTimeout(250);
      const searchBounds = await searchDialog.boundingBox();
      assert.ok(searchBounds);
      assert.ok(Math.abs(searchBounds.x) < 1);
      assert.ok(Math.abs(searchBounds.y) < 1);
      assert.ok(Math.abs(searchBounds.width - viewport.width) < 1);
      assert.ok(Math.abs(searchBounds.height - viewport.height) < 1);
      await searchDialog
        .getByPlaceholder('Search tasks, notes, or projects…')
        .fill('Schedule sprint');
      await searchDialog.getByText('Schedule sprint').waitFor();
      if (process.env.THREAD_CAPTURE_UI)
        await page.screenshot({ path: '/tmp/thread-mobile-search.png' });
      await searchDialog.getByRole('button', { name: 'Close' }).click();
      await page.getByRole('button', { name: 'Account' }).click();
      const account = page.getByRole('dialog', { name: 'Account' });
      await account.getByText('owner@example.com').waitFor();
      if (process.env.THREAD_CAPTURE_UI) {
        await page.waitForTimeout(250);
        await page.screenshot({ path: '/tmp/thread-mobile-account.png' });
      }
      await account.getByRole('button', { name: 'Sign out' }).click();
      await page.getByRole('heading', { name: 'Sign in' }).waitFor();
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log(
    'Thread workspace: list-only Inbox and Today, date-column Upcoming, mobile default, full-screen search and account sign-out, compact composer, and completion timestamp passed.',
  );
} finally {
  await browser.close();
}
