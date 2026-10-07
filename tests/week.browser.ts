// Run against pnpm dev. All API traffic is mocked; no account data is modified.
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
    tasks.push({
      ...tasks[0],
      id: 'subtask',
      parentId: 'task-0',
      title: 'Check the details',
    });
    await page.route('**/api/**', async (route) => {
      const req = route.request();
      const path = new URL(req.url()).pathname;
      if (!['GET', 'HEAD'].includes(req.method()))
        writes.push({ path, body: req.postDataJSON() as Record<string, unknown> });
      if (req.method() === 'PATCH' && path.startsWith('/api/tasks/')) {
        const row = tasks.find(
          (task) => task.id === decodeURIComponent(path.split('/').at(-1) ?? ''),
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
              status: 500,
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
    await page.goto(process.env.BROWSER_BASE_URL || 'http://127.0.0.1:3000', {
      waitUntil: 'networkidle',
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
      assert.equal(
        await page
          .getByRole('navigation', { name: 'Mobile navigation' })
          .getByRole('button')
          .count(),
        4,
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
    assert.equal(
      await page.locator('.upcoming-day-list .task-name').count(),
      14,
    );
    if (width > 760) {
      const list = page.locator('.upcoming-day-list');
      const from = await list
        .getByRole('button', { name: 'Task: Week task 6', exact: true })
        .boundingBox();
      const to = await list
        .getByRole('button', { name: 'Task: Week task 21', exact: true })
        .boundingBox();
      assert(from, 'Drag source must be measurable');
      assert(to, 'Drag destination must be measurable');
      await page.mouse.move(from.x + 250, from.y + 10);
      await page.mouse.down();
      await page.mouse.move(from.x + 250, from.y + 25, { steps: 3 });
      await page.mouse.move(from.x + 250, to.y + 17, { steps: 15 });
      await page.mouse.up();
      await page.waitForTimeout(250);
      assert.equal(writes.length, 1, 'One reorder must save one rank');
      assert.deepEqual(Object.keys(writes[0].body), ['position']);
      assert.equal(writes[0].path, '/api/tasks/task-5');
      const source = await list
        .getByRole('button', { name: 'Task: Week task 6', exact: true })
        .boundingBox();
      assert(source, 'Drag source must be measurable');
      await page.mouse.move(source.x + 80, source.y + 10);
      await page.mouse.down();
      await page.mouse.move(source.x + 80, source.y + 25, { steps: 3 });
      await page.mouse.move(10, 100, { steps: 15 });
      await page.mouse.up();
      await page.waitForTimeout(150);
      assert.equal(writes.length, 1, 'Outside drop must cancel');
    }
    const savedOrder = await page
      .locator('.upcoming-day-list .task-name')
      .allTextContents();
    const beforeLayouts = writes.length;
    await page.evaluate(() => window.scrollTo(0, 350));
    await page.waitForTimeout(100);
    const dayScroll = await page.evaluate(() => scrollY);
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
    await page.getByRole('button', { name: 'Next week', exact: true }).click();
    assert.equal(
      await page.locator('.upcoming-column').first().getAttribute('data-date'),
      '2026-10-12',
    );
    await page.getByRole('button', { name: /Jump to today/ }).click();
    await page
      .locator('.upcoming-column')
      .last()
      .getByRole('button', { name: /Add task for/ })
      .click();
    await page
      .getByRole('textbox', { name: 'Task name', exact: true })
      .fill('Sunday capture');
    await page
      .locator('.task-composer')
      .getByRole('button', { name: 'Add task', exact: true })
      .click();
    await page.waitForTimeout(200);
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
        localStorage.setItem('todo-theme', theme);
        window.dispatchEvent(new Event('todo-theme-change'));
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
          name: `Weekly ${kind}`,
          exact: true,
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
        if (theme === 'light' && kind === 'plan') {
          failNoteSave = true;
          await dialog
            .getByRole('button', { name: 'Save plan', exact: true })
            .click();
          await dialog
            .getByRole('alert')
            .getByText(/Test save failed/)
            .waitFor();
          assert(await dialog.isVisible());
        }
        const footer = await dialog.locator('footer').boundingBox();
        assert(footer, 'Save footer must be measurable');
        assert(
          footer.y + footer.height <= 850,
          'Save footer must remain visible',
        );
        await dialog
          .getByRole('button', { name: `Save ${kind}`, exact: true })
          .click();
        await dialog.waitFor({ state: 'hidden' });
        assert(
          weeklyNotes['2026-10-05'][kind].includes(
            kind === 'plan' ? '- [x]' : '# Looking back',
          ),
        );
      }
    }
    assert.deepEqual(errors, []);
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Week 41', exact: true }).waitFor();
    assert.equal(await page.locator('.upcoming-day-list').count(), 1);
    await page.locator('[data-week-date="2026-10-05"]').click();
    assert.deepEqual(
      await page.locator('.upcoming-day-list .task-name').allTextContents(),
      savedOrder,
    );
    console.log(
      `PASS Day / Board, drag persistence, palette and weekly dialogs at ${width}px`,
    );
    await context.close();
  }
} finally {
  await browser.close();
}
