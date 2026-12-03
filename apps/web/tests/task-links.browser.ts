// Run by Vitest through tests/browser.test.ts.
// API fixtures are synthetic; this never reads or changes a real workspace.
import { mockWorkspace, waitForWorkspaceResult } from './workspace-browser.ts';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const baseURL = process.env.BROWSER_BASE_URL || 'http://localhost:5173';
const output = 'outputs/task-links';
const stamp = '2026-10-09T10:00:00Z';
const parentTitle =
  'Prepare release [Pull request](https://github.com/Prajwal-17/myactivity/pull/7) https://vercel.com/docs/deployments';
const longChildTitle =
  'Review the complete deployment checklist and document every unresolved accessibility issue before publishing the next release to customers';
const childTitle =
  'Review [React docs](https://react.dev/reference/react) https://github.com/Prajwal-17/myactivity/issues/12 https://linear.app/docs';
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
  undatedList: 'someday',
  time: null,
  completedAt: null as string | null,
  createdAt: stamp,
  updatedAt: stamp,
});
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});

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
    await mockWorkspace(page, async (route) => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      if (path === '/api/me')
        return route.fulfill({
          json: { user: { id: 'demo', email: 'developer@example.test' } },
        });
      if (path === '/api/projects')
        return route.fulfill({ json: { projects: [] } });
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
    const mention = parent.getByRole('link', { name: 'Link: Pull request' });
    await mention.waitFor();
    if (width > 760) await mention.hover();
    else await mention.click();
    const url = 'https://github.com/Prajwal-17/myactivity/pull/7';
    const link = page.getByRole('link', { name: url, exact: true });
    await link.waitFor();
    await page.screenshot({ path: `${output}/link-hover-${width}.png` });
    assert.equal(await link.getAttribute('href'), url);
    await page.getByRole('button', { name: 'Copy link', exact: true }).click();
    assert.equal(
      await page.evaluate(() => navigator.clipboard.readText()),
      url,
    );
    await page.keyboard.press('Escape');
    await parent
      .locator('[data-task-main]')
      .dblclick({ position: { x: 40, y: 12 } });
    const form = page.locator('.task-editor-form');
    const input = form.getByLabel('Task name', { exact: true });
    await input.waitFor();
    assert.equal(await input.inputValue(), parentTitle);
    const updatedTitle = parentTitle + ' https://example.com/new?ref=1';
    await input.fill(updatedTitle);
    const saved = waitForWorkspaceResult(
      page,
      (call) => call.operation === 'taskUpdate' && call.params.id === 'release',
    );
    await input.press('Control+Enter');
    await saved;
    await form.waitFor({ state: 'hidden' });
    assert.equal(tasks[0].title, updatedTitle);
    assert.equal(tasks[0].notes, '');
    await parent.getByRole('link', { name: 'Link: example.com' }).waitFor();
    assert.deepEqual(errors, []);
    console.log(
      `PASS task links ${width}px: links remain in titles and can be copied`,
    );
    await context.close();
  }
} finally {
  await browser.close();
}
