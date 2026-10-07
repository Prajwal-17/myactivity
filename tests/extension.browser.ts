import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser } from 'playwright';
import { checkPalette } from './visual-checks.browser.ts';

interface ExtensionTask {
  id: string;
  title: string;
  position: number;
  parentId: string | null;
  projectId: string | null;
  date: string | null;
  completedAt: string | null;
  [key: string]: unknown;
}

interface ExtensionWrite {
  id: string;
  method: string;
  body: Record<string, unknown>;
}

export async function checkExtensionWorkflows(browser: Browser): Promise<void> {
  const root = resolve('extension');
  const server = createServer(async (request, response) => {
    const file = resolve(
      root,
      '.' + new URL(request.url ?? '/', 'http://localhost').pathname,
    );
    if (!file.startsWith(root + '/')) {
      response.writeHead(404).end();
      return;
    }
    try {
      const mime: Record<string, string> = {
        '.html': 'text/html',
        '.js': 'text/javascript',
        '.css': 'text/css',
        '.woff2': 'font/woff2',
        '.png': 'image/png',
      };
      response.setHeader(
        'Content-Type',
        mime[extname(file)] || 'application/octet-stream',
      );
      response.end(await readFile(file));
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise<void>((resolve) =>
    server.listen(0, '127.0.0.1', resolve),
  );
  const address = server.address();
  const port =
    typeof address === 'object' && address !== null ? address.port : 0;
  const origin = 'http://127.0.0.1:' + port;
  const context = await browser.newContext({
    viewport: { width: 420, height: 740 },
  });
  const page = await context.newPage();
  const errors: string[] = [];
  const writes: ExtensionWrite[] = [];
  const gates = new Map<string, (value: boolean) => void>();
  let reads = 0;
  const tasks: ExtensionTask[] = ['a', 'b'].map((id, position) => ({
    id,
    title: id === 'a' ? 'Review the release' : 'Clean up documentation',
    position,
    parentId: null,
    projectId: null,
    date: null,
    completedAt: null,
  }));
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    (window as unknown as Record<string, unknown>).chrome = {
      storage: {
        local: {
          get: async () => ({
            origin: 'http://localhost:3000',
            ...JSON.parse(
              localStorage.getItem('extension-test-storage') || '{}',
            ),
          }),
          set: async (patch: Record<string, unknown>) =>
            localStorage.setItem(
              'extension-test-storage',
              JSON.stringify({
                ...JSON.parse(
                  localStorage.getItem('extension-test-storage') || '{}',
                ),
                ...patch,
              }),
            ),
        },
      },
      tabs: { create: async () => {} },
      runtime: { openOptionsPage: async () => {} },
    };
  });
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const method = request.method();
    const path = new URL(request.url()).pathname;
    const headers = {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
    };
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (method === 'GET') {
      reads++;
      return route.fulfill({
        headers,
        json: path.endsWith('/me')
          ? { user: { id: 'developer' } }
          : path.endsWith('/projects')
            ? { projects: [] }
            : { tasks },
      });
    }
    const body = request.postDataJSON() as Record<string, unknown>;
    const id =
      method === 'POST'
        ? (body.id as string)
        : (path.split('/').at(-1) as string);
    writes.push({ id, method, body });
    const success = await new Promise<boolean>((resolve) =>
      gates.set(id, resolve),
    );
    if (!success)
      return route.fulfill({
        status: 500,
        headers,
        json: { error: 'Simulated extension save failure' },
      });
    if (method === 'POST') tasks.push(body as unknown as ExtensionTask);
    else
      Object.assign(
        tasks.find((task) => task.id === id)!,
        body,
      );
    return route.fulfill({
      headers,
      json: { task: tasks.find((task) => task.id === id) },
    });
  });
  const gate = async (id: string): Promise<void> => {
    for (let i = 0; i < 100 && !gates.has(id); i++)
      await new Promise((resolve) => setTimeout(resolve, 20));
    assert(gates.has(id), 'Missing request for ' + id);
  };
  try {
    await page.goto(origin + '/popup.html');
    await page
      .getByRole('button', { name: 'Complete Review the release', exact: true })
      .waitFor();
    await page.evaluate(() => document.fonts.ready);
    await mkdir('.impeccable/review', { recursive: true });
    await page.screenshot({ path: '.impeccable/review/extension-popup.png' });
    await page.locator('#task-title').fill('First capture');
    await page
      .locator('#capture-form')
      .evaluate((form) =>
        (form as HTMLFormElement).requestSubmit(),
      );
    await page.waitForFunction(
      () => document.querySelector<HTMLInputElement>('#task-title')?.value === '',
    );
    await gate(writes[0].id);
    const first = writes[0].id;
    await page
      .getByRole('button', { name: 'Complete Review the release', exact: true })
      .click();
    await gate('a');
    await page.locator('#task-title').fill('Second capture');
    await page
      .locator('#capture-form')
      .evaluate((form) =>
        (form as HTMLFormElement).requestSubmit(),
      );
    await page.waitForFunction(
      () => document.querySelector<HTMLInputElement>('#task-title')?.value === '',
    );
    await gate(writes[2].id);
    const second = writes[2].id;
    await page.locator('#task-title').fill('Draft still being written');
    assert(
      await page
        .getByRole('button', {
          name: 'Complete Clean up documentation',
          exact: true,
        })
        .isEnabled(),
    );
    const firstFailed = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' && response.status() === 500,
    );
    gates.get(first)?.(false);
    await firstFailed;
    await page
      .getByRole('button', { name: 'Retry failed capture', exact: true })
      .waitFor();
    assert.equal(
      await page.locator('#task-title').inputValue(),
      'Draft still being written',
    );
    gates.get(second)?.(true);
    gates.get('a')?.(true);
    await page.getByText('Needs attention', { exact: true }).waitFor();
    assert.equal(
      await page.locator('#task-title').inputValue(),
      'Draft still being written',
    );
    await page
      .getByRole('button', { name: 'Retry failed capture', exact: true })
      .click();
    await page.waitForFunction(
      () => document.querySelector<HTMLElement>('#retry-save')?.hidden,
    );
    // The retry keeps the original UUID, preventing a different task on each attempt.
    for (let i = 0; i < 100 && writes.length < 4; i++)
      await new Promise((resolve) => setTimeout(resolve, 20));
    assert.equal(writes[3].id, first);
    gates.get(first)?.(true);
    await page.getByText('Synced', { exact: true }).waitFor();
    assert.equal(
      reads,
      3,
      'Saves must not reload the whole extension workspace',
    );
    assert.equal(
      await page.locator('#task-title').inputValue(),
      'Draft still being written',
    );
    await page.setViewportSize({ width: 900, height: 740 });
    await page.goto(origin + '/options.html');
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: '.impeccable/review/extension-options.png' });
    for (const theme of ['light', 'dark']) {
      await page.locator('#appearance').selectOption(theme);
      await page.waitForFunction(
        (theme) => document.documentElement.dataset.theme === theme,
        theme,
      );
      await checkPalette(page);
      await page.screenshot({
        path: `.impeccable/review/extension-options-${theme}.png`,
      });
      await page.setViewportSize({ width: 420, height: 740 });
      await page.goto(origin + '/popup.html');
      await page.waitForFunction(
        (theme) => document.documentElement.dataset.theme === theme,
        theme,
      );
      await checkPalette(page);
      await page.screenshot({
        path: `.impeccable/review/extension-popup-${theme}.png`,
      });
      await page.setViewportSize({ width: 900, height: 740 });
      await page.goto(origin + '/options.html');
    }
    assert.equal(await page.locator('#appearance option').count(), 2);
    assert.equal(
      await page.locator('#appearance option[value="system"]').count(),
      0,
    );
    assert.deepEqual(errors, []);
    console.log(
      'PASS extension: concurrent capture/completion, preserved draft, retry, light/dark palettes, and saved appearance',
    );
  } finally {
    await context.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXECUTABLE_PATH,
  });
  try {
    await checkExtensionWorkflows(browser);
  } finally {
    await browser.close();
  }
}
