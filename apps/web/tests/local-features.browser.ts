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
    await page.waitForURL('**/week');
    await page.goto(base + '/projects');
    await page
      .getByRole('button', { name: 'Add project', exact: true })
      .first()
      .click();
    await page
      .getByLabel('Project name', { exact: true })
      .fill('Canceled project');
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await page
      .getByRole('button', { name: 'Add project', exact: true })
      .first()
      .click();
    await page.getByLabel('Project name', { exact: true }).fill(project);
    await page.getByRole('button', { name: 'Random', exact: true }).click();
    await page.getByRole('button', { name: 'Blue', exact: true }).click();
    await page
      .getByRole('button', { name: 'Create project', exact: true })
      .click();
    await page.waitForURL('**/projects/*');
    const projectUrl = page.url();
    const menu = async (name: string) => {
      await page
        .getByRole('button', { name: 'More page options', exact: true })
        .click();
      await page.getByRole('menuitem', { name, exact: true }).click();
    };
    await menu('Edit project');
    await page
      .getByLabel('Project name', { exact: true })
      .fill(project + ' edited');
    await page.getByRole('button', { name: 'Amber', exact: true }).click();
    await page
      .getByRole('button', { name: 'Save changes', exact: true })
      .click();
    await page
      .getByRole('heading', { name: project + ' edited', exact: true })
      .waitFor();
    await menu('Archive project');
    await page.waitForURL('**/someday');
    await page.goto(base + '/projects');
    assert.equal(
      await page
        .getByRole('link', { name: project + ' edited', exact: true })
        .count(),
      0,
    );
    await page
      .getByRole('button', { name: 'Archived projects', exact: true })
      .click();
    await page.getByRole('button', { name: 'Restore', exact: true }).click();
    await page.getByText('No archived projects', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await page
      .getByRole('link', { name: project + ' edited', exact: true })
      .click();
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
    await page.getByLabel('Notes', { exact: true }).fill('Local fixture notes');
    await page
      .getByRole('button', { name: 'Move to project', exact: true })
      .click();
    await page
      .getByRole('option', { name: project + ' edited', exact: true })
      .click();
    const created = waitForWorkspaceResult(
      page,
      (call) => call.operation === 'taskCreate',
    );
    await page
      .getByRole('button', { name: 'Create task', exact: true })
      .click();
    assert.equal(
      (await created).status,
      201,
      'The task must be saved before adding files',
    );
    await page
      .getByRole('button', {
        name: 'Task: QA attachment and duplication',
        exact: true,
      })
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
    await page
      .getByRole('button', { name: 'Duplicate task', exact: true })
      .click();
    const duplicate = page.getByRole('button', {
      name: 'Task: QA attachment and duplication (copy)',
      exact: true,
    });
    await duplicate.click();
    await page
      .getByRole('button', { name: 'Delete task', exact: true })
      .click();
    await page.getByRole('button', { name: 'Keep task', exact: true }).click();
    await page.getByRole('alertdialog').waitFor({ state: 'hidden' });
    await page
      .getByRole('button', { name: 'Delete task', exact: true })
      .click();
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Delete task', exact: true })
      .click();
    await duplicate.waitFor({ state: 'hidden' });
    if (width > 760) {
      await page.getByRole('button', { name: 'Undo', exact: true }).click();
      await duplicate.waitFor();
      await page.reload();
      await duplicate.waitFor();
    } else {
      await page.reload();
      await page
        .getByRole('button', {
          name: 'Task: QA attachment and duplication',
          exact: true,
        })
        .waitFor();
      await duplicate.waitFor({ state: 'hidden' });
    }
    await page.screenshot({
      path: `outputs/local-dev/${width}-project.png`,
      fullPage: true,
    });
    if (width > 760) {
      await page.keyboard.press('Control+b');
      await page.getByRole('button', { name: 'Keyboard shortcuts' }).click();
    } else {
      await page.keyboard.press('Alt+/');
    }
    await page.getByRole('dialog').waitFor();
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await menu('Delete project');
    await page
      .getByRole('button', { name: 'Keep project', exact: true })
      .click();
    await page.getByRole('alertdialog').waitFor({ state: 'hidden' });
    assert.equal(page.url(), projectUrl);
    await menu('Delete project');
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
    await page.waitForURL('**/someday');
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
    assert.equal(remainingTasks.tasks.length, width > 760 ? 2 : 1);
    assert(
      remainingTasks.tasks.every((task) => task.projectId === null),
      'Deleting a project must preserve its tasks in Someday',
    );
    // Synthetic local fixtures expose pagination without touching real records.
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
      await page
        .getByRole('button', { name: 'Expand sidebar', exact: true })
        .click();
      const previous = page.getByRole('button', {
        name: 'Previous projects',
        exact: true,
      });
      const next = page.getByRole('button', {
        name: 'Next projects',
        exact: true,
      });
      assert(await previous.isDisabled());
      let pages = 0;
      while (await next.isEnabled()) {
        await next.click();
        assert(++pages < 10);
      }
      assert(pages > 0);
      while (await previous.isEnabled()) await previous.click();
      await page
        .getByRole('button', { name: 'Pagination 00', exact: true })
        .waitFor();
    } else {
      await page.reload();
      const directory = page.getByRole('navigation', {
        name: 'Projects',
        exact: true,
      });
      await directory
        .getByRole('link', { name: 'Pagination 23', exact: true })
        .waitFor();
      assert.equal(await directory.getByRole('link').count(), 24);
      await directory
        .getByRole('link', { name: 'Pagination 00', exact: true })
        .click();
      await page
        .getByRole('heading', { name: 'Pagination 00', exact: true })
        .waitFor();
      await page.goBack();
      await directory
        .getByRole('link', { name: 'Pagination 00', exact: true })
        .waitFor();
    }
    console.log(
      `PASS local features ${width}px: project cancel/create/colors/edit/archive/restore/delete, attachment upload/download/cancel/delete, task duplicate/delete/undo/reload, shortcuts, sidebar and project pagination/directory`,
    );
    await context.close();
  }
} finally {
  await browser.close();
}
