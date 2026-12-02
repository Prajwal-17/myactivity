import { checkSchedule } from './schedule.browser.ts';
import { checkResponsiveWorkflows } from './responsive.browser.ts';
import { checkTaskWorkflows } from './task-workflows.browser.ts';
// Run by Vitest through tests/browser.test.ts.
// All API calls are intercepted. These checks never mutate a real workspace.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, type BrowserContext, type Page } from 'playwright';

const baseURL = process.env.BROWSER_BASE_URL || 'http://127.0.0.1:3000';
const output = 'outputs/editor-browser';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});
const stamp = '2026-09-25T10:00:00Z';
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aD1sAAAAASUVORK5CYII=',
  'base64',
);

interface EditorTask {
  id: string;
  title: string;
  notes: string;
  projectId: string | null;
  parentId: string | null;
  date: string;
  time: string;
  completedAt: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
  [key: string]: unknown;
}

interface EditorAttachment {
  id: string;
  fileName: string | null;
  contentType: string;
  size: number;
  createdAt: string;
}

interface EditorState {
  tasks: EditorTask[];
  attachments: EditorAttachment[];
  writes: Array<{ path: string; method: string }>;
  weeklyNotes: Record<
    string,
    {
      weekStart: string;
      plan: string;
      review: string;
      updatedAt: string | null;
    }
  >;
  failNext: boolean;
  [key: string]: unknown;
}

interface EditorFixtureOptions {
  leadingTasks?: number;
  taskTitle?: string;
  signedOut?: boolean;
}

const task = (
  id: string,
  title: string,
  extra: Partial<EditorTask> = {},
): EditorTask => ({
  id,
  title,
  notes: '',
  projectId: null,
  parentId: null,
  date: '2026-09-25',
  time: '17:30',
  completedAt: null,
  position: 0,
  createdAt: stamp,
  updatedAt: stamp,
  ...extra,
});

