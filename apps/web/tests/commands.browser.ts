// Command navigation and project selection use an isolated workspace fixture.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const base = process.env.BROWSER_BASE_URL || 'http://127.0.0.1:3000';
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
        time: '14:00',
        end_time: null,
        completedAt: null,
        position: 0,
        createdAt: stamp,
        updatedAt: stamp,
      },
    ];
    let writes = 0;
    await page.route('**/api/**', async (route) => {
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
                : path.startsWith('/api/weeks/')
                  ? {
                      week: {
                        weekStart: path.split('/').at(-1),
                        plan: '',
                        review: '',
                        updatedAt: null,
                      },
                    }
                  : null;
      assert(json, `Unexpected API request: ${path}`);
      return route.fulfill({ json });
    });
    // The old /week URL still lands on the calendar's week view.
    await page.goto(base + '/week');
    await page
      .getByRole('heading', { name: /Next 7 days/ })
      .first()
      .waitFor();
    const search = page.getByRole('combobox', {
      name: 'Search tasks, projects, weeks, and commands',
    });
    const dialog = page.getByRole('dialog', { name: 'Search and commands' });
    const trigger = page.getByRole('button', {
      name: 'Search tasks and commands',
      exact: true,
    });
    const option = page.getByRole('option');
    const calendarUrl = (view: string, date?: string) => {
      const params = new URLSearchParams({ view });
      if (date) params.set('date', date);
      return '/calendar?' + params.toString();
    };

    if (width > 760) {
      await trigger.click();
      await search.waitFor();
      assert(await search.evaluate((node) => node === document.activeElement));
      await search.click();
      await page.getByRole('tooltip').waitFor({ state: 'hidden' });
      await page.keyboard.press('ArrowDown');
      assert.match(
        await page.locator('[role=option][data-selected=true]').innerText(),
        /Someday/,
      );
      await page.keyboard.press('ArrowUp');
      assert.match(
        await page.locator('[role=option][data-selected=true]').innerText(),
        /Add task/,
      );
      await page.keyboard.press('ArrowUp');
      assert.match(
        await page.locator('[role=option][data-selected=true]').innerText(),
        /Project 30/,
      );
      await page.keyboard.press('ArrowDown');
      assert.match(
        await page.locator('[role=option][data-selected=true]').innerText(),
        /Add task/,
      );
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden' });
      assert(await trigger.evaluate((node) => node === document.activeElement));

      await page.keyboard.press('Control+k');
      await search.waitFor();
      assert.equal(await search.inputValue(), '');
      await search.fill('voxtype');
      assert.equal(await option.count(), 1);
      await page.keyboard.press('Enter');
      await page.waitForURL('**/projects/voxtype');
      await page
        .getByRole('heading', { name: 'Voxtype', exact: true })
        .waitFor();

      await page.keyboard.press('Meta+k');
      await search.waitFor();
      await search.fill('week 1 2027');
      await option.filter({ hasText: 'Week 1' }).waitFor();
      await page.keyboard.press('Enter');
      await page.waitForURL((url) =>
        url.href.includes(calendarUrl('week', '2027-01-04')),
      );
      await page.keyboard.press('Control+k');
      await search.fill('2026-W42');
      await page.keyboard.press('Enter');
      await page.waitForURL((url) =>
        url.href.includes(calendarUrl('week', '2026-10-12')),
      );

      // Task search: a title hit jumps to the Day view and selects the block.
      await page.keyboard.press('Control+k');
      await search.fill('Refine the weekly workspace');
      const taskHit = option.filter({
        hasText: 'Refine the weekly workspace',
      });
      await taskHit.waitFor();
      await page.keyboard.press('Enter');
      await page.waitForURL((url) =>
        url.href.includes(calendarUrl('day', '2026-10-12')),
      );
      await page
        .locator('[data-block-id="task-fixture"][aria-selected="true"]')
        .waitFor();

      // "Go to date" parses day keys and weekday words, keeping the current
      // view and moving only the date.
      await page.keyboard.press('Control+k');
      await search.fill('2026-11-27');
      await option.filter({ hasText: 'Go to Fri, Nov 27' }).waitFor();
      await page.keyboard.press('Enter');
      await page.waitForURL((url) =>
        url.href.includes(calendarUrl('day', '2026-11-27')),
      );
      await page.keyboard.press('Control+k');
      await search.fill('friday');
      await option.filter({ hasText: 'Go to Fri, Oct 16' }).waitFor();
      await page.keyboard.press('Enter');
      await page.waitForURL((url) =>
        url.href.includes(calendarUrl('day', '2026-10-16')),
      );

      // View-switch commands drive the same view param as D/W/M/A.
      await page.keyboard.press('Control+k');
      await search.fill('month view');
      await page.keyboard.press('Enter');
      await page.waitForURL((url) =>
        url.href.includes(calendarUrl('month', '2026-10-16')),
      );

      await page.keyboard.press('Control+k');
      await search.fill('archived studio');
      await page
        .getByText('No results. Try a task, a project name, or “week 42”.', {
          exact: true,
        })
        .waitFor();
      await search.fill('shortcut');
      await option.filter({ hasText: 'Keyboard shortcuts' }).click();
      await page.getByRole('dialog', { name: 'Keyboard shortcuts' }).waitFor();
      await page.getByRole('button', { name: 'Close', exact: true }).click();
      await page.getByRole('dialog').waitFor({ state: 'hidden' });

      await page.keyboard.press('Control+k');
      await search.fill('someday');
      await page.keyboard.press('Enter');
      await page.waitForURL('**/someday');
      await page
        .getByRole('heading', { name: 'Someday', exact: true })
        .waitFor();
      await page.keyboard.press('Control+k');
      await search.fill('add task');
      await page.keyboard.press('Enter');
      await page.getByPlaceholder('What needs to be done?').waitFor();
      await page.getByRole('button', { name: 'Cancel', exact: true }).click();
      await page.getByRole('dialog').waitFor({ state: 'hidden' });

      // The global command remains available on the project directory.
      await page.goto(base + '/projects');
      await page
        .getByRole('heading', { name: 'Projects', exact: true })
        .waitFor();
      await page.keyboard.press('Control+k');
      await search.fill('this week');
      await page.keyboard.press('Enter');
      await page.waitForURL((url) => url.pathname === '/calendar');
      await page
        .getByRole('heading', { name: /Next 7 days/ })
        .first()
        .waitFor();

      if (width === 1280) {
        await page.keyboard.press('Control+k');
        await search.waitFor();
        await page.screenshot({
          path: `${output}/desktop-command-palette.png`,
          animations: 'disabled',
        });
        await search.fill('week 42');
        await page.screenshot({
          path: `${output}/desktop-week-search.png`,
          animations: 'disabled',
        });
        // Closing on resize must leave the mobile UI usable and hidden on return.
        await page.setViewportSize({ width: 390, height: 900 });
        await dialog.waitFor({ state: 'hidden' });
        await page.setViewportSize({ width, height: 900 });
        assert.equal(await dialog.count(), 0);
      }
    } else {
      assert.equal(await trigger.count(), 0);
      await page.keyboard.press('Control+k');
      await page.keyboard.press('Meta+k');
      assert.equal(
        await dialog.count(),
        0,
        'The command palette is desktop-only',
      );
    }

    // Project filtering and keyboard selection work in the task editor at every width.
    await page.goto(base + '/someday');
    await page.getByRole('heading', { name: 'Someday', exact: true }).waitFor();
    await page
      .getByRole('button', {
        name: 'Task: Refine the weekly workspace',
        exact: true,
      })
      .click();
    const title = page.getByPlaceholder('What needs to be done?');
    await title.waitFor();
    if (width > 760) {
      await page.keyboard.press('Control+k');
      assert.equal(await dialog.count(), 0, 'Do not interrupt an open editor');
    }
    const picker = page.getByRole('button', {
      name: 'Move to project',
      exact: true,
    });
    await picker.click();
    const projectSearch = page.getByRole('combobox', {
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
    assert.equal(
      await option.count(),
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
    await page.keyboard.press('Enter');
    await projectSearch.waitFor({ state: 'hidden' });
    assert.match(await picker.innerText(), /Grill Me/);
    await picker.click();
    await projectSearch.waitFor();
    assert.equal(await projectSearch.inputValue(), '');
    await projectSearch.fill('project 0');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Escape');
    await projectSearch.waitFor({ state: 'hidden' });
    assert.match(
      await picker.innerText(),
      /Grill Me/,
      'Cancel search preserves the draft selection',
    );
    await picker.click();
    await projectSearch.fill('relay');
    await page.getByRole('option', { name: 'Relay', exact: true }).click();
    // The queued write drains a beat after the editor closes; wait for it.
    const saveWrite = page.waitForResponse(
      (response) =>
        response.request().method() === 'PATCH' &&
        new URL(response.request().url()).pathname ===
          '/api/tasks/task-fixture',
    );
    await page
      .getByRole('button', { name: 'Save changes', exact: true })
      .click();
    await saveWrite;
    await title.waitFor({ state: 'hidden' });
    assert.equal(writes, 1);
    assert.equal(tasks[0].projectId, 'relay');
    assert.deepEqual(errors, []);
    console.log(
      `PASS commands ${width}px: palette gating/navigation/actions/weeks/task search/go-to-date and searchable project selection`,
    );
    await context.close();
  }
} finally {
  await browser.close();
}
