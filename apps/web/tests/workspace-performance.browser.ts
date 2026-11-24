// Dev-only render instrumentation is injected into served modules, never app code.
// All resources are synthetic. Run with PROFILE_LABEL=before|after against pnpm dev.
import { mockWorkspace } from './workspace-browser.ts';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const label = process.env.PROFILE_LABEL || 'after';
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
page.setDefaultTimeout(60000);
const stamp = '2026-10-10T10:00:00Z';
const tasks = Array.from({ length: 500 }, (_, i) => ({
  id: `task-${i}`,
  title: `Review release ${i}`,
  notes: i % 5 ? '' : 'Check the release notes.',
  parentId: null,
  projectId: null,
  date: null,
  time: null,
  completedAt: null,
  position: i * 1024,
  createdAt: stamp,
  updatedAt: stamp,
}));
const resources = tasks.flatMap((task, i) => [
  task,
  {
    ...task,
    id: `child-${i}`,
    title: `Verify the checklist ${i}`,
    parentId: task.id,
    position: 0,
  },
]);
let releaseSave: (() => void) | undefined;
let markSaveStarted!: () => void;
const saveStarted = new Promise<void>((resolve) => {
  markSaveStarted = resolve;
});
try {
  await page.route(
    /\/src\/(components\/TaskRow|features\/workspace\/Workspace|store)\.tsx?(\?|$)/,
    async (route) => {
      const response = await route.fetch();
      let body = await response.text();
      if (route.request().url().includes('TaskRow.tsx')) {
        assert(
          body.includes('function TaskRow('),
          'Instrument the actual TaskRow module',
        );
        body = body.replace(
          /function TaskRow\([\s\S]*?\) \{/,
          (match) =>
            `${match}\nglobalThis.__profileRows ??= {}; globalThis.__profileRows[task.id] = (globalThis.__profileRows[task.id] || 0) + 1;`,
        );
      } else if (route.request().url().includes('Workspace.tsx')) {
        body = body.replace(
          /function App\([^\n]*\) \{/,
          (match) =>
            `${match}\nglobalThis.__profileApp = (globalThis.__profileApp || 0) + 1;`,
        );
      } else {
        body += '\nglobalThis.__profileStore = useStore;';
      }
      await route.fulfill({ response, body });
    },
  );
  await mockWorkspace(page, async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path === '/api/me')
      return route.fulfill({
        json: { user: { id: 'demo', email: 'profile@example.test' } },
      });
    if (path === '/api/projects')
      return route.fulfill({
        json: {
          projects: Array.from({ length: 50 }, (_, i) => ({
            id: `project-${i}`,
            name: `Project ${i}`,
            position: i,
            color: 'blue',
            archived: false,
          })),
        },
      });
    if (request.method() === 'GET')
      return route.fulfill({ json: { tasks: resources } });
    assert.equal(request.method(), 'PATCH');
    await new Promise<void>((resolve) => {
      releaseSave = resolve;
      markSaveStarted();
    });
    Object.assign(resources[0], request.postDataJSON());
    return route.fulfill({
      json: { task: resources[0] },
    });
  });
  await page.goto(
    (process.env.BROWSER_BASE_URL || 'http://localhost:5173') + '/someday',
    { waitUntil: 'domcontentloaded' },
  );
  await page.locator('[data-task-id="task-499"]').waitFor();
  await page.waitForFunction(() => Boolean((window as any).__profileStore));
  await page.waitForTimeout(500);
  const results: Record<string, unknown> = {};
  for (const operation of [
    'pending-count',
    'edit',
    'save-ack',
    'attachment-flag',
  ]) {
    await page.evaluate(() => {
      (window as any).__profileRows = {};
      (window as any).__profileApp = 0;
    });
    const started = performance.now();
    if (operation === 'save-ack') {
      assert(releaseSave);
      releaseSave();
      await page.waitForFunction(
        () => (window as any).__profileStore.getState().pendingCount === 0,
      );
    } else {
      await page.evaluate((operation) => {
        const store = (window as any).__profileStore;
        if (operation === 'pending-count') store.setState({ pendingCount: 1 });
        if (operation === 'attachment-flag')
          store.setState({ hasAttachments: { 'task-2': true } });
        if (operation === 'edit')
          void store
            .getState()
            .updateTask('task-0', { notes: 'Updated release notes' });
      }, operation);
      if (operation === 'edit') await saveStarted;
    }
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    const renders = await page.evaluate(() => ({
      appRenders: (window as any).__profileApp,
      taskRows: Object.keys((window as any).__profileRows).length,
      rowRenders: Object.values((window as any).__profileRows).reduce<number>(
        (sum, count) => sum + Number(count),
        0,
      ),
    }));
    results[operation] = {
      ...renders,
      elapsedMs: Math.round(performance.now() - started),
    };
    if (label !== 'before') {
      if (operation === 'pending-count' || operation === 'save-ack')
        assert.equal(renders.taskRows, 0, operation);
      if (operation === 'edit' || operation === 'attachment-flag')
        assert.equal(renders.taskRows, 1, operation);
    }
  }
  await mkdir('outputs/performance', { recursive: true });
  await writeFile(
    `outputs/performance/${label}.json`,
    JSON.stringify(
      {
        tasks: 500,
        subtasks: 500,
        projects: 50,
        browser: 'Chromium, development build',
        results,
      },
      null,
      2,
    ),
  );
  console.log(JSON.stringify({ label, results }));
} finally {
  await browser.close();
}