async function fixture(
  width: number,
  height: number,
  options: EditorFixtureOptions = {},
): Promise<{
  page: Page;
  state: EditorState;
  errors: string[];
  context: BrowserContext;
}> {
  const context = await browser.newContext({
    viewport: { width, height },
    isMobile: width <= 760,
    hasTouch: width <= 760,
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date(stamp));
  page.setDefaultTimeout(10000);
  page.setDefaultNavigationTimeout(60000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (
      message.type() === 'error' &&
      !message.text().includes('status of 401') &&
      !message.text().includes('/api/realtime')
    )
      errors.push(message.text());
  });
  const state: EditorState = {
    tasks: [
      ...Array.from({ length: options.leadingTasks || 0 }, (_, i) =>
        task('filler-' + i, 'Earlier task ' + i, { position: i }),
      ),
      task('review', options.taskTitle || 'Review task details', {
        position: options.leadingTasks || 0,
      }),
    ],
    attachments: [],
    writes: [],
    weeklyNotes: {},
    failNext: false,
  };
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const method = request.method();
    if (path === '/api/me')
      return route.fulfill({
        status: options.signedOut ? 401 : 200,
        json: options.signedOut
          ? { error: 'Unauthorized' }
          : { user: { id: 'reviewer', email: 'review@example.test' } },
      });
    if (path === '/api/projects')
      return route.fulfill({ json: { projects: [] } });
    if (path.startsWith('/api/weeks/')) {
      const weekStart = path.split('/').at(-1) ?? '';
      const note = state.weeklyNotes[weekStart] || {
        weekStart,
        plan: '',
        review: '',
        updatedAt: null,
      };
      if (method === 'PATCH') {
        Object.assign(note, request.postDataJSON(), { updatedAt: stamp });
        state.weeklyNotes[weekStart] = note;
      }
      return route.fulfill({ json: { weeklyNote: note } });
    }
    if (path.endsWith('/download'))
      return route.fulfill({
        contentType: 'image/png',
        headers: url.searchParams.has('inline')
          ? {}
          : { 'Content-Disposition': 'attachment; filename="sample.png"' },
        body: png,
      });
    if (method !== 'GET') {
      state.writes.push({ path, method });
      if (state.failNext) {
        state.failNext = false;
        return route.fulfill({
          status: 500,
          json: { error: 'Test save failed. Try again.' },
        });
      }
    }
    if (path.endsWith('/attachments')) {
      if (method === 'POST') {
        const buffer = request.postDataBuffer() ?? Buffer.alloc(0);
        const attachment: EditorAttachment = {
          id: 'image-' + state.attachments.length,
          fileName: url.searchParams.get('filename'),
          contentType: request.headers()['content-type'] ?? '',
          size: buffer.length,
          createdAt: stamp,
        };
        state.attachments.push(attachment);
        return route.fulfill({ json: { attachment } });
      }
      return route.fulfill({ json: { attachments: state.attachments } });
    }
    if (path.startsWith('/api/attachments/') && method === 'DELETE') {
      state.attachments = state.attachments.filter(
        (a) => a.id !== path.split('/').at(-1),
      );
      return route.fulfill({ json: {} });
    }
    if (path === '/api/tasks') {
      if (method === 'POST') {
        const created = {
          ...(request.postDataJSON() as EditorTask),
          createdAt: stamp,
          updatedAt: stamp,
        };
        state.tasks.push(created);
        return route.fulfill({ json: { task: created } });
      }
      return route.fulfill({ json: { tasks: state.tasks } });
    }
    if (path.startsWith('/api/tasks/')) {
      const id = path.split('/').at(-1);
      if (method === 'DELETE')
        state.tasks = state.tasks.filter((t) => t.id !== id);
      else
        Object.assign(
          state.tasks.find((t) => t.id === id)!,
          request.postDataJSON(),
        );
      return route.fulfill({
        json: { task: state.tasks.find((t) => t.id === id) },
      });
    }
    if (path === '/api/sync')
      return route.fulfill({
        json: url.searchParams.has('since')
          ? {
              cursor: 1,
              tasks: [],
              projects: [],
              deletedTaskIds: [],
              deletedProjectIds: [],
              hasAttachments: {},
            }
          : { tasks: state.tasks, projects: [], notes: [], cursor: 1 },
      });
    throw new Error('Unmocked API request: ' + method + ' ' + path);
  });
  await page.goto(baseURL, { waitUntil: 'domcontentloaded', timeout: 60000 });
  return { page, state, errors, context };
}

async function settled(page: Page): Promise<void> {
  await page.waitForTimeout(250);
}

async function openEditor(
  page: Page,
  title = 'Review task details',
): Promise<void> {
  await page
    .getByRole('button', { name: 'Task: ' + title, exact: true })
    .click();
  await page.locator('.task-editor-form').waitFor();
  await settled(page);
}

interface EditorGeometry {
  width: number;
  top: number;
  bottom: number;
  footerTop: number;
  footerBottom: number;
  scrollWidth: number;
  clientWidth: number;
  fields: Array<{
    background: string;
    clientHeight: number;
    scrollHeight: number;
  }>;
}

async function geometry(
  page: Page,
  width: number,
  height: number,
): Promise<EditorGeometry> {
  const result = await page.locator('.task-editor-form').evaluate((form) => {
    const dialog = (form as HTMLElement).closest('[role=dialog]')!;
    const rect = dialog.getBoundingClientRect();
    const footer = (form as HTMLElement)
      .querySelector('.task-editor-actions')!
      .getBoundingClientRect();
    const scroll = (form as HTMLElement).querySelector('.task-editor-scroll')!;
    return {
      width: rect.width,
      top: rect.top,
      bottom: rect.bottom,
      footerTop: footer.top,
      footerBottom: footer.bottom,
      scrollWidth: scroll.scrollWidth,
      clientWidth: scroll.clientWidth,
      fields: [
        ...(form as HTMLElement).querySelectorAll(
          'input:not([type=file]),textarea',
        ),
      ].map((el) => ({
        background: getComputedStyle(el as Element).backgroundColor,
        clientHeight: (el as HTMLElement).clientHeight,
        scrollHeight: (el as HTMLElement).scrollHeight,
      })),
    };
  });
  assert(
    result.top >= -1 && result.bottom <= height + 1,
    JSON.stringify(result),
  );
  assert(
    result.footerBottom <= height + 1 && result.footerTop >= 0,
    'Footer outside viewport',
  );
  assert(
    result.scrollWidth <= result.clientWidth + 1,
    `Horizontal overflow at ${width}px: ${JSON.stringify(result)}`,
  );
  if (width > 767)
    assert(
      Math.abs(result.width - Math.min(640, width - 32)) < 2,
      'Desktop editor width regressed: ' + result.width,
    );
  for (const field of result.fields) {
    assert.equal(
      field.background,
      'rgba(0, 0, 0, 0)',
      'Field became an opaque input box',
    );
    assert(
      field.scrollHeight <= field.clientHeight + 2,
      'Growing field content is clipped',
    );
  }
  return result;
}

