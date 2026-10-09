// pnpm dev, then BROWSER_EXECUTABLE_PATH=/usr/bin/chromium pnpm test:links.
// API fixtures are synthetic; this never reads or changes a real workspace.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, type Page } from 'playwright';

const baseURL = process.env.BROWSER_BASE_URL || 'http://localhost:3000';
const output = 'outputs/task-links';
const stamp = '2026-10-09T10:00:00Z';
const parentTitle =
  'Prepare release [Pull request](https://github.com/Prajwal-17/todo/pull/7) https://vercel.com/docs/deployments';
const longChildTitle =
  'Review the complete deployment checklist and document every unresolved accessibility issue before publishing the next release to customers';
const childTitle =
  'Review [React docs](https://react.dev/reference/react) https://github.com/Prajwal-17/todo/issues/12 https://linear.app/docs';
const task = (
  id: string,
  title: string,
  position: number,
  parentId: string | null = null,
) => ({
  id,
  title,
  position,
  parentId,
  projectId: null,
  notes: '',
  date: null,
  time: null,
  completedAt: null as string | null,
  createdAt: stamp,
  updatedAt: stamp,
});
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});

async function screenshot(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${output}/${name}.png`, fullPage: true });
}

try {
  for (const width of [1280, 390, 320, 760]) {
    const context = await browser.newContext({
      viewport: { width, height: width > 760 ? 900 : 844 },
      isMobile: width <= 760,
      hasTouch: width <= 760,
      serviceWorkers: 'block',
      permissions: ['clipboard-read', 'clipboard-write'],
    });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    page.setDefaultNavigationTimeout(60000);
    const tasks = [
      task('release', parentTitle, 0),
      task('review-docs', childTitle, 0, 'release'),
      task(
        'deployment',
        'Check deployment https://vercel.com/docs/deployments?env=preview&team=personal [Checklist](https://notion.so/launch-checklist)',
        1024,
        'release',
      ),
      task(
        'url-only',
        'https://developer.mozilla.org/en-US/docs/Web/API/Clipboard https://react.dev/learn',
        2048,
        'release',
      ),
      task('long-step', longChildTitle, 3072, 'release'),
      task('short-step', 'Write notes', 4096, 'release'),
      task('next-week', 'Capture next week’s improvements', 1024),
    ];
    const writes: { id: string; body: Record<string, unknown> }[] = [];
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    // Exercise the real icon fallback without contacting linked websites.
    await context.route('**/favicon.*', (route) => route.abort());
    await context.route('https://react.dev/reference/react', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<title>Reference fixture</title>',
      }),
    );
    await page.route('**/api/**', async (route) => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      if (path === '/api/me')
        return route.fulfill({
          json: { user: { id: 'demo', email: 'developer@example.test' } },
        });
      if (path === '/api/projects')
        return route.fulfill({ json: { projects: [] } });
      if (path.startsWith('/api/weeks/'))
        return route.fulfill({
          json: {
            weeklyNote: {
              weekStart: path.split('/').at(-1),
              plan: '',
              review: '',
              updatedAt: null,
            },
          },
        });
      if (request.method() === 'GET')
        return route.fulfill({
          json: path.endsWith('/attachments') ? { attachments: [] } : { tasks },
        });
      if (request.method() === 'PATCH' && path.startsWith('/api/tasks/')) {
        const id = path.split('/').at(-1)!;
        const body = request.postDataJSON();
        writes.push({ id, body });
        const current = tasks.find((item) => item.id === id);
        assert(current, `Unknown task ${id}`);
        Object.assign(current, body);
        return route.fulfill({ json: { task: current } });
      }
      throw new Error(`Unexpected ${request.method()} ${path}`);
    });
    await page.goto(`${baseURL}/someday`, { waitUntil: 'domcontentloaded' });
    const parent = page.locator('[data-task-id="release"]');
    const child = parent.locator('[data-subtask-id="review-docs"]');
    await child.waitFor();
    assert.equal(
      await parent.locator('.task-heading .task-links a').count(),
      2,
    );
    assert.equal(await child.locator('.task-links a').count(), 3);
    assert.equal(
      await parent
        .locator('[data-subtask-id="url-only"] .task-links a')
        .count(),
      2,
    );
    assert.equal(
      await parent
        .getByRole('button', { name: /^Reorder subtask: https:\/\/developer/ })
        .innerText(),
      'Linked subtask',
    );
    assert.equal(
      await child.locator('button a').count(),
      0,
      'Links must not be nested inside a drag button',
    );
    const reactLink = child.locator(
      'a[href="https://react.dev/reference/react"]',
    );
    assert.equal(
      await reactLink.getAttribute('href'),
      'https://react.dev/reference/react',
    );
    assert.equal(await reactLink.getAttribute('target'), '_blank');
    assert.match((await reactLink.getAttribute('rel'))!, /noopener/);

    if (width > 760) {
      const copy = child.getByRole('button', {
        name: 'Copy link to React docs',
        exact: true,
      });
      assert.equal(
        await parent.locator('.subtask-overflow:visible').count(),
        0,
      );
      await screenshot(page, 'desktop-links');
      // Preserve the original URL-only tooltip on both tasks and subtasks.
      const parentLink = parent.locator('.task-heading .task-links a').first();
      await parentLink.hover();
      const tooltip = page.getByRole('tooltip');
      await tooltip.waitFor();
      assert.equal(
        await tooltip.innerText(),
        'https://github.com/Prajwal-17/todo/pull/7',
      );
      assert.equal(await tooltip.getByRole('button').count(), 0);
      await page.mouse.move(20, 20, { steps: 10 });
      await tooltip.waitFor({ state: 'hidden' });
      await reactLink.hover();
      await tooltip.waitFor();
      assert.equal(
        await tooltip.innerText(),
        'https://react.dev/reference/react',
      );
      assert.equal(await tooltip.getByRole('button').count(), 0);
      assert.equal(await page.locator('[data-link-preview]').count(), 0);
      assert.equal(await child.locator('.task-links button').count(), 3);
      await screenshot(page, 'desktop-hover');
      await page.mouse.move(20, 20, { steps: 10 });
      await tooltip.waitFor({ state: 'hidden' });
      await reactLink.focus();
      await tooltip.waitFor();
      assert.equal(
        await tooltip.innerText(),
        'https://react.dev/reference/react',
      );
      await copy.click();
      assert.equal(
        await page.evaluate(() => navigator.clipboard.readText()),
        'https://react.dev/reference/react',
      );
      await copy.focus();
      await copy.press('Enter');
      assert.equal(
        await page.evaluate(() => navigator.clipboard.readText()),
        'https://react.dev/reference/react',
      );
      assert.equal(
        writes.length,
        0,
        'Copying must not drag, complete or edit a task',
      );

      const popupPromise = page.waitForEvent('popup');
      await reactLink.click();
      const popup = await popupPromise;
      await popup.waitForLoadState('domcontentloaded');
      assert.equal(popup.url(), 'https://react.dev/reference/react');
      assert.equal(await popup.evaluate(() => window.opener), null);
      await popup.close();
      assert.equal(await page.locator('.task-editor-form').count(), 0);
      assert.equal(writes.length, 0);

      await parent
        .getByRole('button', { name: `Task: ${parentTitle}`, exact: true })
        .click();
      const form = page.locator('.task-editor-form');
      await form.waitFor();
      const editingChild = form.locator('[data-subtask-id="review-docs"]');
      assert.equal(await editingChild.locator('.task-links a').count(), 3);
      assert.equal(
        await editingChild
          .getByRole('textbox', { name: /^Subtask link \d label$/ })
          .count(),
        3,
      );
      await editingChild
        .getByRole('textbox', { name: 'Subtask link 1 label', exact: true })
        .fill('React API');
      await editingChild
        .getByRole('textbox', { name: 'Subtask link 2 label', exact: true })
        .fill('Issue #12');
      await form
        .getByRole('group', { name: 'Task links', exact: true })
        .getByRole('textbox', { name: 'Link 1 label', exact: true })
        .fill('Release PR');
      await editingChild.scrollIntoViewIfNeeded();
      await screenshot(page, 'desktop-editor');
      await form
        .getByRole('button', { name: 'Save changes', exact: true })
        .click();
      await form.waitFor({ state: 'hidden' });
      assert.equal(
        writes.length,
        2,
        'Only parent and edited subtask titles should be saved',
      );
      assert(
        writes.every(
          (write) =>
            Object.keys(write.body).length === 1 && 'title' in write.body,
        ),
      );
      const savedTitle = tasks.find((item) => item.id === 'review-docs')!.title;
      assert(
        savedTitle.includes('[React API](https://react.dev/reference/react)'),
      );
      assert(
        savedTitle.includes(
          '[Issue #12](https://github.com/Prajwal-17/todo/issues/12)',
        ),
      );
      assert(savedTitle.includes('https://linear.app/docs'));
      await page.reload({ waitUntil: 'domcontentloaded' });
      await child
        .getByRole('link', {
          name: 'React API (opens in new tab)',
          exact: true,
        })
        .waitFor();
      assert.equal(await child.locator('.task-links a').count(), 3);
      assert.equal(
        await child
          .getByRole('link', {
            name: 'Issue #12 (opens in new tab)',
            exact: true,
          })
          .getAttribute('href'),
        'https://github.com/Prajwal-17/todo/issues/12',
      );

      await child
        .getByRole('checkbox', {
          name: `Complete subtask: ${savedTitle}`,
          exact: true,
        })
        .click();
      await child
        .getByRole('checkbox', {
          name: `Reopen subtask: ${savedTitle}`,
          exact: true,
        })
        .waitFor();
      assert.equal(await child.locator('.task-links a').count(), 3);
      await child
        .getByRole('checkbox', {
          name: `Reopen subtask: ${savedTitle}`,
          exact: true,
        })
        .click();
      await child
        .getByRole('checkbox', {
          name: `Complete subtask: ${savedTitle}`,
          exact: true,
        })
        .waitFor();
      // Copy failure is surfaced instead of falsely reporting success.
      await page.evaluate(() => {
        navigator.clipboard.writeText = async () => {
          throw new Error('Clipboard denied for test');
        };
      });
      await child
        .getByRole('button', { name: 'Copy link to Issue #12', exact: true })
        .click();
      assert.match(
        await child
          .locator('output')
          .allTextContents()
          .then((items) => items.join(' ')),
        /Could not copy/,
      );
      // The existing keyboard drop at the left edge promotes a subtask.
      // Its labels and URL chips must survive becoming a main task.
      const drag = child.getByRole('button', {
        name: `Reorder subtask: ${savedTitle}`,
        exact: true,
      });
      await drag.focus();
      await drag.press('Space');
      await drag.press('ArrowDown');
      const promotion = page.waitForResponse(
        (response) =>
          response.url().endsWith('/api/tasks/review-docs') &&
          response.request().method() === 'PATCH' &&
          response.request().postDataJSON().parentId === null,
      );
      await drag.press('Space');
      await promotion;
      const promoted = page.locator('[data-task-id="review-docs"]');
      await promoted.waitFor();
      assert.equal(
        await promoted.locator('.task-heading .task-links a').count(),
        3,
      );
      assert.equal(
        tasks.find((item) => item.id === 'review-docs')!.title,
        savedTitle,
      );
    } else {
      assert.equal(await child.locator('.task-links:visible').count(), 0);
      assert.equal(await child.getByRole('link').count(), 0);
      const longChild = parent.locator('[data-subtask-id="long-step"]');
      const longText = longChild.locator('.subtask-drag-title');
      assert(
        await longText.evaluate((node) => node.scrollWidth > node.clientWidth),
      );
      assert.equal(
        await longText.evaluate((node) => getComputedStyle(node).textOverflow),
        'ellipsis',
      );
      for (const row of [
        child,
        longChild,
        parent.locator('[data-subtask-id="url-only"]'),
      ]) {
        assert(
          (await row.boundingBox())!.height <= 36,
          'Mobile subtask stays on one line',
        );
        await row
          .getByRole('button', { name: /^Open full task for subtask:/ })
          .waitFor();
      }
      assert.equal(
        await parent
          .locator('[data-subtask-id="short-step"] .subtask-overflow')
          .count(),
        0,
      );
      await screenshot(page, `mobile-compact-${width}`);
      // Even a plain long title opens full details, without writing anything.
      await longChild
        .getByRole('button', { name: /^Open full task for subtask:/ })
        .click();
      let form = page.locator('.task-editor-form');
      await form.waitFor();
      const longInput = form
        .locator('[data-subtask-id="long-step"]')
        .getByRole('textbox', { name: 'Subtask name', exact: true });
      assert.equal(await longInput.inputValue(), longChildTitle);
      await page.waitForFunction(() => {
        const row = document.querySelector(
          '.task-editor-form [data-subtask-id="long-step"]',
        );
        return row === document.activeElement;
      });
      const inputBounds = (await longInput.boundingBox())!;
      const scrollBounds = (await form
        .locator('.task-editor-scroll')
        .boundingBox())!;
      assert(inputBounds.y >= scrollBounds.y - 1);
      assert(inputBounds.y < scrollBounds.y + scrollBounds.height);
      assert(
        await longInput.evaluate(
          (node) => node.clientHeight >= node.scrollHeight - 1,
        ),
        'Full mobile title is readable without clipping',
      );
      await form.getByRole('button', { name: 'Cancel', exact: true }).click();
      await form.waitFor({ state: 'hidden' });
      // Link-heavy subtasks open the same complete editor.
      await child
        .getByRole('button', { name: /^Open full task for subtask:/ })
        .click();
      form = page.locator('.task-editor-form');
      await form.waitFor();
      const editingChild = form.locator('[data-subtask-id="review-docs"]');
      assert.equal(
        await editingChild.locator('.task-links a:visible').count(),
        3,
      );
      await editingChild
        .getByRole('button', { name: 'Copy link to React docs', exact: true })
        .click();
      assert.equal(
        await page.evaluate(() => navigator.clipboard.readText()),
        'https://react.dev/reference/react',
      );
      assert.equal(writes.length, 0);
      await editingChild
        .getByRole('textbox', { name: 'Subtask link 2 label', exact: true })
        .fill('Issue #12');
      assert(
        (
          await editingChild
            .getByRole('textbox', { name: 'Subtask name', exact: true })
            .inputValue()
        ).includes('[Issue #12](https://github.com/Prajwal-17/todo/issues/12)'),
      );
      await editingChild.scrollIntoViewIfNeeded();
      await screenshot(page, `mobile-editor-${width}`);
      await form.getByRole('button', { name: 'Cancel', exact: true }).click();
      await form.waitFor({ state: 'hidden' });
      assert.equal(
        writes.length,
        0,
        'Cancelling a subtask link label draft must not save it',
      );
      if (width === 760) {
        await page.setViewportSize({ width: 761, height: 844 });
        await reactLink.waitFor();
        assert.equal(
          await parent.locator('.subtask-overflow:visible').count(),
          0,
        );
        assert.equal(
          await longText.evaluate((node) => getComputedStyle(node).whiteSpace),
          'normal',
        );
        await page.setViewportSize({ width: 760, height: 844 });
        await child.locator('.subtask-overflow').waitFor();
        assert.equal(await child.locator('.task-links:visible').count(), 0);
      }
    }
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      ),
      false,
      'Link chips must not create horizontal page overflow',
    );
    const chipsFit = await page
      .locator('.task-links:visible')
      .evaluateAll((groups) =>
        groups.every((group) => {
          const bounds = group.getBoundingClientRect();
          return [...group.querySelectorAll('a')].every(
            (link) => link.getBoundingClientRect().right <= bounds.right + 1,
          );
        }),
      );
    assert(chipsFit, 'Each link must remain inside its wrapping group');
    assert.deepEqual(errors, []);
    console.log(
      `PASS task links ${width}px: multiple links, URL preservation, hover/copy, labels, save/reload, no overflow`,
    );
    await context.close();
  }
} finally {
  await browser.close();
}
