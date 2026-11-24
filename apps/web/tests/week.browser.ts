// Run against pnpm dev. All API traffic is mocked; no account data is modified.
import { mockWorkspace, waitForWorkspaceResult } from './workspace-browser.ts';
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
  for (const width of [1280, 390]) {
    const context = await browser.newContext({
      viewport: { width, height: 850 },
      serviceWorkers: 'block',
      hasTouch: width < 760,
    });
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date(stamp));
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const writes: WeekWrite[] = [];
    const weeklyNotes: Record<string, { plan: string; review: string }> = {};
    let failNoteSave = false;
    const tasks: WeekTask[] = Array.from({ length: 70 }, (_, i) => ({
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
      }
      if (req.method() === 'POST' && path === '/api/tasks')
        tasks.push({
          ...(req.postDataJSON() as WeekTask),
          createdAt: stamp,
          updatedAt: stamp,
        });
      if (path.startsWith('/api/weeks/')) {
        const key = path.split('/').at(-1) ?? '';
        const note = (weeklyNotes[key] ??= {
          weekStart: key,
          plan: '',
          review: '',
          updatedAt: null,
        } as unknown as { plan: string; review: string });
        if (req.method() === 'PATCH') {
          if (failNoteSave) {
            failNoteSave = false;
            return route.fulfill({
              status: 400,
              json: { error: 'Test save failed' },
            });
          }
          Object.assign(note, req.postDataJSON());
        }
        return route.fulfill({ json: { weeklyNote: note } });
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
              : path.includes('/weeks/')
                ? {
                    weeklyNote: {
                      weekStart: path.split('/').at(-1),
                      plan: '',
                      review: '',
                      updatedAt: null,
                    },
                  }
                : path.includes('/attachments')
                  ? { attachments: [] }
                  : {};
      await route.fulfill({ json });
    });
    await page.goto(process.env.BROWSER_BASE_URL || 'http://localhost:5173', {
      waitUntil: 'domcontentloaded',
      timeout: 60000,
    });
    await page.getByRole('heading', { name: 'Week 41', exact: true }).waitFor();
    assert.equal(
      await page
        .getByRole('tab', { selected: true })
        .getAttribute('data-week-date'),
      '2026-10-07',
    );
    assert.equal(
      await page.getByRole('button', { name: 'Today', exact: true }).count(),
      0,
    );
    const dayTabs = page.getByRole('tablist', { name: /Week of/ });
    assert.equal(
      await dayTabs.getAttribute('aria-orientation'),
      width > 760 ? 'vertical' : 'horizontal',
    );
    const firstTab = await dayTabs.getByRole('tab').first().boundingBox();
    const lastTab = await dayTabs.getByRole('tab').last().boundingBox();
    assert(firstTab && lastTab, 'Every day must remain visible');
    if (width > 760) {
      assert.equal(firstTab.x, lastTab.x, 'Desktop days share a vertical rail');
      assert(lastTab.y > firstTab.y + firstTab.height);
      const selectedTab = () => dayTabs.getByRole('tab', { selected: true });
      async function moveDay(key: string, date: string) {
        await selectedTab().press(key);
        await page.waitForFunction(
          (expected) =>
            document.activeElement?.getAttribute('data-week-date') ===
              expected &&
            document.activeElement?.getAttribute('aria-selected') === 'true',
          date,
        );
        assert.equal(
          await selectedTab().getAttribute('aria-controls'),
          await page.getByRole('tabpanel').getAttribute('id'),
        );
      }
      await moveDay('ArrowDown', '2026-10-08');
      await moveDay('ArrowUp', '2026-10-07');
      await moveDay('ArrowLeft', '2026-10-06');
      await moveDay('ArrowRight', '2026-10-07');
      await page.locator('[data-week-date="2026-10-11"]').click();
      await page
        .locator('[data-week-date="2026-10-11"][aria-selected="true"]')
        .waitFor();
      await moveDay('ArrowDown', '2026-10-12');
      await moveDay('ArrowUp', '2026-10-11');
      await page.locator('[data-week-date="2026-10-07"]').click();
      assert.equal(writes.length, 0, 'Changing days must not write task data');
    } else {
      assert.equal(
        firstTab.y,
        lastTab.y,
        'Mobile retains the horizontal strip',
      );
      assert(lastTab.x > firstTab.x + firstTab.width);
    }
    if (width > 760) {
      assert.equal(
        await page.locator('#desktop-sidebar').getAttribute('inert'),
        '',
      );
      assert.equal(
        await page
          .locator('.main-shell')
          .evaluate((el) => getComputedStyle(el).marginLeft),
        '0px',
      );
      await page
        .getByRole('button', { name: 'Expand sidebar', exact: true })
        .click();
      await page.getByRole('button', { name: 'Someday', exact: true }).click();
      await page.getByRole('button', { name: /Week 41/ }).click();
      await page
        .getByRole('button', { name: 'Collapse sidebar', exact: true })
        .first()
        .click();
    } else {
      assert.deepEqual(
        await page
          .getByRole('navigation', { name: 'Mobile navigation' })
          .getByRole('button')
          .allTextContents(),
        ['Someday', 'Week 41', 'Projects', 'Writing', 'Profile'],
      );
    }
    const options = page.getByRole('button', { name: 'More page options' });
    async function selectLayout(name: string): Promise<void> {
      await options.evaluate((el) =>
        (el as HTMLElement).focus({ preventScroll: true }),
      );
      await options.press('Enter');
      await page
        .getByRole('menuitemradio', { name, exact: true })
        .evaluate((el) => (el as HTMLElement).click());
      await page
        .locator(name === 'Board' ? '.upcoming-board' : '.upcoming-day-list')
        .waitFor();
    }
    async function swipeWeek(direction: -1 | 1, expectedDate: string) {
      await selectLayout('Day');
      await dayTabs.scrollIntoViewIfNeeded();
      const strip = await dayTabs.boundingBox();
      assert(strip, 'The mobile week strip must be measurable');
      const start = direction === 1 ? 0.75 : 0.2;
      const end = direction === 1 ? 0.2 : 0.75;
      await page.mouse.move(
        strip.x + strip.width * start,
        strip.y + strip.height / 2,
      );
      await page.mouse.down();
      await page.mouse.move(
        strip.x + strip.width * end,
        strip.y + strip.height / 2,
        { steps: 8 },
      );
      await page.mouse.up();
      await page.locator(`[data-week-date="${expectedDate}"]`).waitFor();
      await selectLayout('Board');
    }
    assert.equal(
      await page.getByRole('group', { name: 'Week layout' }).count(),
      0,
    );
    assert.equal(await page.getByText('Agenda', { exact: true }).count(), 0);
    assert.equal(
      await page.getByText('Try week layouts', { exact: true }).count(),
      0,
    );
    await page.locator('[data-week-date="2026-10-05"]').click();
    await page
      .locator('[data-week-date="2026-10-05"][aria-selected="true"]')
      .waitFor();
    assert.equal(await page.locator('[data-today-dot]').count(), 0);
    assert.equal(
      await page.locator('.upcoming-day-list .task-name').count(),
      14,
    );
    if (width > 760) {
      const list = page.locator('.upcoming-day-list');
      await page.setViewportSize({ width, height: 1200 });
      const from = await list
        .getByRole('button', { name: 'Task: Week task 6', exact: true })
        .boundingBox();
      assert(from, 'Drag source must be measurable');
      const dragX = from.x + from.width / 2;
      await page.mouse.move(dragX, from.y + from.height / 2);
      await page.mouse.down();
      await page.mouse.move(dragX, from.y + from.height / 2 + 15, { steps: 3 });
      await page.locator('.task-drag-preview').waitFor({ timeout: 5000 });
      const to = await list
        .locator('[data-task-id="task-20"] > .task-row')
        .boundingBox();
      assert(to, 'Drag destination must be measurable');
      assert(
        to.y + to.height < 1200,
        'Drag destination must be in the viewport',
      );
      await page.mouse.move(dragX, to.y + to.height - 3, { steps: 15 });
      await page
        .locator('.task-drag-preview output')
        .getByText(/Week task 21/)
        .waitFor({ timeout: 5000 });
      const reordered = waitForWorkspaceResult(
        page,
        (call) => call.operation === 'taskUpdate',
      );
      await page.mouse.up();
      await reordered;
      assert.equal(writes.length, 1, 'One reorder must save one rank');
      assert.deepEqual(Object.keys(writes[0].body), ['position']);
      assert.equal(writes[0].path, '/api/tasks/task-5');
      const source = await list
        .getByRole('button', { name: 'Task: Week task 6', exact: true })
        .boundingBox();
      assert(source, 'Drag source must be measurable');
      const cancelX = source.x + source.width / 2;
      await page.mouse.move(cancelX, source.y + source.height / 2);
      await page.mouse.down();
      await page.mouse.move(cancelX, source.y + source.height / 2 + 15, {
        steps: 3,
      });
      await page.mouse.move(10, 100, { steps: 15 });
      await page.mouse.up();
      await page.waitForTimeout(150);
      assert.equal(writes.length, 1, 'Outside drop must cancel');
      await page.setViewportSize({ width, height: 850 });
    }
    const savedOrder = await page
      .locator('.upcoming-day-list .task-name')
      .allTextContents();
    const beforeLayouts = writes.length;
    await page.evaluate(() => window.scrollTo(0, 350));
    await page.waitForTimeout(100);
    const dayScroll = await page.evaluate(() => scrollY);
    if (width > 760) {
      const rail = await dayTabs.boundingBox();
      assert(rail, 'The day rail must remain measurable after scrolling');
      assert(
        Math.abs(rail.y - 24) < 2,
        'The rail must stay available while the task list scrolls',
      );
    }
    // Switch via keyboard without scrolling the header button into view.
    await selectLayout('Board');
    assert.equal(await page.locator('.upcoming-column').count(), 7);
    await page.locator('.upcoming-board').evaluate((el) => {
      el.scrollLeft = 420;
    });
    await page.waitForTimeout(100);
    const boardScroll = await page
      .locator('.upcoming-board')
      .evaluate((el) => el.scrollLeft);
    await selectLayout('Day');
    assert.equal(await page.evaluate(() => scrollY), dayScroll);
    await selectLayout('Board');
    assert.equal(
      await page.locator('.upcoming-board').evaluate((el) => el.scrollLeft),
      boardScroll,
    );
    assert.equal(writes.length, beforeLayouts);
    if (width > 760)
      await page
        .getByRole('button', { name: 'Next week', exact: true })
        .click();
    else await swipeWeek(1, '2026-10-12');
    await page.locator('.upcoming-column[data-date="2026-10-12"]').waitFor();
    assert.equal(
      await page.locator('.upcoming-column').first().getAttribute('data-date'),
      '2026-10-12',
    );
    if (width > 760)
      await page.getByRole('button', { name: /Jump to today/ }).click();
    else await swipeWeek(-1, '2026-10-05');
    await page.locator('.upcoming-column[data-date="2026-10-05"]').waitFor();
    if (width > 760) {
      await page
        .locator('.upcoming-column')
        .last()
        .getByRole('button', { name: /Add task for/ })
        .click();
      await page
        .getByRole('textbox', { name: 'Task name', exact: true })
        .fill('Sunday capture');
      const created = waitForWorkspaceResult(
        page,
        (call) =>
          call.operation === 'taskCreate' &&
          call.body?.title === 'Sunday capture',
      );
      await page
        .locator('.task-composer')
        .getByRole('button', { name: 'Add task', exact: true })
        .click();
      await created;
    } else {
      assert.equal(
        await page.getByRole('button', { name: /Add task for/ }).count(),
        0,
      );
      assert.equal(await page.locator('.task-composer').count(), 0);
      await selectLayout('Day');
      await page.locator('[data-week-date="2026-10-11"]').click();
      await page
        .locator('[data-week-date="2026-10-11"][aria-selected="true"]')
        .waitFor();
      assert.equal(
        await page.getByRole('button', { name: /Add task for/ }).count(),
        0,
      );
      await page.locator('.mobile-fab').click();
      await page.locator('.task-mobile-drawer').waitFor();
      await page
        .getByRole('textbox', { name: 'Task name', exact: true })
        .fill('Sunday capture');
      const created = waitForWorkspaceResult(
        page,
        (call) =>
          call.operation === 'taskCreate' &&
          call.body?.title === 'Sunday capture',
      );
      await page
        .getByRole('button', { name: 'Create task', exact: true })
        .click();
      await page.locator('.task-editor-form').waitFor({ state: 'hidden' });
      await created;
    }
    assert(
      writes.some(
        (write) =>
          write.body?.title === 'Sunday capture' &&
          write.body?.date === '2026-10-11',
      ),
    );
    await selectLayout('Day');
    for (const theme of ['light', 'dark']) {
      await page.evaluate((theme) => {
        localStorage.setItem('myactivity-theme', theme);
        window.dispatchEvent(new Event('myactivity-theme-change'));
      }, theme);
      await page.waitForTimeout(200);
      await checkPalette(page);
      await options.click();
      await page.screenshot({
        animations: 'disabled',
        path: `outputs/week-browser/${width}-${theme}-options.png`,
      });
      await page.keyboard.press('Escape');
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
      );
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({
        animations: 'disabled',
        path: `outputs/week-browser/${width}-${theme}.png`,
      });
      await selectLayout('Board');
      await page.screenshot({
        animations: 'disabled',
        path: `outputs/week-browser/${width}-${theme}-board.png`,
      });
      await selectLayout('Day');
      for (const kind of ['plan', 'review'] as const) {
        await page
          .getByRole('button', { name: `Weekly ${kind}`, exact: true })
          .click();
        const dialog = page.getByRole('dialog', {
          name: new RegExp(`^Weekly ${kind} ·`),
        });
        await dialog.getByRole('button', { name: 'Edit', exact: true }).click();
        const editor = dialog.getByRole('textbox', {
          name: `Weekly ${kind} text`,
          exact: true,
        });
        const draft =
          kind === 'plan'
            ? '# This week\n\nMake steady progress on the work that matters.\n\n- [ ] Finish the release notes\n- [ ] Leave time for a careful review'
            : '# Looking back\n\nThe smaller scope helped us finish.\n\n## Carry forward\n\nProtect a quiet morning for the next release.';
        await editor.fill(
          draft + (theme === 'dark' ? '\n\nNext: keep the same pace.' : ''),
        );
        await page.screenshot({
          animations: 'disabled',
          path: `outputs/week-browser/${width}-${theme}-${kind}.png`,
        });
        await dialog
          .getByRole('button', { name: 'Preview', exact: true })
          .click();
        await dialog
          .getByRole('region', { name: `Weekly ${kind} preview` })
          .waitFor();
        if (kind === 'plan')
          await dialog
            .getByRole('checkbox', { name: 'Mark todo done' })
            .first()
            .click();
        const footer = await dialog.locator('footer').boundingBox();
        assert(footer, 'Save footer must be measurable');
        assert(
          footer.y + footer.height <= 850,
          'Save footer must remain visible',
        );
        const saveNote = () =>
          waitForWorkspaceResult(
            page,
            (call) =>
              call.operation === 'weekUpdate' &&
              typeof call.body?.[kind] === 'string',
          );
        failNoteSave = theme === 'light' && kind === 'plan';
        const saved = saveNote();
        await dialog
          .getByRole('button', { name: `Save ${kind}`, exact: true })
          .click();
        await dialog.waitFor({ state: 'hidden' });
        const result = await saved;
        assert.equal(
          result.status,
          theme === 'light' && kind === 'plan' ? 400 : 200,
        );
        if (result.status === 400) {
          const failed = page
            .locator('[data-sonner-toast]')
            .filter({ hasText: 'Test save failed' });
          await failed.waitFor({ state: 'attached' });
          const retried = saveNote();
          await page
            .getByRole('button', { name: 'Couldn’t sync · Retry', exact: true })
            .first()
            .click();
          assert.equal((await retried).status, 200);
        }
        assert(
          weeklyNotes['2026-10-05'][kind].includes(
            kind === 'plan' ? '- [x]' : '# Looking back',
          ),
        );
      }
    }
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: 'Week 41', exact: true }).waitFor();
    assert.equal(await page.locator('.upcoming-day-list').count(), 1);
    await page.locator('[data-week-date="2026-10-05"]').click();
    await page
      .locator('[data-week-date="2026-10-05"][aria-selected="true"]')
      .waitFor();
    assert.deepEqual(
      await page.locator('.upcoming-day-list .task-name').allTextContents(),
      savedOrder,
    );
    if (width > 760) {
      async function hoverRailDay(taskNumber: number, date: string) {
        const selected = await dayTabs
          .getByRole('tab', { selected: true })
          .getAttribute('data-week-date');
        const source = await page
          .locator('.upcoming-day-list')
          .getByRole('button', {
            name: `Task: Week task ${taskNumber}`,
            exact: true,
          })
          .boundingBox();
        const destination = page.locator(`[data-week-date="${date}"]`);
        const target = await destination.boundingBox();
        assert(source && target, 'Task and rail day must be measurable');
        const x = source.x + source.width / 2;
        const y = source.y + source.height / 2;
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x, y + 15, { steps: 3 });
        await page.mouse.move(
          target.x + target.width / 2,
          target.y + target.height / 2,
          { steps: 15 },
        );
        await page
          .locator(`[data-week-date="${date}"][data-drop-active="true"]`)
          .waitFor();
        const preview = await page.locator('.task-drag-preview').boundingBox();
        assert(
          preview && preview.x >= target.x + target.width + 12,
          'The drag preview must leave the target day visible',
        );
        assert.equal(
          await dayTabs
            .getByRole('tab', { selected: true })
            .getAttribute('data-week-date'),
          selected,
          'Hovering a rail day must keep the current day open',
        );
      }
      const beforeRail = writes.length;
      await hoverRailDay(6, '2026-10-05');
      await page.mouse.up();
      await page.waitForTimeout(150);
      assert.equal(writes.length, beforeRail, 'Same-day drop must be a no-op');

      await hoverRailDay(1, '2026-10-06');
      await page.keyboard.press('Escape');
      await page.mouse.up();
      assert.equal(await dayTabs.locator('[data-drop-active]').count(), 0);
      assert.equal(writes.length, beforeRail, 'Escape must cancel a rail drop');

      async function moveToRailDay(taskNumber: number, date: string) {
        const before = writes.length;
        const taskId = `task-${taskNumber - 1}`;
        const previous = { ...tasks.find((task) => task.id === taskId)! };
        await hoverRailDay(taskNumber, date);
        await page
          .getByText(`Move to Oct ${Number(date.slice(-2))}`, {
            exact: true,
          })
          .waitFor();
        if (taskNumber === 1)
          await page.screenshot({
            animations: 'disabled',
            path: 'outputs/week-browser/1280-day-rail-drop.png',
          });
        const saved = waitForWorkspaceResult(
          page,
          (call) =>
            call.operation === 'taskUpdate' && call.params.id === taskId,
        );
        await page.mouse.up();
        await saved;
        assert.equal(writes.length, before + 1);
        assert.deepEqual(writes.at(-1), {
          path: `/api/tasks/${taskId}`,
          body: { date },
        });
        assert.deepEqual(
          tasks.find((task) => task.id === taskId),
          {
            ...previous,
            date,
          },
          'A rail drop must preserve project, time, completion and order',
        );
        assert.equal(
          await dayTabs
            .getByRole('tab', { selected: true })
            .getAttribute('data-week-date'),
          '2026-10-05',
          'Dropping must keep Monday open',
        );
        assert.equal(
          await page
            .locator(`.upcoming-day-list [data-task-id="${taskId}"]`)
            .count(),
          0,
        );
      }
      const previousSubtask = {
        ...tasks.find((task) => task.id === 'subtask')!,
      };
      await moveToRailDay(1, '2026-10-06');
      assert.deepEqual(
        tasks.find((task) => task.id === 'subtask'),
        previousSubtask,
      );
      assert.equal(
        await page
          .locator('[data-week-date="2026-10-10"]')
          .getAttribute('aria-label'),
        'Saturday, October 10, 0 tasks',
      );
      await moveToRailDay(11, '2026-10-10');
      assert.equal(
        await page
          .locator('[data-week-date="2026-10-10"]')
          .getAttribute('aria-label'),
        'Saturday, October 10, 1 task',
      );
      await page.reload({ waitUntil: 'networkidle' });
      await page.locator('[data-week-date="2026-10-06"]').click();
      await page
        .locator(
          '.upcoming-day-list [data-task-id="task-0"] [data-subtask-id="subtask"]',
        )
        .waitFor();
      await page.locator('[data-week-date="2026-10-10"]').click();
      await page
        .locator('.upcoming-day-list')
        .getByRole('button', {
          name: 'Task: Week task 11',
          exact: true,
        })
        .waitFor();
      assert.equal(await page.locator('[data-today-dot]').count(), 0);
      console.log(
        'PASS rail date drops, unchanged selection, cancel, no-op and reload',
      );
    }
    assert.deepEqual(errors, []);
    console.log(
      `PASS Day / Board, drag persistence, palette and weekly dialogs at ${width}px`,
    );
    await context.close();
  }
} finally {
  await browser.close();
}
