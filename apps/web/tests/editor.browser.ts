import {
  mockWorkspace,
  waitForWorkspaceIdle,
  waitForWorkspaceResult,
} from './workspace-browser.ts';
import { checkSchedule } from './schedule.browser.ts';
import { checkResponsiveWorkflows } from './responsive.browser.ts';
import { checkTaskWorkflows } from './task-workflows.browser.ts';
import { checkDescription } from './description.browser.ts';
// Run by Vitest through tests/browser.test.ts.
// All API calls are intercepted. These checks never mutate a real workspace.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, type BrowserContext, type Page } from 'playwright';

const baseURL = process.env.BROWSER_BASE_URL || 'http://localhost:5173';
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
  failNext: boolean;
  [key: string]: unknown;
}

interface EditorFixtureOptions {
  leadingTasks?: number;
  taskTitle?: string;
  signedOut?: boolean;
  notes?: string;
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
    if (message.type() === 'error' && !message.text().includes('status of 401'))
      errors.push(message.text());
  });
  const state: EditorState = {
    tasks: [
      ...Array.from({ length: options.leadingTasks || 0 }, (_, i) =>
        task('filler-' + i, 'Earlier task ' + i, { position: i }),
      ),
      task('review', options.taskTitle || 'Review task details', {
        position: options.leadingTasks || 0,
        notes: options.notes ?? '',
      }),
    ],
    attachments: [],
    writes: [],
    failNext: false,
  };
  await mockWorkspace(page, async (route) => {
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
          status: 400,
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
    throw new Error('Unmocked API request: ' + method + ' ' + path);
  });
  await page.goto(baseURL + '/week?date=2026-09-25', {
    waitUntil: 'domcontentloaded',
    timeout: 60000,
  });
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
    .press('Enter');
  await page.locator('.task-editor-form').waitFor();
  await settled(page);
}

async function geometry(page: Page, width: number, _height: number) {
  const result = await page.locator('.task-editor-form').evaluate((form) => {
    const rect = form.getBoundingClientRect();
    return {
      inline: Boolean(form.closest('main')) && !form.closest('[role=dialog]'),
      viewportWidth: document.documentElement.clientWidth,
      left: rect.left,
      right: rect.right,
      scrollWidth: form.scrollWidth,
      clientWidth: form.clientWidth,
      backgrounds: Array.from(
        form.querySelectorAll('textarea'),
        (field) => getComputedStyle(field).backgroundColor,
      ),
    };
  });
  assert(
    result.inline,
    'Task editor must be in the task list on every viewport',
  );
  assert(result.left >= 0 && result.right <= result.viewportWidth + 1);
  assert(
    result.scrollWidth <= result.clientWidth + 1,
    `Horizontal overflow at ${width}px`,
  );
  assert(result.backgrounds.every((color) => color === 'rgba(0, 0, 0, 0)'));
  const toolbar = page.locator('[data-composer-toolbar]');
  await toolbar.scrollIntoViewIfNeeded();
  const controls = await toolbar.getByRole('button').evaluateAll((buttons) =>
    buttons.map((button) => ({
      y:
        button.getBoundingClientRect().top +
        button.getBoundingClientRect().height / 2,
      fill: getComputedStyle(button).backgroundColor,
    })),
  );
  assert(controls.every((control) => Math.abs(control.y - controls[0].y) < 1));
  assert(controls.every((control) => control.fill === 'rgba(0, 0, 0, 0)'));
  assert.equal(
    await page
      .getByRole('form')
      .getByRole('button', { name: /^(Save changes|Cancel)$/ })
      .count(),
    0,
  );
}

