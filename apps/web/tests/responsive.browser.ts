import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser } from 'playwright';
import {
  checkPalette,
  checkAppearance,
} from './visual-checks.browser.ts';

const stamp = '2026-10-06T10:00:00Z';

interface ResponsiveTask {
  id: string;
  title: string;
  position: number;
  notes: string;
  projectId: string | null;
  parentId: string | null;
  date: string | null;
  time: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  [key: string]: unknown;
}

const task = (
  id: string,
  title: string,
  position: number,
  extra: Partial<ResponsiveTask> = {},
): ResponsiveTask => ({
  id,
  title,
  position,
  notes: '',
  projectId: null,
  parentId: null,
  date: null,
  time: null,
  completedAt: null,
  createdAt: stamp,
  updatedAt: stamp,
  ...extra,
});

interface ResponsiveWrite {
  id: string;
  method: string;
  body: Record<string, unknown>;
}

export async function checkResponsiveWorkflows(
  browser: Browser,
  baseURL: string,
): Promise<void> {
  await mkdir('.impeccable/review', { recursive: true });
  for (const width of [1280, 390]) {
    const context = await browser.newContext({
      viewport: { width, height: width > 760 ? 900 : 844 },
      isMobile: width <= 760,
      hasTouch: width <= 760,
    });
    const page = await context.newPage();
    page.setDefaultNavigationTimeout(60000);
    page.setDefaultTimeout(10000);
    await page.clock.setFixedTime(new Date(stamp));
    const tasks: ResponsiveTask[] = [
      task('first', 'Review the release plan', 0, {
        date: '2026-10-06',
        time: '09:30',
      }),
      task('second', 'Clean up the API responses', 1024),
      task('third', 'Write the migration notes', 2048),
      task('fourth', 'Polish the onboarding flow', 3072, {
        date: '2026-10-06',
        time: '17:00',
      }),
      task('project-task', 'Ship the profile screen', 4096, {
        projectId: 'project',
        date: '2026-10-06',
      }),
      task('project-child', 'Check keyboard navigation', 0, {
        projectId: 'project',
        parentId: 'project-task',
      }),
      task('project-child-completed', 'Verify the saved filters', 1024, {
        projectId: 'project',
        parentId: 'project-task',
        completedAt: '2026-10-06T07:45:00Z',
      }),
      task('completed-week', 'Send the weekly progress update', 5120, {
        projectId: 'project',
        date: '2026-10-06',
        time: '11:45',
        completedAt: '2026-10-06T08:15:00Z',
      }),
    ];
    const writes: ResponsiveWrite[] = [];
    const gates = new Map<string, (value: boolean) => void>();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('response', (response) => {
      if (
        response.status() >= 400 &&
        !new URL(response.url()).pathname.startsWith('/api/')
      )
        errors.push(`${response.status()} ${response.url()}`);
    });
    await page.route('**/api/**', async (route) => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      const method = request.method();
      if (path === '/api/me')
        return route.fulfill({
          json: { user: { id: 'tester', email: 'developer@example.test' } },
        });
      if (path === '/api/projects')
        return route.fulfill({
          json: {
            projects: [
              {
                id: 'project',
                name: 'Personal workspace',
                color: 'green',
                position: 0,
              },
            ],
          },
        });
      if (path.startsWith('/api/weeks/')) {
        const weekStart = path.split('/').at(-1);
        return route.fulfill({
          json: {
            weeklyNote: {
              weekStart,
              plan: '',
              review: '',
              updatedAt: null,
            },
          },
        });
      }
      if (method === 'GET')
        return route.fulfill({
          json: path.endsWith('/attachments') ? { attachments: [] } : { tasks },
        });
      const id = path.split('/').at(-1) as string;
      const body = request.postDataJSON() as Record<string, unknown>;
      writes.push({ id, method, body });
      const result = await new Promise<boolean>((resolve) =>
        gates.set(method + ':' + id, resolve),
      );
      if (!result)
        return route.fulfill({
          status: 500,
          json: { error: 'Simulated save failure' },
        });
      if (method === 'DELETE')
        tasks.splice(
          tasks.findIndex((task) => task.id === id),
          1,
        );
      if (method === 'PATCH')
        Object.assign(
          tasks.find((task) => task.id === id)!,
          body,
        );
      return route.fulfill({ json: { ok: true } });
    });
    const waitForGate = (key: string): Promise<void> =>
      page
        .waitForFunction(() => true)
        .then(async () => {
          for (let i = 0; i < 100 && !gates.has(key); i++)
            await new Promise((resolve) => setTimeout(resolve, 20));
          assert(gates.has(key), `Missing request ${key}`);
        });
    const screenshot = async (name: string): Promise<void> => {
      await page.waitForTimeout(250);
      await page.screenshot({ path: `.impeccable/review/${name}.png` });
    };
    async function actions(title: string, action: string): Promise<void> {
      if (width > 760 && action === 'delete') {
        await page
          .getByRole('button', { name: 'Task: ' + title, exact: true })
          .hover();
        await page
          .getByRole('button', { name: 'Delete ' + title, exact: true })
          .click();
      } else {
        await page
          .getByRole('button', { name: 'Task: ' + title, exact: true })
          .click();
        if (action === 'delete')
          await page
            .getByRole('button', { name: 'Delete task', exact: true })
            .click();
      }
    }
    try {
      await page.goto(baseURL, { waitUntil: 'domcontentloaded' });
      await page.locator('.app-shell').waitFor();
      if (width <= 760)
        await page
          .getByRole('navigation', { name: 'Mobile navigation' })
          .getByRole('button', { name: 'Someday', exact: true })
          .click();
      else {
        const expand = page.getByRole('button', {
          name: 'Expand sidebar',
          exact: true,
        });
        if (await expand.isVisible()) await expand.click();
        await page
          .getByRole('navigation', { name: 'Task lists' })
          .getByRole('button', { name: /^Someday/ })
          .click();
      }
      await page
        .getByRole('button', { name: 'Task: ' + tasks[0].title, exact: true })
        .waitFor();
      await page.evaluate(() => document.fonts.ready);
      await checkAppearance(page, screenshot);
      if (width <= 760)
        await page
          .getByRole('navigation', { name: 'Mobile navigation' })
          .getByRole('button', { name: 'Someday', exact: true })
          .click();
      else {
        const expand = page.getByRole('button', {
          name: 'Expand sidebar',
          exact: true,
        });
        if (await expand.isVisible()) await expand.click();
        await page
          .getByRole('navigation', { name: 'Task lists' })
          .getByRole('button', { name: /^Someday/ })
          .click();
      }
      await checkPalette(page);
      await screenshot(width > 760 ? 'desktop' : 'mobile');
      if (width > 760) {
        await page
          .getByRole('button', { name: 'Task: ' + tasks[0].title, exact: true })
          .hover();
        await screenshot('desktop-task-actions');
      } else {
        await page
          .getByRole('button', { name: 'Task: ' + tasks[0].title, exact: true })
          .click();
        await screenshot('mobile-task-actions');
        await page.getByRole('button', { name: 'Cancel', exact: true }).click();
      }
      if (width > 760) {
        await page
          .getByRole('button', { name: 'Add project', exact: true })
          .click();
        await page
          .getByRole('textbox', { name: 'Project name', exact: true })
          .fill('Developer tools');
        await screenshot('desktop-project-editor');
        await page.getByRole('button', { name: 'Cancel', exact: true }).click();
      }
      await actions(tasks[0].title, 'delete');
      await screenshot(width > 760 ? 'desktop-delete' : 'mobile-delete');
      await page
        .getByRole('button', { name: 'Delete task', exact: true })
        .click();
      await waitForGate('DELETE:first');
      await actions(tasks[1].title, 'delete');
      assert(
        await page
          .getByRole('button', { name: 'Delete task', exact: true })
          .isEnabled(),
        'The second deletion inherited unrelated loading state',
      );
      assert(
        await page
          .getByRole('button', { name: 'Keep task', exact: true })
          .isEnabled(),
      );
      await page
        .getByRole('button', { name: 'Delete task', exact: true })
        .click();
      await waitForGate('DELETE:second');
      await page
        .getByRole('checkbox', {
          name: 'Complete task: ' + tasks[2].title,
          exact: true,
        })
        .click();
      await waitForGate('PATCH:third');
      await page
        .getByRole('button', { name: 'Task: ' + tasks[3].title, exact: true })
        .click();
      assert(
        await page
          .getByRole('button', {
            name: 'Save changes',
            exact: true,
          })
          .isEnabled(),
        'Unrelated saves blocked the task editor',
      );
      await screenshot(width > 760 ? 'desktop-editor' : 'mobile-editor');
      await page
        .getByRole('button', { name: 'Move to project', exact: true })
        .click();
      await screenshot(
        width > 760 ? 'desktop-project-picker' : 'mobile-project-picker',
      );
      await page
        .getByRole('dialog', { name: 'Choose project' })
        .getByRole('option', { name: 'Someday', exact: true })
        .click();
      await page
        .getByLabel('Notes', { exact: true })
        .fill('Keep this edit when an unrelated deletion fails.');
      await page
        .getByRole('button', { name: 'Save changes', exact: true })
        .click();
      await waitForGate('PATCH:fourth');
      // The current editor keeps its draft locked while its own save is pending.
      assert.equal(
        await page
          .getByRole('button', { name: 'Cancel', exact: true })
          .isDisabled(),
        true,
      );
      gates.get('DELETE:first')?.(false);
      await page
        .getByText('Simulated save failure', { exact: true })
        .waitFor({ state: width > 760 ? 'visible' : 'attached' });
      const fourthSaved = page.waitForResponse((response) =>
        response.url().endsWith('/api/tasks/fourth'),
      );
      gates.get('PATCH:fourth')?.(true);
      await fourthSaved;
      await page.locator('.task-editor-form').waitFor({ state: 'hidden' });
      await page
        .getByRole('button', {
          name: 'Task: Review the release plan',
          exact: true,
        })
        .waitFor();
      await page
        .getByRole('button', {
          name: 'Task: Review the release plan',
          exact: true,
        })
        .click();
      assert(
        await page
          .getByRole('button', { name: 'Save changes', exact: true })
          .isEnabled(),
      );
      assert(
        await page.locator('.task-editor-form').isVisible(),
        'The newly opened task editor must remain visible',
      );
      await page.getByRole('button', { name: 'Cancel', exact: true }).click();
      if (width > 760) {
        const source = await page
          .getByRole('button', {
            name: 'Task: Review the release plan',
            exact: true,
          })
          .boundingBox();
        const destination = await page
          .getByRole('navigation', { name: 'Projects', exact: true })
          .getByRole('button', { name: /Personal workspace/ })
          .boundingBox();
        assert(source, 'Drag source must be measurable');
        assert(destination, 'Drag destination must be measurable');
        await page.mouse.move(source.x + 30, source.y + 14);
        await page.mouse.down();
        await page.mouse.move(source.x + 50, source.y + 20, { steps: 4 });
        await page.mouse.move(destination.x + 60, destination.y + 18, {
          steps: 12,
        });
        await page.mouse.up();
        await waitForGate('PATCH:first');
        // dnd-kit suppresses clicks for 50ms after a pointer drag ends.
        await page.waitForTimeout(60);
        assert.deepEqual(writes.at(-1)?.body, { projectId: 'project' });
        await page
          .getByRole('button', {
            name: 'Task: Polish the onboarding flow',
            exact: true,
          })
          .click();
        assert(
          await page
            .getByRole('button', { name: 'Save changes', exact: true })
            .isEnabled(),
          'Dragging another task blocked the editor',
        );
        await page.getByRole('button', { name: 'Cancel', exact: true }).click();
        gates.get('PATCH:first')?.(true);
      }
      gates.get('DELETE:second')?.(true);
      gates.get('PATCH:third')?.(true);
      await page
        .getByRole('status')
        .filter({ hasText: 'Saving' })
        .waitFor({ state: 'hidden' });
      assert.equal(
        writes.length,
        width > 760 ? 5 : 4,
        'Ordinary edits generated unrelated position writes',
      );
      assert.deepEqual(writes.find((write) => write.id === 'fourth')?.body, {
        notes: 'Keep this edit when an unrelated deletion fails.',
      });
      assert.equal(
        tasks.find((task) => task.id === 'fourth')?.notes,
        'Keep this edit when an unrelated deletion fails.',
      );
      assert(!tasks.some((task) => task.id === 'second'));
      assert(tasks.find((task) => task.id === 'third')?.completedAt);
      if (width > 760)
        await page
          .getByRole('navigation', { name: 'Projects', exact: true })
          .getByRole('button', { name: /Personal workspace/ })
          .click();
      else {
        await page
          .getByRole('navigation', { name: 'Mobile navigation' })
          .getByRole('button', { name: 'Projects', exact: true })
          .click();
        await page.getByRole('link', { name: /Personal workspace/ }).click();
      }
      await screenshot(
        width > 760 ? 'desktop-project-list' : 'mobile-project-list',
      );
      await page
        .getByRole('button', { name: 'More page options', exact: true })
        .click();
      await page
        .getByRole('menuitemradio', { name: 'Kanban', exact: true })
        .click();
      await screenshot(width > 760 ? 'desktop-board' : 'mobile-board');
      if (width > 760)
        await page
          .getByRole('navigation', { name: 'Task lists' })
          .getByRole('button', { name: 'Next 7 days' })
          .click();
      else
        await page
          .getByRole('navigation', { name: 'Mobile navigation' })
          .getByRole('button', { name: 'Today', exact: true })
          .click();
      // Calendar shell (plans/05 Phase 2): the counted nav lands on the
      // calendar route's week view with the shell chrome around it.
      await page.locator('[data-calendar-view="week"]').waitFor();
      assert.equal(new URL(page.url()).pathname, '/calendar');
      assert.equal(new URL(page.url()).searchParams.get('view'), 'week');
      await screenshot(width > 760 ? 'desktop-week' : 'mobile-week');
      if (width > 760) {
        // Toolbar switcher, keyboard and period stepping share one URL state.
        await page
          .getByRole('button', { name: 'Month view', exact: true })
          .click();
        await page.locator('[data-calendar-view="month"]').waitFor();
        await page.keyboard.press('d');
        await page.locator('[data-calendar-view="day"]').waitFor();
        await page
          .getByRole('button', { name: 'Next period', exact: true })
          .click();
        await page.waitForURL(/date=\d{4}-\d{2}-\d{2}/);
        await screenshot('desktop-calendar-day');
      }
      // Old /week bookmarks keep working through the redirect (plans/05 §4.5).
      await page.goto(baseURL + '/week?date=2026-10-06', {
        waitUntil: 'domcontentloaded',
      });
      await page.locator('[data-calendar-view="week"]').waitFor();
      assert.equal(
        new URL(page.url()).searchParams.get('date'),
        '2026-10-06',
      );
      // Someday keeps its page options, including hide completed, in the new
      // shell.
      if (width > 760)
        await page
          .getByRole('navigation', { name: 'Task lists' })
          .getByRole('button', { name: /^Someday/ })
          .click();
      else
        await page
          .getByRole('navigation', { name: 'Mobile navigation' })
          .getByRole('button', { name: 'Someday', exact: true })
          .click();
      await page
        .getByRole('button', {
          name: 'Task: Write the migration notes',
          exact: true,
        })
        .waitFor();
      await page
        .getByRole('button', { name: 'More page options', exact: true })
        .click();
      await page
        .getByRole('menuitemcheckbox', { name: 'Hide completed', exact: true })
        .click();
      await page
        .getByRole('button', {
          name: 'Task: Write the migration notes',
          exact: true,
        })
        .waitFor({ state: 'hidden' });
      await screenshot(
        width > 760 ? 'desktop-completed-hidden' : 'mobile-completed-hidden',
      );
      await page.keyboard.press('Escape');
      await page
        .getByRole('button', { name: 'More page options', exact: true })
        .click();
      await page
        .getByRole('menuitemcheckbox', { name: 'Hide completed', exact: true })
        .click();
      await page
        .getByRole('button', {
          name: 'Task: Write the migration notes',
          exact: true,
        })
        .waitFor();
      assert.deepEqual(errors, []);
      console.log(`Responsive workflows passed at ${width}px`);
    } finally {
      await context.close();
    }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXECUTABLE_PATH,
  });
  try {
    await checkResponsiveWorkflows(
      browser,
      process.env.BROWSER_BASE_URL || 'http://localhost:3000',
    );
  } finally {
    await browser.close();
  }
}
