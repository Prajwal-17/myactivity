// Exercise additional discovered features against synthetic local D1/R2 data.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
const base = process.env.BROWSER_BASE_URL || 'http://127.0.0.1:3000';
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
    if (width < 760)
      await context.addInitScript(() =>
        Object.defineProperty(navigator, 'locks', { value: undefined }),
      );
    const page = await context.newPage();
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
    await page
      .getByRole('button', { name: 'New project', exact: true })
      .first()
      .click();
    await page
      .getByLabel('Project name', { exact: true })
      .fill('Canceled project');
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await page
      .getByRole('button', { name: 'New project', exact: true })
      .first()
      .click();
    await page.getByLabel('Project name', { exact: true }).fill(project);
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
    await page.getByText('Archived', { exact: true }).waitFor();
    await page.goto(base + '/projects');
    assert.equal(
      await page
        .getByRole('link', { name: project + ' edited', exact: true })
        .count(),
      0,
    );
    await page.getByRole('link', { name: 'Archived', exact: true }).click();
    await page
      .getByRole('button', {
        name: 'Restore ' + project + ' edited',
        exact: true,
      })
      .click();
    await page.getByText('No archived projects', { exact: true }).waitFor();
    await page.getByRole('link', { name: 'Active', exact: true }).click();
    await page
      .locator('main')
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
      .getByRole('button', { name: 'Create task', exact: true })
      .click();
    await page
      .getByRole('button', {
        name: 'Task: QA attachment and duplication',
        exact: true,
      })
      .click();
    await page
      .locator('input[type=file]:enabled')
      .waitFor({ state: 'attached' });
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
    if (width < 760) {
      await page.reload();
      await duplicate.waitFor({ state: 'hidden' });
      await page
        .getByRole('button', {
          name: 'Sync details · Task deleted',
          exact: true,
        })
        .filter({ visible: true })
        .first()
        .click();
    }
    await page
      .getByRole('button', { name: 'Undo', exact: true })
      .filter({ visible: true })
      .first()
      .click();
    await duplicate.waitFor();
    await page.reload();
    await duplicate.waitFor();
    await page.screenshot({
      path: `outputs/local-dev/${width}-project.png`,
      fullPage: true,
    });
    await page.keyboard.press('Alt+/');
    await page.getByRole('dialog').waitFor();
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await menu('Delete project');
    await page
      .getByRole('button', { name: 'Keep project', exact: true })
      .click();
    await page.getByRole('alertdialog').waitFor({ state: 'hidden' });
    assert.equal(page.url(), projectUrl);
    await menu('Delete project');
    const deletedProject = page.waitForResponse(
      (response) =>
        response.request().method() === 'DELETE' &&
        response.url().includes('/api/projects/'),
    );
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Delete project', exact: true })
      .click();
    assert.equal(
      (await deletedProject).status(),
      200,
      'Project deletion with task reassignment must succeed',
    );
    await page.waitForURL('**/projects');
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
    assert.equal(remainingTasks.tasks.length, 2);
    assert(
      remainingTasks.tasks.every((task) => task.projectId === null),
      'Deleting a project must preserve its tasks in Inbox',
    );
    // Synthetic local fixtures expose pagination without touching real records.
    for (let index = 0; index < 25; index++) {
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
    await page.reload();
    await page
      .getByRole('link', { name: 'Pagination 00', exact: false })
      .filter({ visible: true })
      .last()
      .waitFor();
    const pagination = page.getByRole('button', { name: 'Show more projects' });
    await pagination.click();
    await pagination.waitFor({ state: 'hidden' });
    await page
      .locator('main')
      .getByRole('link', { name: 'Pagination 24', exact: false })
      .click();
    await page
      .getByRole('heading', { name: 'Pagination 24', exact: true })
      .waitFor();
    await page.goBack();
    await page
      .getByRole('heading', { name: 'Projects', exact: true })
      .waitFor();
    console.log(
      `PASS local features ${width}px: project cancel/create/colors/edit/archive/restore/delete, attachment upload/download/cancel/delete, task duplicate/delete/undo/reload, shortcuts, sidebar and project pagination/directory`,
    );
    await context.close();
  }
} finally {
  await browser.close();
}