async function touchDrag(page: Page, delta: number): Promise<void> {
  const handle = page.locator('.task-mobile-drawer > div').first();
  const rect = await handle.boundingBox();
  assert(rect, 'Drawer handle must be measurable');
  const cdp = await page.context().newCDPSession(page);
  const x = rect.x + rect.width / 2;
  const y = rect.y + rect.height / 2;
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x, y }],
  });
  for (let i = 1; i <= 5; i++)
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x, y: y + (delta * i) / 5 }],
    });
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
  await cdp.detach();
  await settled(page);
}

try {
  if (process.env.SCHEDULE_ONLY) await checkSchedule({ fixture, output });
  for (const [width, height] of [
    [1920, 1080],
    [1440, 900],
    [1024, 768],
    [761, 720],
    [760, 720],
    [640, 800],
    [430, 932],
    [390, 844],
    [320, 568],
  ].filter(
    ([width]) =>
      !process.env.SCHEDULE_ONLY &&
      (!process.env.EDITOR_WIDTHS ||
        process.env.EDITOR_WIDTHS.split(',').includes(String(width))),
  )) {
    const { page, state, errors, context } = await fixture(width, height);
    await openEditor(page);
    await page
      .getByRole('button', { name: 'Delete task', exact: true })
      .click();
    await page.getByRole('alertdialog').waitFor();
    await page.getByRole('button', { name: 'Keep task', exact: true }).click();
    await page.getByRole('alertdialog').waitFor({ state: 'hidden' });
    const markdown = '- [ ] First todo\n- [x] Finished todo';
    await page.getByLabel('Notes', { exact: true }).fill(markdown);
    await page
      .getByRole('button', { name: 'Preview description', exact: true })
      .click();
    await page
      .getByLabel('Description preview', { exact: true })
      .getByRole('checkbox', { name: 'Mark todo done', exact: true })
      .click();
    await page
      .getByRole('button', { name: 'Edit description', exact: true })
      .click();
    assert.equal(
      await page.getByLabel('Notes', { exact: true }).inputValue(),
      markdown.replace('- [ ] First', '- [x] First'),
    );
    await page.getByLabel('Notes', { exact: true }).fill('');
    const initial = await geometry(page, width, height);
    if (width <= 760) assert(initial.top > 0, 'Mobile must open as a drawer');
    await page.screenshot({
      animations: 'disabled',
      path: `${output}/${width}-short.png`,
    });
    if (width === 1440 || width === 390) {
      await page.evaluate(() => {
        localStorage.setItem('myactivity-theme', 'light');
        window.dispatchEvent(new Event('myactivity-theme-change'));
      });
      await settled(page);
      await page.screenshot({
        animations: 'disabled',
        path: `${output}/${width}-short-light.png`,
      });
      await page.evaluate(() => {
        localStorage.setItem('myactivity-theme', 'dark');
        window.dispatchEvent(new Event('myactivity-theme-change'));
      });
    }
    const longNotes = Array.from(
      { length: 65 },
      (_, i) => `Note ${i + 1}: a useful detail that must remain reachable.`,
    ).join('\n');
    await page.getByLabel('Notes', { exact: true }).fill(longNotes);
    await page
      .getByLabel('Task name', { exact: true })
      .fill(
        'A longer task title that should wrap naturally without pushing the save controls beyond the visible screen',
      );
    await geometry(page, width, height);
    if (width <= 760) {
      await touchDrag(page, -90);
      assert.equal(
        await page.locator('.task-mobile-drawer').getAttribute('data-expanded'),
        'true',
        'Pull up did not expand',
      );
      await geometry(page, width, height);
      await touchDrag(page, 100);
      assert.equal(
        await page.locator('.task-mobile-drawer').getAttribute('data-expanded'),
        null,
        'Pull down did not restore',
      );
      await page
        .getByRole('button', { name: 'Expand drawer', exact: true })
        .click();
      await settled(page);
      await geometry(page, width, height);
    }
    await page
      .getByRole('textbox', { name: 'New subtask', exact: true })
      .fill('Check the finishing details');
    await page
      .getByRole('textbox', { name: 'New subtask', exact: true })
      .press('Enter');
    const scroll = page.locator('.task-editor-scroll');
    await scroll.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    assert(
      await scroll.evaluate(
        (el) =>
          el.scrollTop > 100 &&
          el.scrollTop + el.clientHeight >= el.scrollHeight - 2,
      ),
      'Cannot reach bottom of long editor',
    );
    await geometry(page, width, height);
    await page.screenshot({
      animations: 'disabled',
      path: `${output}/${width}-long-bottom.png`,
    });
    await page
      .getByRole('button', { name: 'Save changes', exact: true })
      .click();
    await page.locator('.task-editor-form').waitFor({ state: 'hidden' });
    // The queued write drains a beat after the editor closes.
    for (
      let i = 0;
      i < 50 &&
      !state.tasks.some(
        (t) =>
          t.parentId === 'review' && t.title === 'Check the finishing details',
      );
      i++
    )
      await page.waitForTimeout(100);
    assert.equal(state.tasks.find((t) => t.id === 'review')?.notes, longNotes);
    assert(
      state.tasks.some(
        (t) =>
          t.parentId === 'review' && t.title === 'Check the finishing details',
      ),
    );
    await page.reload();
    await openEditor(page, state.tasks.find((t) => t.id === 'review')?.title);
    await page
      .getByRole('button', { name: 'Edit description', exact: true })
      .click();
    assert.equal(
      await page.getByLabel('Notes', { exact: true }).inputValue(),
      longNotes,
      'Saved notes did not survive reload',
    );
    if (width <= 760)
      assert.equal(
        await page.locator('.task-mobile-drawer').getAttribute('data-expanded'),
        null,
        'Reopened drawer unexpectedly fullscreen',
      );
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    if (width < 760) await page.locator('.planner-capture').click();
    else await page.keyboard.press('Alt+n');
    const newTaskTitle = page.getByLabel('Task name', { exact: true });
    await newTaskTitle.waitFor();
    assert(
      await newTaskTitle.evaluate(
        (element) => element === document.activeElement,
      ),
      'New task title should receive focus when the editor opens',
    );
    await newTaskTitle.fill('A fresh task');
    await settled(page);
    await geometry(page, width, height);
    await page
      .getByRole('button', {
        name: 'Create task',
        exact: true,
      })
      .click();
    await page.locator('.task-editor-form').waitFor({ state: 'hidden' });
    // The queued write drains a beat after the editor closes.
    for (
      let i = 0;
      i < 50 && !state.tasks.some((t) => t.title === 'A fresh task');
      i++
    )
      await page.waitForTimeout(100);
    assert(state.tasks.some((t) => t.title === 'A fresh task'));
    assert.deepEqual(errors, []);
    console.log(
      `PASS editor ${width} × ${height}: fields, wrapping, scroll, fixed footer, gestures, edit/reload/create`,
    );
    await context.close();
  }
  if (!process.env.EDITOR_ONLY && !process.env.SCHEDULE_ONLY) {
    await checkTaskWorkflows({ fixture, openEditor, geometry, output, png });
    await checkResponsiveWorkflows(browser, baseURL);
  }
} finally {
  await browser.close();
}