try {
  if (process.env.DESCRIPTION_ONLY)
    await checkDescription({ fixture, openEditor });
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
      !process.env.DESCRIPTION_ONLY &&
      (!process.env.EDITOR_WIDTHS ||
        process.env.EDITOR_WIDTHS.split(',').includes(String(width))),
  )) {
    const { page, state, errors, context } = await fixture(width, height);
    await openEditor(page);
    await page
      .getByRole('button', { name: 'Delete task', exact: true })
      .waitFor();
    const description = page.getByLabel('Notes', { exact: true });
    await description.click();
    await page.keyboard.type('- [ ] First todo');
    await description.getByRole('checkbox').click();
    assert.equal(await description.getByRole('checkbox').isChecked(), true);
    const descriptionSaved = waitForWorkspaceResult(
      page,
      (call) => call.operation === 'taskUpdate' && call.params.id === 'review',
    );
    await page.getByLabel('Task name', { exact: true }).press('Control+Enter');
    await page.locator('.task-editor-form').waitFor({ state: 'hidden' });
    await descriptionSaved;
    assert.match(
      state.tasks.find((item) => item.id === 'review')?.notes ?? '',
      /\[x\] First todo/i,
    );
    await page.reload();
    await openEditor(page);
    assert.equal(await description.getByRole('checkbox').isChecked(), true);
    await description.fill('');
    await geometry(page, width, height);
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
    const savedLongNotes = longNotes.replaceAll('\n', '\n\n');
    await page.getByLabel('Notes', { exact: true }).fill(longNotes);
    await page
      .getByLabel('Task name', { exact: true })
      .fill(
        'A longer task title that should wrap naturally without pushing the save controls beyond the visible screen',
      );
    await geometry(page, width, height);
    await page.getByRole('button', { name: 'Checklist', exact: true }).click();
    const childSaved = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'taskCreate' && call.body?.parentId === 'review',
    );
    await page
      .getByRole('textbox', { name: 'New subtask', exact: true })
      .fill('Check the finishing details');
    await page
      .getByRole('textbox', { name: 'New subtask', exact: true })
      .press('Enter');
    const notes = page.getByLabel('Notes', { exact: true });
    assert(
      await notes.evaluate(
        (field) =>
          field.parentElement!.scrollHeight > field.parentElement!.clientHeight,
      ),
    );
    await geometry(page, width, height);
    await page.screenshot({
      animations: 'disabled',
      path: `${output}/${width}-long-bottom.png`,
    });
    await page.getByLabel('Task name', { exact: true }).press('Control+Enter');
    await page.locator('.task-editor-form').waitFor({ state: 'hidden' });
    await childSaved;
    assert.equal(
      state.tasks.find((t) => t.id === 'review')?.notes,
      savedLongNotes,
    );
    assert(
      state.tasks.some(
        (t) =>
          t.parentId === 'review' && t.title === 'Check the finishing details',
      ),
    );
    await page.reload();
    await openEditor(page, state.tasks.find((t) => t.id === 'review')?.title);
    assert.equal(
      await page.getByLabel('Notes', { exact: true }).innerText(),
      savedLongNotes,
      'Saved notes did not survive reload',
    );
    const savedChild = state.tasks.find((item) => item.parentId === 'review')!;
    const selectedChild = page.getByRole('button', {
      name: 'Subtask: Check the finishing details',
      exact: true,
    });
    const notesSaved = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'taskUpdate' &&
        call.params.id === 'review' &&
        call.body?.notes === 'Keep this draft open',
    );
    await notes.fill('Keep this draft open');
    await notesSaved;
    await notes.and(page.locator(':focus')).waitFor();
    await selectedChild.click();
    const childDeleted = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'taskDelete' && call.params.id === savedChild.id,
    );
    if (width > 760) await selectedChild.press('Delete');
    else
      await page
        .getByRole('button', { name: 'Delete subtask', exact: true })
        .click();
    await selectedChild.waitFor({ state: 'detached' });
    await childDeleted;
    assert.equal(await notes.innerText(), 'Keep this draft open');
    assert.equal(
      state.tasks.find((item) => item.id === 'review')?.notes,
      'Keep this draft open',
    );
    await page.getByLabel('Task name', { exact: true }).press('Escape');
    if (width <= 760) await page.locator('.mobile-fab').click();
    else await page.keyboard.press('Alt+n');
    const newTaskTitle = page.getByLabel('Task name', { exact: true });
    await newTaskTitle.waitFor();
    await page.waitForFunction(
      () =>
        document.activeElement?.getAttribute('name') ===
        'myactivity-task-title',
    );
    assert(
      await newTaskTitle.evaluate(
        (element) => element === document.activeElement,
      ),
      'New task title should receive focus when the editor opens',
    );
    const taskSaved = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'taskCreate' && call.body?.title === 'A fresh task',
    );
    await newTaskTitle.fill('A fresh task');
    const { call } = await taskSaved;
    await waitForWorkspaceIdle(page, 'reviewer');
    await newTaskTitle.and(page.locator(':focus')).waitFor();
    await geometry(page, width, height);
    assert.equal(
      await page
        .getByRole('button', { name: 'Task: A fresh task', exact: true })
        .count(),
      0,
    );
    await page.getByRole('button', { name: 'Checklist', exact: true }).click();
    const newChild = page.getByRole('textbox', {
      name: 'New subtask',
      exact: true,
    });
    const lastEditSaved = waitForWorkspaceResult(
      page,
      (edit) =>
        edit.operation === 'taskCreate' &&
        edit.body?.parentId === call.body?.id &&
        edit.body?.title === 'Keep this subtask',
    );
    await context.setOffline(true);
    await newChild.fill('Keep this subtask');
    await newChild.press('Escape');
    await page.locator('.task-editor-form').waitFor({ state: 'hidden' });
    assert(!state.tasks.some((t) => t.title === 'Keep this subtask'));
    await context.setOffline(false);
    await lastEditSaved;
    assert.equal(
      state.tasks.filter((t) => t.title === 'A fresh task').length,
      1,
    );
    await page.reload();
    await openEditor(page, 'A fresh task');
    await page
      .getByRole('button', { name: 'Subtask: Keep this subtask', exact: true })
      .press('Enter');
    const subtaskName = page.getByRole('textbox', {
      name: 'Subtask name',
      exact: true,
    });
    const renamed = waitForWorkspaceResult(
      page,
      (edit) =>
        edit.operation === 'taskUpdate' &&
        edit.body?.title === 'Keep the latest name',
    );
    await subtaskName.fill('Keep the latest name');
    await subtaskName.press('Escape');
    await renamed;
    await page
      .getByRole('button', {
        name: 'Subtask: Keep the latest name',
        exact: true,
      })
      .waitFor();
    assert.deepEqual(errors, []);
    console.log(
      `PASS editor ${width} × ${height}: in-flow editor, wrapping, checklist, edit/reload/create`,
    );
    await context.close();
  }
  if (
    !process.env.EDITOR_ONLY &&
    !process.env.SCHEDULE_ONLY &&
    !process.env.DESCRIPTION_ONLY
  ) {
    await checkTaskWorkflows({ fixture, openEditor, geometry, output, png });
    await checkResponsiveWorkflows(browser, baseURL);
  }
} finally {
  await browser.close();
}
