import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser } from 'playwright';
import { dayKey } from '@myactivity/shared/domain/dates';
import { checkPalette, checkAppearance } from './visual-checks.browser.ts';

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
      serviceWorkers: 'block',
    });
    const page = await context.newPage();
    page.setDefaultNavigationTimeout(60000);
    page.setDefaultTimeout(10000);
    const today = dayKey();
    const tasks: ResponsiveTask[] = [
      task('first', 'Review the release plan', 0, {
        date: today,
        time: '09:30',
      }),
      task('second', 'Clean up the API responses', 1024),
      task('third', 'Write the migration notes', 2048),
      task('fourth', 'Polish the onboarding flow', 3072, {
        date: today,
        time: '17:00',
      }),
      task('project-task', 'Ship the profile screen', 4096, {
        projectId: 'project',
        date: today,
      }),
      task('project-child', 'Check keyboard navigation', 0, {
        projectId: 'project',
        parentId: 'project-task',
      }),
      task('project-child-completed', 'Verify the saved filters', 1024, {
        projectId: 'project',
        parentId: 'project-task',
        completedAt: new Date(Date.now() - 86_400_000).toISOString(),
      }),
      task('completed-week', 'Send the weekly progress update', 5120, {
        projectId: 'project',
        date: today,
        time: '11:45',
        completedAt: new Date(Date.now() - 3_600_000).toISOString(),
      }),
    ];
    const writes: ResponsiveWrite[] = [];
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.text().startsWith('DBG-')) console.log(message.text());
    });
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
      if (path === '/api/sync')
        return route.fulfill({
          json: new URL(request.url()).searchParams.has('since')
            ? {
                cursor: 1,
                tasks: [],
                projects: [],
                deletedTaskIds: [],
                deletedProjectIds: [],
                hasAttachments: {},
              }
            : {
                tasks,
                projects: [
                  {
                    id: 'project',
                    name: 'Personal workspace',
                    color: 'green',
                    position: 0,
                  },
                ],
                notes: [],
                cursor: 1,
              },
        });
      if (method === 'GET')
        return route.fulfill({
          json: path.endsWith('/attachments') ? { attachments: [] } : { tasks },
        });
      const id = path.split('/').at(-1) as string;
      const body = request.postDataJSON() as Record<string, unknown>;
      writes.push({ id, method, body });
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
    const deleted = (taskId: string): Promise<void> =>
      page
        .waitForFunction(() => true)
        .then(async () => {
          // The staged delete reaches the server after its undo window.
          for (
            let i = 0;
            i < 300 && tasks.some((task) => task.id === taskId);
            i++
          )
            await new Promise((resolve) => setTimeout(resolve, 100));
          assert(
            !tasks.some((task) => task.id === taskId),
            `The staged deletion of ${taskId} never landed`,
          );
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
          .getByRole('button', { name: 'Options for ' + title, exact: true })
          .click();
        await page
          .getByRole('menuitem', { name: 'Delete task', exact: true })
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
      await page.locator('.planner-viewport').waitFor();
      if (width <= 760)
        await page
          .getByRole('navigation', { name: 'Mobile planner navigation' })
          .getByRole('link', { name: 'Inbox' })
          .click();
      else
        await page
          .getByRole('navigation', { name: 'Planner navigation' })
          .getByRole('link', { name: 'Inbox' })
          .click();
      await page
        .getByRole('button', { name: 'Task: ' + tasks[0].title, exact: true })
        .waitFor();
      await page.evaluate(() => document.fonts.ready);
      await checkAppearance(page, screenshot);
      if (width <= 760)
        await page
          .getByRole('navigation', { name: 'Mobile planner navigation' })
          .getByRole('link', { name: 'Inbox' })
          .click();
      else
        await page
          .getByRole('navigation', { name: 'Planner navigation' })
          .getByRole('link', { name: 'Inbox' })
          .click();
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
          .getByRole('button', { name: 'Add project from navigation' })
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
      // The staged delete masks the row immediately and offers Undo for
      // its window; the durable queue settles it on the server.
      await page
        .getByRole('button', { name: 'Task: ' + tasks[0].title, exact: true })
        .waitFor({ state: 'hidden' });
      await deleted('first');
      // A second deletion runs through the editor, whose task binding is
      // explicit; the unrelated saves stay independent.
      console.log(
        'ROWS-PROBE ' +
          JSON.stringify(
            await page
              .getByRole('button', { name: /^Task: / })
              .evaluateAll((nodes) =>
                nodes.map((node) => node.getAttribute('aria-label')),
              ),
          ),
      );
      await page.locator('[data-task-id="second"] [data-task-main]').click();
      await page
        .getByRole('button', { name: 'Delete task', exact: true })
        .click();
      await page
        .getByRole('button', { name: 'Delete task', exact: true })
        .click();
      await page
        .getByRole('button', { name: 'Task: ' + tasks[1].title, exact: true })
        .waitFor({ state: 'hidden' });
      await deleted('second');
      // The editor stays open after a staged delete; Escape closes it.
      await page.keyboard.press('Escape');
      await page.locator('.task-editor-form').waitFor({ state: 'hidden' });
      await page
        .getByRole('checkbox', {
          name: 'Complete task: Write the migration notes',
          exact: true,
        })
        .click();
      for (
        let i = 0;
        i < 100 && !writes.some((write) => write.id === 'third');
        i++
      )
        await page.waitForTimeout(100);
      await page
        .getByRole('button', {
          name: 'Task: Polish the onboarding flow',
          exact: true,
        })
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
        .getByRole('option', { name: 'Inbox', exact: true })
        .click();
      await page
        .getByLabel('Notes', { exact: true })
        .fill('Keep this edit while unrelated saves are in flight.');
      await page
        .getByRole('button', { name: 'Save changes', exact: true })
        .click();
      // The optimistic write queues and the editor closes right away.
      await page.locator('.task-editor-form').waitFor({ state: 'hidden' });
      for (
        let i = 0;
        i < 100 && !writes.some((write) => write.id === 'fourth');
        i++
      )
        await page.waitForTimeout(100);
      await page
        .getByRole('status')
        .filter({ hasText: 'Saving' })
        .waitFor({ state: 'hidden' });
      console.log(
        'WRITES-PROBE ' +
          JSON.stringify(
            writes.map((write) => ({
              id: write.id,
              method: write.method,
              body: write.body,
            })),
          ),
      );
      // Ordinary edits never generate unrelated position writes, and the
      // notes edit lands through the queue (retries included).
      for (
        let i = 0;
        i < 100 && !writes.some((write) => write.id === 'fourth');
        i++
      )
        await page.waitForTimeout(100);
      assert(
        writes.every(
          (write) =>
            !('position' in (write.body ?? {})) || write.method === 'DELETE',
        ),
        'Ordinary edits generated unrelated position writes',
      );
      assert.deepEqual(writes.find((write) => write.id === 'fourth')?.body, {
        notes: 'Keep this edit while unrelated saves are in flight.',
      });
      assert.equal(
        tasks.find((task) => task.id === 'fourth')?.notes,
        'Keep this edit while unrelated saves are in flight.',
      );
      assert(!tasks.some((task) => task.id === 'first'));
      assert(!tasks.some((task) => task.id === 'second'));
      assert(tasks.find((task) => task.id === 'third')?.completedAt);
      if (width > 760)
        await page
          .locator('aside')
          .getByRole('link', { name: /Personal workspace/ })
          .click();
      else {
        await page
          .getByRole('navigation', { name: 'Mobile planner navigation' })
          .getByRole('link', { name: 'Projects' })
          .click();
        await page.getByRole('link', { name: /Personal workspace/ }).click();
      }
      await screenshot(
        width > 760 ? 'desktop-project-list' : 'mobile-project-list',
      );
      if (width > 760)
        await page
          .getByRole('navigation', { name: 'Planner navigation' })
          .getByRole('link', { name: 'Upcoming' })
          .click();
      else
        await page
          .getByRole('navigation', { name: 'Mobile planner navigation' })
          .getByRole('link', { name: 'Upcoming' })
          .click();
      // The planner Upcoming page carries the week columns list.
      await page.locator('[data-week-column]').first().waitFor();
      await screenshot(width > 760 ? 'desktop-week' : 'mobile-week');
      if (width > 760) {
        // The legacy calendar owns the toolbar switcher; keyboard and period
        // stepping share one URL state.
        await page.goto(baseURL + '/calendar?view=week', {
          waitUntil: 'domcontentloaded',
        });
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
      // The /week bookmark lands on Upcoming anchored at its date.
      await page.goto(baseURL + '/week?date=2026-10-06', {
        waitUntil: 'domcontentloaded',
      });
      await page.locator('[data-week-column]').first().waitFor();
      assert.equal(new URL(page.url()).searchParams.get('date'), '2026-10-06');
      // Inbox keeps its page options, including hide completed, in the new
      // shell.
      if (width > 760)
        await page
          .getByRole('navigation', { name: 'Planner navigation' })
          .getByRole('link', { name: 'Inbox' })
          .click();
      else
        await page
          .getByRole('navigation', { name: 'Mobile planner navigation' })
          .getByRole('link', { name: 'Inbox' })
          .click();
      // The completed task folds into the clock-free Completed disclosure.
      await page.getByText(/Completed \(1\)/).click();
      await page
        .getByRole('button', {
          name: 'Task: Write the migration notes',
          exact: true,
        })
        .waitFor();
      await screenshot(width > 760 ? 'desktop-completed' : 'mobile-completed');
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
