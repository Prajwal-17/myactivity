import { mockWorkspace, waitForWorkspaceResult } from './workspace-browser.ts';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type Page } from 'playwright';
import {
  checkPalette,
  checkAppearance,
  chooseAppearance,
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
      serviceWorkers: 'block',
    });
    const page = await context.newPage();
    page.setDefaultNavigationTimeout(60000);
    page.setDefaultTimeout(10000);
    await page.clock.setFixedTime(new Date(stamp));
    const tasks: ResponsiveTask[] = [
      task('first', 'Review the release plan', 0),
      task('second', 'Clean up the API responses', 1024),
      task('third', 'Write the migration notes', 2048),
      task('fourth', 'Polish the onboarding flow', 3072),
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
    const installMock = (target: Page) =>
      mockWorkspace(target, async (route) => {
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
        if (method === 'GET')
          return route.fulfill({
            json: path.endsWith('/attachments')
              ? { attachments: [] }
              : { tasks },
          });
        const id = path.split('/').at(-1) as string;
        const body = request.postDataJSON() as Record<string, unknown>;
        writes.push({ id, method, body });
        const result = await new Promise<boolean>((resolve) =>
          gates.set(method + ':' + id, resolve),
        );
        if (!result)
          return route.fulfill({
            status: 400,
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
    await installMock(page);
    const waitForGate = (key: string): Promise<void> =>
      page
        .waitForFunction(() => true)
        .then(async () => {
          for (let i = 0; i < 500 && !gates.has(key); i++)
            await new Promise((resolve) => setTimeout(resolve, 20));
          assert(gates.has(key), `Missing request ${key}`);
        });
    const screenshot = async (name: string): Promise<void> => {
      await page.waitForTimeout(250);
      await page.screenshot({ path: `.impeccable/review/${name}.png` });
    };
    async function openDelete(title: string) {
      await page
        .getByRole('button', { name: 'Task: ' + title, exact: true })
        .click();
    }
    async function openSomeday() {
      if (width <= 760) {
        await page
          .getByRole('navigation', { name: 'Mobile navigation' })
          .getByRole('button', { name: 'Lists', exact: true })
          .click();
        await page
          .getByRole('menuitem', { name: 'Someday', exact: true })
          .click();
        return;
      }
      const expand = page.getByRole('button', {
        name: 'Expand sidebar',
        exact: true,
      });
      if (await expand.isVisible()) await expand.click();
      await page
        .getByRole('navigation', { name: 'Task lists' })
        .getByRole('button', { name: 'Someday', exact: true })
        .click();
    }
    try {
      await page.goto(baseURL, { waitUntil: 'domcontentloaded' });
      await page.locator('.app-shell').waitFor();
      await openSomeday();
      await page
        .getByRole('button', { name: 'Task: ' + tasks[0].title, exact: true })
        .waitFor();
      await page.evaluate(() => document.fonts.ready);
      await checkAppearance(page, screenshot, installMock);
      await openSomeday();
      await checkPalette(page);
      await screenshot(width > 760 ? 'desktop' : 'mobile');
      if (width > 760) {
        await page
          .getByRole('button', { name: 'Task: ' + tasks[0].title, exact: true })
          .hover();
        assert.equal(await page.locator('.task-actions').count(), 0);
        await screenshot('desktop-task-hover');
      } else {
        await page
          .getByRole('button', { name: 'Task: ' + tasks[0].title, exact: true })
          .click();
        await screenshot('mobile-task-actions');
        await page.getByLabel('Task name', { exact: true }).press('Escape');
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
      await openDelete(tasks[0].title);
      await screenshot(width > 760 ? 'desktop-delete' : 'mobile-delete');
      await page
        .getByRole('button', { name: 'Delete task', exact: true })
        .click();
      await waitForGate('DELETE:first');
      await openDelete(tasks[1].title);
      assert(
        await page
          .getByRole('button', { name: 'Delete task', exact: true })
          .isEnabled(),
        'The second deletion inherited unrelated loading state',
      );
      await page
        .getByRole('button', { name: 'Delete task', exact: true })
        .click();
      await page
        .getByRole('checkbox', {
          name: 'Complete task: ' + tasks[2].title,
          exact: true,
        })
        .click();
      await page
        .getByRole('button', { name: 'Task: ' + tasks[3].title, exact: true })
        .click();
      assert(
        await page.getByLabel('Task name', { exact: true }).isEnabled(),
        'Unrelated saves blocked the task editor',
      );
      await screenshot(width > 760 ? 'desktop-editor' : 'mobile-editor');
      await page
        .getByRole('button', { name: 'Move task', exact: true })
        .click();
      await screenshot(
        width > 760 ? 'desktop-project-picker' : 'mobile-project-picker',
      );
      await page
        .getByRole('dialog', { name: 'Move task' })
        .getByRole('option', { name: 'Someday', exact: true })
        .click();
      await page
        .getByLabel('Notes', { exact: true })
        .fill('Keep this edit when an unrelated deletion fails.');
      await page.getByRole('heading', { name: 'Someday', exact: true }).click();
      await page.locator('.task-editor-form').waitFor({ state: 'hidden' });
      assert.equal(
        writes.length,
        1,
        'Queued edits must wait for the first response',
      );
      gates.get('DELETE:first')?.(false);
      await page
        .getByText('Simulated save failure', { exact: true })
        .waitFor({ state: width > 760 ? 'visible' : 'attached' });
      const fourthSaved = waitForWorkspaceResult(
        page,
        (call) =>
          call.operation === 'taskUpdate' && call.params.id === 'fourth',
      );
      await waitForGate('DELETE:second');
      gates.get('DELETE:second')?.(true);
      await waitForGate('PATCH:third');
      gates.get('PATCH:third')?.(true);
      await waitForGate('PATCH:fourth');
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
      assert(await page.getByLabel('Task name', { exact: true }).isEnabled());
      assert(
        await page.locator('.task-editor-form').isVisible(),
        'The newly opened task editor must remain visible',
      );
      await page.getByLabel('Task name', { exact: true }).press('Escape');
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
          await page.getByLabel('Task name', { exact: true }).isEnabled(),
          'Dragging another task blocked the editor',
        );
        await page.getByLabel('Task name', { exact: true }).press('Escape');
        gates.get('PATCH:first')?.(true);
      }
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
        await page
          .getByRole('menuitem', { name: /Personal workspace/ })
          .click();
      }
      await screenshot(
        width > 760 ? 'desktop-project-list' : 'mobile-project-list',
      );
      await page.goto(baseURL + '/week?date=2026-10-06');
      const weekList = page.locator('[data-date="2026-10-06"]');
      await weekList.waitFor();
      assert.equal(await page.getByRole('tablist').count(), 0);
      assert.equal(await page.locator('.upcoming-board').count(), 0);
      assert.equal(await page.locator('.project-tag svg').count(), 0);
      for (const [selector, size] of [
        ['.task-name', '16px'],
        ['.project-tag', '12px'],
      ]) {
        const fontSizes = await weekList
          .locator(selector)
          .evaluateAll((items) =>
            items.map((item) => getComputedStyle(item).fontSize),
          );
        assert(
          fontSizes.length > 0 &&
            fontSizes.every((fontSize) => fontSize === size),
        );
      }
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      for (const theme of ['Light', 'Dark'] as const) {
        await chooseAppearance(page, theme);
        await screenshot(`${width}-upcoming-${theme.toLowerCase()}`);
      }
      const completedWeek = weekList.getByRole('checkbox', {
        name: 'Reopen task: Send the weekly progress update',
        exact: true,
      });
      await completedWeek.click();
      await waitForGate('PATCH:completed-week');
      gates.get('PATCH:completed-week')?.(true);
      gates.delete('PATCH:completed-week');
      await weekList
        .getByRole('checkbox', {
          name: 'Complete task: Send the weekly progress update',
          exact: true,
        })
        .click();
      await waitForGate('PATCH:completed-week');
      gates.get('PATCH:completed-week')?.(true);
      await page
        .getByRole('button', { name: 'More page options', exact: true })
        .click();
      await screenshot(
        width > 760 ? 'desktop-view-options' : 'mobile-view-options',
      );
      const menuLabelXs = await page
        .locator(
          '[role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"]',
        )
        .evaluateAll((items) =>
          items.map((item) => {
            // Labels may be wrapped in a span; measure their text, not the
            // whole menu item (which includes its icon and padding).
            const walker = document.createTreeWalker(
              item,
              NodeFilter.SHOW_TEXT,
            );
            let text = walker.nextNode();
            while (text && !text.textContent?.trim()) text = walker.nextNode();
            const range = document.createRange();
            range.selectNodeContents(text ?? item);
            return Math.round(range.getBoundingClientRect().x);
          }),
        );
      assert(
        Math.max(...menuLabelXs) - Math.min(...menuLabelXs) <= 1,
        `Page option labels are not aligned: ${menuLabelXs.join(', ')}`,
      );
      assert.equal(
        await page
          .getByRole('menuitemcheckbox', {
            name: 'Group by project',
            exact: true,
          })
          .count(),
        0,
      );
      await page.keyboard.press('Escape');
      await page
        .getByRole('button', {
          name: 'Subtask: Verify the saved filters',
          exact: true,
        })
        .waitFor();
      await screenshot(
        width > 760 ? 'desktop-week-grouped' : 'mobile-week-grouped',
      );
      await page
        .getByRole('button', { name: 'More page options', exact: true })
        .click();
      await page
        .getByRole('menuitemcheckbox', {
          name: 'Hide completed',
          exact: true,
        })
        .click();
      await page
        .getByRole('button', {
          name: 'Task: Send the weekly progress update',
          exact: true,
        })
        .waitFor({ state: 'hidden' });
      await page
        .getByRole('button', {
          name: 'Subtask: Verify the saved filters',
          exact: true,
        })
        .waitFor({ state: 'hidden' });
      await page
        .getByRole('button', {
          name: 'Subtask: Check keyboard navigation',
          exact: true,
        })
        .waitFor();
      await screenshot(
        width > 760
          ? 'desktop-week-completed-hidden'
          : 'mobile-week-completed-hidden',
      );
      assert.equal(
        await page
          .getByRole('button', {
            name: 'Task: Send the weekly progress update',
            exact: true,
          })
          .count(),
        0,
      );
      assert.equal(
        await page
          .getByRole('button', {
            name: 'Subtask: Verify the saved filters',
            exact: true,
          })
          .count(),
        0,
      );
      assert.equal(
        await page
          .getByRole('button', {
            name: 'Subtask: Check keyboard navigation',
            exact: true,
          })
          .count(),
        1,
      );
      await page
        .getByRole('button', { name: 'More page options', exact: true })
        .click();
      await page
        .getByRole('menuitemcheckbox', {
          name: 'Hide completed',
          exact: true,
        })
        .click();
      await page
        .getByRole('button', {
          name: 'Subtask: Verify the saved filters',
          exact: true,
        })
        .waitFor();

      tasks.push(
        ...Array.from({ length: 40 }, (_, index) =>
          task(
            `long-list-${index}`,
            `Long list task ${index + 1}`,
            (index + 10) * 1024,
            {
              date: '2026-10-06',
            },
          ),
        ),
      );
      await page.goto(new URL('/today', baseURL).href);
      await page
        .getByRole('button', { name: 'Task: Long list task 40', exact: true })
        .waitFor();
      const scrollArea = page.getByRole('main');
      const backToTop = page.getByRole('button', {
        name: 'Back to top of Today',
        exact: true,
      });
      assert.equal(await backToTop.count(), 0);
      await scrollArea.evaluate((element) => {
        element.scrollTop = 480;
      });
      await backToTop.waitFor();
      const position = await backToTop.boundingBox();
      assert(position && position.y >= 0 && position.y < 48);
      assert.equal(await page.evaluate(() => window.scrollY), 0);
      await backToTop.click();
      await page.waitForFunction(
        () => document.querySelector('main')?.scrollTop === 0,
      );
      await backToTop.waitFor({ state: 'hidden' });
      assert(
        await page
          .getByRole('heading', { name: 'Today', exact: true, level: 1 })
          .evaluate((heading) => document.activeElement === heading),
      );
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
      process.env.BROWSER_BASE_URL || 'http://localhost:5173',
    );
  } finally {
    await browser.close();
  }
}
