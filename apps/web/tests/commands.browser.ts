// Quick Find and project selection use an isolated workspace fixture.
import { chooseAppearance } from './visual-checks.browser.ts';
import { mockWorkspace, waitForWorkspaceResult } from './workspace-browser.ts';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const base = process.env.BROWSER_BASE_URL || 'http://localhost:5173';
const output = process.env.COMMAND_SCREENSHOT_DIR || 'outputs/commands';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});
const stamp = '2026-10-12T08:00:00Z';
const projects = [
  { id: 'grill-me', name: 'Grill Me', color: 'green' },
  { id: 'todo', name: 'MyActivity', color: 'violet' },
  { id: 'voxtype', name: 'Voxtype', color: 'green' },
  { id: 'ai-engg', name: 'AI Engg', color: 'orange' },
  { id: 'relay', name: 'Relay', color: 'orange' },
  ...Array.from({ length: 30 }, (_, index) => ({
    id: `project-${index}`,
    name: `Project ${String(index + 1).padStart(2, '0')}`,
    color: 'blue',
  })),
  { id: 'archived', name: 'Archived studio', color: 'blue', archived: true },
];

try {
  for (const width of [1280, 761, 760, 390]) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      isMobile: width < 761,
      hasTouch: width < 761,
      serviceWorkers: 'block',
    });
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.setDefaultNavigationTimeout(120000);
    await page.clock.setFixedTime(new Date(stamp));
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const tasks = [
      {
        id: 'task-fixture',
        title: 'Refine the weekly workspace',
        notes: '',
        projectId: null as string | null,
        parentId: null,
        date: '2026-10-12',
        undatedList: null as 'anytime' | 'someday' | null,
        time: null,
        completedAt: null,
        position: 0,
        createdAt: stamp,
        updatedAt: stamp,
      },
    ];
    let writes = 0;
    await mockWorkspace(page, async (route) => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      if (request.method() === 'PATCH' && path === '/api/tasks/task-fixture') {
        Object.assign(tasks[0], request.postDataJSON());
        writes++;
        return route.fulfill({ json: { task: tasks[0] } });
      }
      assert.equal(request.method(), 'GET', `Unexpected write: ${path}`);
      const json =
        path === '/api/me'
          ? { user: { id: 'fixture', email: 'preview@example.test' } }
          : path === '/api/projects'
            ? { projects }
            : path === '/api/tasks'
              ? { tasks }
              : path.endsWith('/attachments')
                ? { attachments: [] }
                : null;
      assert(json, `Unexpected API request: ${path}`);
      return route.fulfill({ json });
    });
    await page.goto(base + '/week?date=2026-10-12');
    await page
      .getByRole('heading', { name: 'Upcoming', exact: true })
      .waitFor();
    const dialog = page.getByRole('dialog', { name: 'Quick Find' });
    const search = dialog.getByRole('combobox', {
      name: 'Find lists and projects',
    });
    const trigger = page.getByRole('button', {
      name: 'Quick Find',
      exact: true,
    });
    const option = dialog.getByRole('option');
    const current = option.and(page.locator('[aria-current=page]'));
    const selected = option.and(page.locator('[aria-selected=true]'));
    const quickAccess = dialog.getByRole('group', { name: 'Quick access' });
    const recent = dialog.getByRole('group', { name: 'Recent' });

    if (width > 760) {
      await trigger.click();
      await search.waitFor();
      assert(await search.evaluate((node) => node === document.activeElement));
      assert.equal(await recent.count(), 0);
      assert.deepEqual(
        await quickAccess
          .getByRole('option')
          .evaluateAll((rows) =>
            rows.map((row) => row.getAttribute('data-value')),
          ),
        [
          'Inbox',
          'Today',
          'Upcoming',
          'Anytime',
          'Someday',
          'All tasks',
          'Logbook',
        ],
      );
      assert.equal(await current.innerText(), 'Upcoming');
      await page.keyboard.press('ArrowDown');
      assert.match(await selected.innerText(), /Today/);
      await page.keyboard.press('ArrowUp');
      assert.match(await selected.innerText(), /Inbox/);
      await page.keyboard.press('ArrowUp');
      assert.match(await selected.innerText(), /Project 30/);
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden' });
      assert(await trigger.evaluate((node) => node === document.activeElement));

      await page.keyboard.press('Control+k');
      await search.fill('Logbook');
      await option.getByText('Logbook', { exact: true }).waitFor();
      assert.equal(await option.count(), 1);
      await page.keyboard.press('Enter');
      await page.waitForURL('**/logbook');
      await page
        .getByRole('heading', { name: 'Logbook', exact: true })
        .waitFor();

      await page.keyboard.press('Meta+k');
      assert.equal(await search.inputValue(), '');
      await recent.getByRole('option', { name: 'Upcoming' }).waitFor();
      assert.equal(
        (await quickAccess.getByRole('option').count()) +
          (await recent.getByRole('option').count()),
        7,
      );
      await search.fill('Today');
      await option.getByText('Today', { exact: true }).waitFor();
      await page.keyboard.press('Enter');
      await page.waitForURL('**/today');

      await page.reload();
      await page.getByRole('heading', { name: 'Today', exact: true }).waitFor();
      await page.keyboard.press('Control+k');
      assert.deepEqual(await recent.getByRole('option').allTextContents(), [
        'Logbook',
        'Upcoming',
      ]);
      assert.equal(await current.innerText(), 'Today');

      for (const removed of [
        'Refine the weekly workspace',
        'week 42',
        'Add task',
      ]) {
        await search.fill(removed);
        await dialog.getByText('No matching views', { exact: true }).waitFor();
        assert.equal(await option.count(), 0);
      }
      await page.keyboard.press('Control+k');
      await dialog.waitFor({ state: 'hidden' });

      // Project results use the same keyboard flow as lists.
      await page.keyboard.press('Control+k');
      await search.fill('archived studio');
      await option.getByText('Archived studio', { exact: true }).waitFor();
      await option.getByText('Archived', { exact: true }).waitFor();
      await search.fill('voxtype');
      await option.getByText('Voxtype', { exact: true }).waitFor();
      await page.keyboard.press('Enter');
      await page.waitForURL('**/projects/voxtype');
      await page
        .getByRole('heading', { name: 'Voxtype', exact: true })
        .waitFor();
      await page.keyboard.press('Control+k');
      await recent.getByRole('option', { name: 'Today' }).waitFor();
      assert.equal(await current.innerText(), 'Voxtype');
      await option.getByText('Someday', { exact: true }).click();
      await page.waitForURL('**/someday');
      await page
        .getByRole('heading', { name: 'Someday', exact: true })
        .waitFor();

      if (width === 1280) {
        await page.keyboard.press('Control+k');
        await recent.getByRole('option', { name: 'Today' }).waitFor();
        await page.screenshot({
          path: `${output}/desktop-quick-find-dark.png`,
          animations: 'disabled',
        });
        await search.fill('inb');
        await option.getByText('Inbox', { exact: true }).waitFor();
        await page.screenshot({
          path: `${output}/desktop-quick-find-filtered.png`,
          animations: 'disabled',
        });
        await search.fill('unknown view');
        await dialog.getByText('No matching views', { exact: true }).waitFor();
        await page.screenshot({
          path: `${output}/desktop-quick-find-empty.png`,
          animations: 'disabled',
        });
        await page.locator('[data-slot=dialog-overlay]').click({
          position: { x: 12, y: 12 },
        });
        await dialog.waitFor({ state: 'hidden' });

        await chooseAppearance(page, 'Light');
        await page.keyboard.press('Control+k');
        await search.waitFor();
        await page.screenshot({
          path: `${output}/desktop-quick-find-light.png`,
          animations: 'disabled',
        });
        await page.setViewportSize({ width: 761, height: 340 });
        await page.keyboard.press('ArrowUp');
        await page.screenshot({
          path: `${output}/compact-quick-find.png`,
          animations: 'disabled',
        });

        // Closing on resize leaves the mobile layout usable.
        await page.setViewportSize({ width: 390, height: 900 });
        await dialog.waitFor({ state: 'hidden' });
        await page.setViewportSize({ width, height: 900 });
        assert.equal(await dialog.count(), 0);
        await chooseAppearance(page, 'Dark');
      }
      await page.goto(base + '/week?date=2026-10-12');
    } else {
      assert.equal(await trigger.count(), 0);
      await page.keyboard.press('Control+k');
      await page.keyboard.press('Meta+k');
      assert.equal(await dialog.count(), 0, 'The shortcut is desktop-only');
      await page.getByRole('button', { name: 'Lists', exact: true }).tap();
      await page
        .getByRole('menuitem', { name: 'Quick Find', exact: true })
        .tap();
      await search.fill('voxtype');
      await option.getByText('Voxtype', { exact: true }).tap();
      await page.waitForURL('**/projects/voxtype');
      await page.goto(base + '/week?date=2026-10-12');
    }

    // Project filtering and keyboard selection work in the task editor at every width.
    await page
      .getByRole('button', {
        name: 'Task: Refine the weekly workspace',
        exact: true,
      })
      .press('Enter');
    const title = page.getByPlaceholder('What needs to be done?');
    await title.waitFor();
    if (width > 760) {
      await page.keyboard.press('Control+k');
      assert.equal(await dialog.count(), 0, 'Do not interrupt an open editor');
    }
    const picker = page.getByRole('button', {
      name: 'Move task',
      exact: true,
    });
    const projectActions = page.getByRole('button', {
      name: 'Project actions',
      exact: true,
    });
    const moveDialog = page.getByRole('dialog', {
      name: 'Move task',
      exact: true,
    });
    assert.equal(await projectActions.count(), 0);
    const projectMenu = page.getByRole('menu', { name: 'Project actions' });
    await picker.click();
    const projectSearch = moveDialog.getByRole('combobox', {
      name: 'Search projects',
      exact: true,
    });
    await projectSearch.waitFor();
    assert(
      await projectSearch.evaluate((node) => node === document.activeElement),
    );
    await projectSearch.fill('not-a-project');
    await page.getByText('No projects found.', { exact: true }).waitFor();
    await projectSearch.fill('Project 30');
    await moveDialog.getByRole('option', { name: 'Project 30' }).waitFor();
    assert.equal(
      await moveDialog.getByRole('option').count(),
      1,
      'Find projects past the visible scroll area',
    );
    await projectSearch.fill('grill');
    if (width === 1280)
      await page.screenshot({
        path: `${output}/desktop-project-search.png`,
        animations: 'disabled',
      });
    if (width === 390)
      await page.screenshot({
        path: `${output}/mobile-project-search.png`,
        animations: 'disabled',
      });
    const grillSaved = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'taskUpdate' && call.body?.projectId === 'grill-me',
    );
    await page.keyboard.press('Enter');
    await projectSearch.waitFor({ state: 'hidden' });
    assert.match(await projectActions.innerText(), /Grill Me/);
    assert.equal((await grillSaved).status, 200);
    assert(await title.isVisible());
    await projectActions.click();
    assert.deepEqual(
      await projectMenu.getByRole('menuitem').allTextContents(),
      ['Move', 'Go to project'],
    );
    assert(
      await projectMenu
        .getByRole('menuitem', { name: 'Go to project', exact: true })
        .isEnabled(),
    );
    await projectMenu
      .getByRole('menuitem', { name: 'Move', exact: true })
      .click();
    await projectSearch.waitFor();
    assert.equal(await projectSearch.inputValue(), '');
    await projectSearch.fill('project 0');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Escape');
    await projectSearch.waitFor({ state: 'hidden' });
    await page.waitForFunction(
      () =>
        document.activeElement?.getAttribute('aria-label') ===
        'Project actions',
    );
    assert.match(
      await projectActions.innerText(),
      /Grill Me/,
      'Cancel search preserves the selected project',
    );
    assert.equal(writes, 1);
    await picker.click();
    await projectSearch.fill('relay');
    const saved = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'taskUpdate' && call.body?.projectId === 'relay',
    );
    await page.getByRole('option', { name: 'Relay', exact: true }).click();
    assert.equal((await saved).status, 200);
    await page.getByLabel('Task name', { exact: true }).press('Control+Enter');
    await title.waitFor({ state: 'hidden' });
    assert.equal(writes, 2);
    assert.equal(tasks[0].projectId, 'relay');
    await page
      .getByRole('button', {
        name: 'Task: Refine the weekly workspace',
        exact: true,
      })
      .press('Enter');
    await projectActions.click();
    await projectMenu
      .getByRole('menuitem', { name: 'Go to project', exact: true })
      .click();
    await page.getByRole('heading', { name: 'Relay', exact: true }).waitFor();
    assert.equal(writes, 2);

    // Moving a dated task to Someday removes the date, and scheduling it
    // again removes it from Someday without requiring a project.
    const task = page.getByRole('button', {
      name: 'Task: Refine the weekly workspace',
      exact: true,
    });
    await task.press('Enter');
    await projectActions.click();
    await projectMenu
      .getByRole('menuitem', { name: 'Move', exact: true })
      .click();
    const movedToSomeday = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'taskUpdate' && call.body?.undatedList === 'someday',
    );
    await moveDialog
      .getByRole('option', { name: 'Someday', exact: true })
      .click();
    await projectActions.waitFor({ state: 'hidden' });
    await picker.and(page.locator(':focus')).waitFor();
    assert.equal(
      await page
        .getByRole('button', { name: 'Task date' })
        .getAttribute('aria-description'),
      'Someday',
    );
    await page.getByLabel('Task name', { exact: true }).press('Control+Enter');
    await movedToSomeday;
    assert.equal(tasks[0].projectId, null);
    assert.equal(tasks[0].date, null);
    assert.equal(tasks[0].time, null);
    assert.equal(tasks[0].undatedList, 'someday');
    await page.goto(base + '/someday');
    await task.waitFor();
    await page.reload();
    await task.waitFor();
    await task.press('Enter');
    const scheduled = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'taskUpdate' && call.body?.date === '2026-10-12',
    );
    await page.getByRole('button', { name: 'Task date', exact: true }).click();
    await page
      .getByRole('dialog', { name: 'Choose date' })
      .getByRole('button', { name: 'Today', exact: true })
      .click();
    assert.equal(await projectActions.count(), 0);
    await page.getByLabel('Task name', { exact: true }).press('Control+Enter');
    await scheduled;
    await task.waitFor({ state: 'hidden' });
    assert.equal(tasks[0].date, '2026-10-12');
    await page.goto(base + '/today');
    await task.waitFor();

    if (width === 1280) {
      const source = await task.boundingBox();
      const destination = await page
        .getByRole('navigation', { name: 'Task lists' })
        .getByRole('button', { name: 'Someday', exact: true })
        .boundingBox();
      assert(source && destination);
      const dragged = waitForWorkspaceResult(
        page,
        (call) =>
          call.operation === 'taskUpdate' && call.params.id === 'task-fixture',
      );
      await page.mouse.move(source.x + 30, source.y + 14);
      await page.mouse.down();
      await page.mouse.move(source.x + 50, source.y + 20, { steps: 4 });
      await page.mouse.move(destination.x + 40, destination.y + 12, {
        steps: 12,
      });
      await page.mouse.up();
      await dragged;
      assert.equal(tasks[0].date, null);
      assert.equal(tasks[0].projectId, null);
      await page.goto(base + '/someday');
      await task.waitFor();
    }
    assert.deepEqual(errors, []);
    console.log(
      `PASS commands ${width}px: Quick Find navigation, recent views, and searchable project selection`,
    );
    await context.close();
  }
} finally {
  await browser.close();
}
