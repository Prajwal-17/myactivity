// Run against pnpm dev. All API traffic is mocked; no account data is modified.
import {
  mockWorkspace,
  waitForWorkspaceIdle,
  waitForWorkspaceResult,
} from './workspace-browser.ts';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { checkPalette } from './visual-checks.browser.ts';

const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});
const stamp = '2026-10-07T09:00:00Z';
await mkdir('outputs/week-browser', { recursive: true });

interface WeekTask {
  id: string;
  title: string;
  notes: string;
  projectId: string;
  parentId: string | null;
  date: string;
  time: string | null;
  completedAt: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
  [key: string]: unknown;
}

interface WeekWrite {
  path: string;
  body: Record<string, unknown>;
}

try {
  for (const width of [1440, 390]) {
    const context = await browser.newContext({
      viewport: { width, height: 850 },
      locale: 'en-US',
      serviceWorkers: 'block',
      hasTouch: width < 760,
    });
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date(stamp));
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const writes: WeekWrite[] = [];
    const tasks: WeekTask[] = Array.from({ length: 10 }, (_, i) => ({
      id: `task-${i}`,
      title: `Week task ${i + 1}`,
      notes: '',
      projectId: 'work',
      parentId: null,
      date: `2026-10-${String(5 + (i % 5)).padStart(2, '0')}`,
      time: null,
      completedAt: i === 4 ? stamp : null,
      position: i * 1024,
      createdAt: stamp,
      updatedAt: stamp,
    }));
    tasks[0].time = '09:30';
    tasks.push({
      ...tasks[0],
      id: 'subtask',
      parentId: 'task-0',
      title: 'Check the details',
    });
    await mockWorkspace(page, async (route) => {
      const req = route.request();
      const path = new URL(req.url()).pathname;
      if (!['GET', 'HEAD'].includes(req.method()))
        writes.push({
          path,
          body: req.postDataJSON() as Record<string, unknown>,
        });
      if (req.method() === 'PATCH' && path.startsWith('/api/tasks/')) {
        const row = tasks.find(
          (task) =>
            task.id === decodeURIComponent(path.split('/').at(-1) ?? ''),
        );
        if (row) Object.assign(row, req.postDataJSON());
        return route.fulfill({ json: { task: row } });
      }
      if (req.method() === 'POST' && path === '/api/tasks') {
        const task = {
          ...(req.postDataJSON() as WeekTask),
          createdAt: stamp,
          updatedAt: stamp,
        };
        tasks.push(task);
        return route.fulfill({ json: { task } });
      }
      const json =
        path === '/api/me'
          ? { user: { id: 'fixture', email: 'fixture@example.test' } }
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
                ],
              }
            : path === '/api/tasks' && req.method() === 'GET'
              ? { tasks }
              : path.includes('/attachments')
                ? { attachments: [] }
                : {};
      await route.fulfill({ json });
    });
    page.setDefaultTimeout(10000);
    const base = process.env.BROWSER_BASE_URL || 'http://localhost:5173';
    const day = (date: string) => page.locator(`[data-date="${date}"]`);
    const title = (name: string) =>
      page.getByRole('button', { name: `Task: ${name}`, exact: true });
    const tomorrow = page.getByRole('heading', {
      name: 'Tomorrow, October 8, 2026',
      exact: true,
    });
    await page.goto(base + '/week');
    await tomorrow.waitFor();
    assert.deepEqual(
      await page
        .locator('section[data-date]')
        .evaluateAll((days) =>
          days.map((day) => day.getAttribute('data-date')),
        ),
      ['2026-10-08', '2026-10-09'],
    );
    assert.equal(await page.getByRole('tablist').count(), 0);
    assert.equal(await title('Week task 3').count(), 0);

    await page.goto(base + '/week?date=2026-10-07&layout=board');
    await day('2026-10-05').waitFor();
    assert.equal(await page.locator('section[data-date]').count(), 5);
    const firstDay = day('2026-10-05');
    const dayBounds = await firstDay.boundingBox();
    const numeral = await firstDay
      .getByText('5', { exact: true })
      .boundingBox();
    const weekday = await firstDay
      .getByText('Monday', { exact: true })
      .boundingBox();
    const checkbox = await firstDay
      .getByRole('checkbox', {
        name: 'Complete task: Week task 1',
        exact: true,
      })
      .boundingBox();
    await firstDay
      .getByRole('button', { name: 'Expand task: Week task 1' })
      .click();
    const subtask = await firstDay
      .getByRole('checkbox', {
        name: 'Complete subtask: Check the details',
        exact: true,
      })
      .boundingBox();
    assert(dayBounds && numeral && weekday && checkbox && subtask);
    assert.ok(Math.abs(numeral.x - dayBounds.x) <= 1);
    assert.ok(Math.abs(checkbox.x - dayBounds.x - 9) <= 1);
    assert.ok(
      subtask.x > checkbox.x && checkbox.y > weekday.y + weekday.height,
    );
    const main = page.getByRole('main');
    await page.getByRole('button', { name: 'Add task', exact: true }).click();
    const composer = main.getByRole('form', { name: 'New task' });
    const composerSurface = await composer
      .locator('[data-composer-surface]')
      .boundingBox();
    assert(composerSurface && Math.abs(composerSurface.x - dayBounds.x) <= 1);
    assert.ok(Math.abs(composerSurface.width - dayBounds.width) <= 1);
    const composerCheckbox = await composer
      .getByRole('checkbox', { name: 'Task completed' })
      .boundingBox();
    assert(composerCheckbox && Math.abs(composerCheckbox.x - checkbox.x) <= 1);
    await composer.getByLabel('Task name').fill('Capture for this day');
    const captured = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'taskCreate' &&
        call.body?.title === 'Capture for this day',
    );
    await composer.getByLabel('Task name', { exact: true }).press('Enter');
    await captured;
    assert.equal(
      tasks.find((task) => task.title === 'Capture for this day')?.date,
      '2026-10-07',
    );
    await day('2026-10-07')
      .getByRole('button', { name: 'Task: Capture for this day' })
      .waitFor();

    for (const theme of ['light', 'dark']) {
      await page.evaluate((theme) => {
        localStorage.setItem('myactivity-theme', theme);
        window.dispatchEvent(new Event('myactivity-theme-change'));
      }, theme);
      await checkPalette(page);
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await page.screenshot({
        path: `outputs/week-browser/${width}-${theme}.png`,
        animations: 'disabled',
      });
    }

    if (width > 760) {
      const source = await title('Week task 1').boundingBox();
      const target = await day('2026-10-06').getByRole('heading').boundingBox();
      assert(source && target);
      const beginDrag = async () => {
        await page.mouse.move(source.x + 48, source.y + 8);
        await page.mouse.down();
        await page.mouse.move(source.x + 58, source.y + 20, { steps: 4 });
        await page.mouse.move(target.x + 20, target.y + 8, { steps: 12 });
      };
      const before = writes.length;
      await beginDrag();
      await page.getByText('Move to Oct 6', { exact: true }).waitFor();
      await page.keyboard.press('Escape');
      await page.mouse.up();
      assert.equal(writes.length, before, 'Cancelling a drag must not write');
      const saved = waitForWorkspaceResult(
        page,
        (call) =>
          call.operation === 'taskUpdate' && call.params.id === 'task-0',
      );
      await beginDrag();
      await page.mouse.up();
      await saved;
      assert.deepEqual(writes.at(-1), {
        path: '/api/tasks/task-0',
        body: { date: '2026-10-06' },
      });
      assert.equal(tasks[0].time, '09:30');
      assert.equal(tasks[0].projectId, 'work');
      await waitForWorkspaceIdle(page);
      await page.reload();
      await day('2026-10-06')
        .getByRole('button', { name: 'Expand task: Week task 1' })
        .click();
      await day('2026-10-06')
        .locator('[data-task-id="task-0"] [data-subtask-id="subtask"]')
        .waitFor();
    }

    await waitForWorkspaceIdle(page);
    const beforeNav = writes.length;
    await page
      .getByRole('button', { name: 'All upcoming', exact: true })
      .click();
    await tomorrow.waitFor();
    assert.equal(new URL(page.url()).searchParams.get('date'), null);
    await day('2026-10-05').waitFor({ state: 'hidden' });
    assert.equal(
      writes.length,
      beforeNav,
      'Navigation must not write task data: ' +
        JSON.stringify(writes.slice(beforeNav)),
    );

    const rowTitle = await day('2026-10-08')
      .getByText('Week task 4', { exact: true })
      .boundingBox();
    assert(rowTitle);
    await title('Week task 4').press('Enter');
    await page.waitForFunction(
      () =>
        document.querySelector<HTMLElement>('[data-task-editor="task-3"]')
          ?.style.height === '',
    );
    const editorTitle = await main
      .getByRole('textbox', { name: 'Task name' })
      .boundingBox();
    assert(editorTitle && Math.abs(editorTitle.x - rowTitle.x) <= 1);

    assert.deepEqual(errors, []);
    console.log(
      `PASS chronological Upcoming lists, legacy date links and create at ${width}px`,
    );
    await context.close();
  }
} finally {
  await browser.close();
}
