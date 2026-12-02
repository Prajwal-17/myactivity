import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});
const stamp = '2026-10-07T09:00:00Z';
try {
  for (const width of [1280, 700, 390]) {
    const context = await browser.newContext({
      viewport: { width, height: 850 },
      serviceWorkers: 'block',
    });
    const page = await context.newPage();
    await page.route('**/api/**', async (route) => {
      const path = new URL(route.request().url()).pathname;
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
            : {
                tasks: [],
                projects: [
                  {
                    id: 'archived',
                    name: 'Archived fixture',
                    color: 'blue',
                    archived: true,
                    position: 0,
                    createdAt: stamp,
                    updatedAt: stamp,
                  },
                ],
                notes: [],
                cursor: 1,
              },
        });
      const json =
        path === '/api/me'
          ? { user: { id: 'dialog-test', email: 'dialog@example.test' } }
          : path === '/api/tasks'
            ? { tasks: [] }
            : path === '/api/projects'
              ? {
                  projects: [
                    {
                      id: 'archived',
                      name: 'Archived fixture',
                      color: 'blue',
                      archived: true,
                      position: 0,
                      createdAt: stamp,
                      updatedAt: stamp,
                    },
                  ],
                }
              : path.endsWith('/attachments')
                ? { attachments: [] }
                : {};
      await route.fulfill({ json });
    });
    await page.goto(`${process.env.BROWSER_BASE_URL}/today?layout=board`, {
      waitUntil: 'networkidle',
    });
    assert.equal(await page.locator('.kanban-board').count(), 0);
    await page.getByRole('button', { name: 'More page options' }).click();
    const pageOptions = page.getByRole('menu', { name: 'Page options' });
    await pageOptions.waitFor();
    assert.equal(await pageOptions.getByRole('menuitemradio').count(), 0);
    assert.equal(
      await pageOptions.getByText('Layout', { exact: true }).count(),
      0,
    );
    assert.equal(
      await pageOptions
        .getByRole('menuitem', { name: 'Copy full tasks' })
        .count(),
      1,
    );
    await page.keyboard.press('Escape');
    await pageOptions.waitFor({ state: 'detached' });
    await page.keyboard.press('Alt+/');
    const shortcuts = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
    await shortcuts.waitFor();
    const shortcutBounds = await shortcuts.boundingBox();
    assert(shortcutBounds && shortcutBounds.width <= Math.min(width - 16, 420));
    const shortcutRow = shortcuts
      .locator('.shortcut-list > div:visible')
      .first();
    const row = await shortcutRow.boundingBox();
    assert(row && row.height <= 40, 'Shortcut rows remain compact');
    await shortcuts.getByRole('button', { name: 'Close' }).click();
    await shortcuts.waitFor({ state: 'hidden' });
    await page.keyboard.press('Alt+n');
    const taskDialog = page.getByRole('dialog', { name: 'New task' });
    await taskDialog.waitFor();
    await taskDialog.getByPlaceholder('What needs to be done?').waitFor();
    const taskBounds = await taskDialog.boundingBox();
    const taskRadius = await taskDialog.evaluate((node) =>
      parseFloat(getComputedStyle(node).borderTopLeftRadius),
    );
    assert(taskRadius <= 10, 'Task dialog uses restrained corner rounding');
    const saveBounds = await taskDialog
      .getByRole('button', { name: 'Create task' })
      .boundingBox();
    assert(
      taskBounds &&
        saveBounds &&
        saveBounds.y + saveBounds.height <= taskBounds.y + taskBounds.height,
      'Task controls remain inside the dialog',
    );
    await taskDialog.getByRole('button', { name: 'Close' }).click();
    await taskDialog.waitFor({ state: 'hidden' });
    if (width > 760) {
      // Archived projects live in the projects directory's archived view.
      await page.goto(
        process.env.BROWSER_BASE_URL + '/projects?view=archived',
        { waitUntil: 'networkidle' },
      );
      await page
        .getByRole('button', { name: 'Restore Archived fixture' })
        .waitFor();
    }
    await context.close();
  }
} finally {
  await browser.close();
}
