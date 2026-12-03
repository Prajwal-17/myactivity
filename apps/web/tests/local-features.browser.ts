// Exercise additional discovered features against synthetic local D1/R2 data.
import {
  observeWorkspace,
  waitForWorkspaceResult,
} from './workspace-browser.ts';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
const base = process.env.BROWSER_BASE_URL || 'http://localhost:5173';
assert(['localhost', '127.0.0.1'].includes(new URL(base).hostname));
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});
await mkdir('outputs/local-dev', { recursive: true });
try {
  for (const width of [1280, 390]) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      isMobile: width < 760,
      hasTouch: width < 760,
      acceptDownloads: true,
    });
    const page = await context.newPage();
    observeWorkspace(page);
    page.on('pageerror', (error) => console.error('PAGE ERROR', error.message));
    page.setDefaultTimeout(30000);
    page.setDefaultNavigationTimeout(120000);
    const run = Date.now();
    const project = `QA project ${run}`;
    await page.goto(base + '/sign-in');
    await page
      .getByLabel('Local workspace email')
      .fill(`features-${run}@example.test`);
    await page
      .getByRole('button', { name: 'Open local workspace', exact: true })
      .click();
    await page.waitForURL('**/today');
    await page.goto(base + '/projects');
    const startProject = async () => {
      if (width <= 760)
        await page
          .getByRole('button', { name: 'Projects', exact: true })
          .click();
      await page
        .getByRole(width <= 760 ? 'menuitem' : 'button', {
          name: 'Add project',
          exact: true,
        })
        .click();
      await page.waitForURL('**/new-project');
    };
    await startProject();
    assert.equal(
      await page.getByLabel('Project name', { exact: true }).inputValue(),
      '',
    );
    await page.goBack();
    await page.waitForURL('**/today');
    await startProject();
    await page.getByLabel('Project name', { exact: true }).fill(project);
    await page.getByLabel('Project name', { exact: true }).press('Enter');
    await page.waitForURL('**/projects/*');
    const projectUrl = page.url();
    const projectMenu = async (name: string) => {
      await page
        .getByRole('button', { name: 'Project options', exact: true })
        .click();
      await page
        .getByRole('menu', { name: 'Project options', exact: true })
        .getByRole('menuitem', { name, exact: true })
        .click();
    };
    const renamed = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'projectUpdate' &&
        call.body?.name === project + ' edited',
    );
    await page
      .getByLabel('Project name', { exact: true })
      .fill(project + ' edited');
    assert.equal((await renamed).status, 200);
    await page
      .getByRole('heading', { name: project + ' edited', exact: true })
      .waitFor();
    await projectMenu('Archive project');
    await page.waitForURL('**/someday');
    if (width <= 760) {
      await page.getByRole('button', { name: 'Projects', exact: true }).click();
      await page
        .getByRole('menuitem', { name: 'Archived projects', exact: true })
        .click();
    } else {
      await page
        .getByRole('link', { name: 'Archived projects', exact: true })
        .click();
    }
    await page.waitForURL('**/archived-projects');
    await page
      .getByRole('button', { name: `Restore ${project} edited`, exact: true })
      .click();
    await page.getByText('No archived projects', { exact: true }).waitFor();
    await page.goto(projectUrl);
    await page
      .getByRole('heading', { name: project + ' edited', exact: true })
      .waitFor();
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
    if (width > 760) await page.keyboard.press('Alt+n');
    else
      await page.getByRole('button', { name: 'Add task', exact: true }).click();
    await page
      .getByPlaceholder('What needs to be done?')
      .fill('QA attachment and duplication');
    const pasteFile = (name: string, type: string, bytes: string) =>
      page.getByLabel('Task name', { exact: true }).evaluate(
        (field, file) => {
          const clipboardData = new DataTransfer();
          clipboardData.items.add(
            new File(
              [Uint8Array.from(atob(file.bytes), (byte) => byte.charCodeAt(0))],
              file.name,
              { type: file.type },
            ),
          );
          field.dispatchEvent(
            new ClipboardEvent('paste', {
              clipboardData,
              bubbles: true,
              cancelable: true,
            }),
          );
        },
        { name, type, bytes },
      );
    const png = await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 4;
      canvas.getContext('2d')!.fillRect(0, 0, 4, 4);
      return canvas.toDataURL('image/png').split(',')[1];
    });
    await pasteFile('pasted.png', 'image/png', png);
    await page
      .getByRole('list', { name: 'Pending attachments' })
      .getByText('pasted.png')
      .waitFor();
    await page.getByLabel('Task name', { exact: true }).evaluate((field) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData(
        'text/html',
        '<img alt="rich.png" src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jT1kAAAAASUVORK5CYII=">',
      );
      field.dispatchEvent(
        new ClipboardEvent('paste', {
          clipboardData,
          bubbles: true,
          cancelable: true,
        }),
      );
    });
    await page
      .getByRole('button', { name: 'Remove rich.png', exact: true })
      .click();
    await page.getByLabel('Notes', { exact: true }).fill('Local fixture notes');
    const created = waitForWorkspaceResult(
      page,
      (call) => call.operation === 'taskCreate',
    );
    await page.getByLabel('Task name', { exact: true }).press('Enter');
    assert.equal(
      (await created).status,
      201,
      'The draft must sync before its files are uploaded',
    );
    await page
      .getByRole('form', { name: 'New task' })
      .waitFor({ state: 'hidden' });
    await page
      .getByRole('button', {
        name: 'Task: QA attachment and duplication',
        exact: true,
      })
      .click();
    await page
      .getByRole('button', { name: 'View pasted.png', exact: true })
      .waitFor();
    await pasteFile(
      'pasted.txt',
      'text/plain',
      Buffer.from('Clipboard document').toString('base64'),
    );
    await page
      .getByRole('link', { name: 'Download pasted.txt', exact: true })
      .waitFor();
    await page
      .getByRole('button', { name: 'Attachments', exact: true })
      .click();
    await page
      .locator('input[type=file]:enabled')
      .waitFor({ state: 'attached' })
      .catch(async (error) => {
        console.error(await page.locator('body').innerText());
        throw error;
      });
    await page.getByLabel('Choose task attachments').setInputFiles({
      name: 'qa-local.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('local fixture bytes'),
    });
    await page
      .getByRole('link', { name: 'Download qa-local.txt', exact: true })
      .waitFor()
      .catch(async (error) => {
        console.error(await page.locator('body').innerText());
        throw error;
      });
    const download = page.waitForEvent('download');
    await page
      .getByRole('link', { name: 'Download qa-local.txt', exact: true })
      .click();
    assert.equal((await download).suggestedFilename(), 'qa-local.txt');
    await page
      .getByRole('button', { name: 'Delete qa-local.txt', exact: true })
      .click();
    await page.getByRole('button', { name: 'Keep file', exact: true }).click();
    await page
      .getByRole('button', { name: 'Delete qa-local.txt', exact: true })
      .click();
    await page
      .getByRole('button', { name: 'Delete attachment', exact: true })
      .click();
    await page
      .getByRole('link', { name: 'Download qa-local.txt', exact: true })
      .waitFor({ state: 'hidden' });
    await page.getByRole('alertdialog').waitFor({ state: 'hidden' });
    await page.reload();
    const original = page.getByRole('button', {
      name: 'Task: QA attachment and duplication',
      exact: true,
    });
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const imageDownload = '**/api/attachments/*/download?inline=1';
    const imageGate = Promise.withResolvers<void>();
    await page.route(imageDownload, async (route) => {
      await imageGate.promise;
      await route.continue();
    });
    await original.click({ button: 'right' });
    await page
      .getByRole('menuitem', { name: 'Copy task', exact: true })
      .click();
    await page
      .getByText('Preparing task attachments…', { exact: true })
      .waitFor();
    imageGate.resolve();
    await page.getByText('Copied to clipboard', { exact: true }).waitFor();
    await page.unroute(imageDownload);
    const copied = await page.evaluate(async () => {
      const [item] = await navigator.clipboard.read();
      return {
        html: await (await item.getType('text/html')).text(),
        text: await (await item.getType('text/plain')).text(),
        pngSize: (await item.getType('image/png')).size,
      };
    });
    assert.match(copied.html, /data:image\/png;base64,/);
    assert.match(copied.html, /pasted\.txt/);
    assert.match(copied.text, /- \[ \] QA attachment and duplication/);
    assert.ok(copied.pngSize > 0);

    if (width === 1280) {
      await page.route(
        imageDownload,
        (route) => route.fulfill({ status: 503 }),
        { times: 1 },
      );
      await original.click({ button: 'right' });
      await page
        .getByRole('menuitem', { name: 'Copy task', exact: true })
        .click();
      await page
        .getByText(
          'Copied available content. Some attachments could not be loaded.',
          { exact: true },
        )
        .waitFor();
      const [text, html] = await page.evaluate(async () => {
        const [item] = await navigator.clipboard.read();
        return Promise.all(
          ['text/plain', 'text/html'].map(async (type) =>
            (await item.getType(type)).text(),
          ),
        );
      });
      assert.match(text, /QA attachment and duplication/);
      assert.match(html, /pasted\.txt/);
      assert.doesNotMatch(html, /data:image/);

      await page.evaluate(() => {
        const clipboard = navigator.clipboard;
        Object.defineProperty(clipboard, 'write', {
          configurable: true,
          value: async () => {
            Reflect.deleteProperty(clipboard, 'write');
            throw new DOMException(
              'User activation expired',
              'NotAllowedError',
            );
          },
        });
      });
      await original.click({ button: 'right' });
      await page
        .getByRole('menuitem', { name: 'Copy task', exact: true })
        .click();
      const retryCopy = page.getByRole('button', {
        name: 'Copy now',
        exact: true,
      });
      await retryCopy.click();
      await page.waitForFunction(async () => {
        const [item] = await navigator.clipboard.read();
        return item.types.includes('image/png');
      });
      await retryCopy.waitFor({ state: 'hidden' });
    }
    await original.click({ button: 'right' });
    const copiedImage = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        response.url().includes('/attachments?filename=pasted.png') &&
        response.status() === 201,
    );
    const copiedDocument = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        response.url().includes('/attachments?filename=pasted.txt') &&
        response.status() === 201,
    );
    await page
      .getByRole('menuitem', { name: 'Duplicate task', exact: true })
      .click();
    const duplicate = page.getByRole('button', {
      name: 'Task: QA attachment and duplication (copy)',
      exact: true,
    });
    await Promise.all([copiedImage, copiedDocument]);
    await duplicate.click();
    await page
      .getByRole('button', { name: 'Delete task', exact: true })
      .click();
    await duplicate.waitFor({ state: 'hidden' });
    await page.reload();
    await page
      .getByRole('button', {
        name: 'Task: QA attachment and duplication',
        exact: true,
      })
      .waitFor();
    await duplicate.waitFor({ state: 'hidden' });
    await page.screenshot({
      path: `outputs/local-dev/${width}-project.png`,
      fullPage: true,
    });
    if (width > 760) {
      const expand = page.getByRole('button', { name: 'Expand sidebar' });
      if (await expand.isVisible()) await expand.click();
      await page.getByRole('button', { name: 'Keyboard shortcuts' }).click();
    } else {
      await page.keyboard.press('Alt+/');
    }
    await page.getByRole('dialog').waitFor();
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await projectMenu('Delete project');
    await page
      .getByRole('button', { name: 'Keep project', exact: true })
      .click();
    await page.getByRole('alertdialog').waitFor({ state: 'hidden' });
    assert.equal(page.url(), projectUrl);
    await projectMenu('Delete project');
    const deletedProject = waitForWorkspaceResult(
      page,
      (call) => call.operation === 'projectDelete',
    );
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Delete project', exact: true })
      .click();
    assert.equal(
      (await deletedProject).status,
      200,
      'Project deletion with task reassignment must succeed',
    );
    await page.waitForURL('**/all-tasks');
    await page.goto(base + '/projects');
    assert.equal(
      await page
        .getByRole('link', { name: project + ' edited', exact: true })
        .count(),
      0,
    );
    const remainingTasks = (await (
      await context.request.get(base + '/api/tasks')
    ).json()) as { tasks: { title: string; projectId: string | null }[] };
    assert.equal(remainingTasks.tasks.length, 1);
    assert(
      remainingTasks.tasks.every((task) => task.projectId === null),
      'Deleting a project must preserve its tasks without a project',
    );
    // Synthetic local fixtures exercise long project lists without touching real records.
    for (let index = 0; index < 24; index++) {
      const response = await context.request.post(base + '/api/projects', {
        headers: { Origin: base },
        data: {
          id: `qa-page-${run}-${index}`,
          name: `Pagination ${String(index).padStart(2, '0')}`,
          color: 'blue',
          position: index,
        },
      });
      assert.equal(response.status(), 201);
    }
    if (width > 760) {
      await page.goto(base + '/someday');
      const expand = page.getByRole('button', { name: 'Expand sidebar' });
      if (await expand.isVisible()) await expand.click();
      const projects = page.getByRole('navigation', {
        name: 'Projects',
        exact: true,
      });
      await projects
        .getByRole('button', { name: 'Pagination 23', exact: true })
        .scrollIntoViewIfNeeded();
      assert.equal(
        await projects.getByRole('button', { name: /^Pagination/ }).count(),
        24,
      );
      await projects
        .getByRole('button', { name: 'Pagination 23', exact: true })
        .click();
      await page
        .getByRole('heading', { name: 'Pagination 23', exact: true })
        .waitFor();
    } else {
      await page.reload();
      const projects = page.getByRole('button', {
        name: 'Projects',
        exact: true,
      });
      await projects.click();
      const menu = page.getByRole('menu', { name: 'Projects', exact: true });
      await menu
        .getByRole('menuitem', { name: 'Pagination 23', exact: true })
        .scrollIntoViewIfNeeded();
      assert.equal(
        await menu.getByRole('menuitem', { name: /^Pagination/ }).count(),
        24,
      );
      await menu
        .getByRole('menuitem', { name: 'Pagination 00', exact: true })
        .click();
      await page
        .getByRole('heading', { name: 'Pagination 00', exact: true })
        .waitFor();
      await page.goBack();
      await projects.click();
      await menu
        .getByRole('menuitem', { name: 'Pagination 00', exact: true })
        .waitFor();
    }
    console.log(
      `PASS local features ${width}px: project autosave/archive/restore/delete, attachment upload/download/cancel/delete, task duplicate/delete/undo/reload, shortcuts, and long project lists`,
    );
    await context.close();
  }
} finally {
  await browser.close();
}
