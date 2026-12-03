import assert from 'node:assert/strict';
import { dayKey } from '@myactivity/shared/domain/dates';
import { chromium } from 'playwright';
import {
  observeWorkspace,
  waitForWorkspaceResult,
} from './workspace-browser.ts';

const base = process.env.BROWSER_BASE_URL || 'http://localhost:5173';
assert(['localhost', '127.0.0.1'].includes(new URL(base).hostname));
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});

try {
  for (const width of [1280, 390]) {
    const mobile = width < 760;
    const page = await browser.newPage({
      viewport: { width, height: 844 },
      isMobile: mobile,
      hasTouch: mobile,
      reducedMotion: 'reduce',
    });
    observeWorkspace(page);
    await page.goto(base + '/sign-in');
    await page
      .getByLabel('Local workspace email')
      .fill(`project-workflow-${width}-${Date.now()}@example.test`);
    await page.getByRole('button', { name: 'Open local workspace' }).click();
    await page.waitForURL('**/week');

    if (mobile)
      await page.getByRole('button', { name: 'Projects', exact: true }).click();
    await page
      .getByRole(mobile ? 'menuitem' : 'button', {
        name: 'Add project',
        exact: true,
      })
      .click();
    await page.waitForURL('**/new-project');
    assert.equal(await page.getByRole('dialog').count(), 0);
    const name = page.getByRole('textbox', { name: 'Project name' });
    await name.and(page.locator(':focus')).waitFor();
    if (mobile)
      assert.equal(
        await page
          .getByRole('button', { name: 'Projects', exact: true })
          .getAttribute('aria-current'),
        'page',
      );
    await name.fill('Home Reset');
    const description = page.getByRole('textbox', {
      name: 'Project description',
    });
    await description.fill('Keep the essentials in working order.');
    const created = waitForWorkspaceResult(
      page,
      (call) => call.operation === 'projectCreate',
    );
    await page.getByRole('button', { name: 'Create project' }).click();
    assert.equal((await created).status, 201);
    await page.waitForURL('**/projects/*');
    const originalUrl = new URL(page.url());
    const originalId = originalUrl.pathname.split('/').at(-1)!;

    const editDescription = page.getByRole('button', {
      name: 'Edit project description',
    });
    assert.equal(
      await editDescription.textContent(),
      'Keep the essentials in working order.',
    );
    await editDescription.click();
    await description.and(page.locator(':focus')).waitFor();
    await description.fill('Draft');
    await description.press('Escape');
    await editDescription.and(page.locator(':focus')).waitFor();
    assert.equal(
      await editDescription.textContent(),
      'Keep the essentials in working order.',
    );

    await editDescription.click();
    await description.fill('Kitchen first.\nThen the hallway.');
    const saved = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'projectUpdate' && call.params.id === originalId,
    );
    await page.getByRole('button', { name: 'Save changes' }).click();
    assert.equal((await saved).status, 200);

    const taskId = crypto.randomUUID();
    const taskFields = {
      projectId: originalId,
      notes: '',
      time: null,
      completedAt: null,
      position: 0,
    };
    for (const data of [
      {
        ...taskFields,
        id: taskId,
        parentId: null,
        date: null,
        title: 'Check the lights',
      },
      {
        ...taskFields,
        id: crypto.randomUUID(),
        parentId: taskId,
        date: null,
        title: 'Find spare bulbs',
      },
    ]) {
      const response = await page.request.post(base + '/api/tasks', {
        headers: { Origin: base },
        data,
      });
      assert.equal(response.status(), 201);
    }
    await page.reload();
    await page.getByText('Kitchen first. Then the hallway.').waitFor();
    await page
      .getByRole('button', { name: 'Task: Check the lights', exact: true })
      .click();
    const toolbar = page.locator('[data-composer-toolbar]');
    const dateButton = toolbar.getByRole('button', { name: 'Task date' });
    assert.equal(await toolbar.locator('time').count(), 0);
    await dateButton.click();
    await page
      .getByRole('dialog', { name: 'Choose date' })
      .getByRole('button', { name: 'Today', exact: true })
      .click();
    const date = toolbar.locator('time');
    assert.equal(await date.innerText(), 'Today');
    assert.equal(await date.getAttribute('datetime'), dayKey());
    const dateBounds = await date.boundingBox();
    const buttonBounds = await dateButton.boundingBox();
    const checklistBounds = await toolbar
      .getByRole('button', { name: 'Checklist' })
      .boundingBox();
    assert(dateBounds && buttonBounds && checklistBounds);
    assert(dateBounds.x + dateBounds.width < checklistBounds.x);
    assert(checklistBounds.x < buttonBounds.x);
    const taskScheduled = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'taskUpdate' &&
        call.params.id === taskId &&
        call.body?.date === dayKey(),
    );
    await page
      .getByRole('textbox', { name: 'Task name' })
      .press('Control+Enter');
    assert.equal((await taskScheduled).status, 200);
    await page
      .locator(`[data-task-id="${taskId}"] [data-task-indicator="today"]`)
      .waitFor();

    const options = page.getByRole('button', {
      name: 'Project options',
      exact: true,
    });
    await options.click();
    const menu = page.getByRole('menu', { name: 'Project options' });
    assert.deepEqual(await menu.getByRole('menuitem').allTextContents(), [
      'Duplicate',
      'Delete project',
    ]);
    const copied = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'projectCreate' &&
        call.body?.name === 'Home Reset (copy)',
    );
    const copiedChild = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'taskCreate' &&
        call.body?.title === 'Find spare bulbs',
    );
    await menu
      .getByRole('menuitem', { name: 'Duplicate', exact: true })
      .click();
    assert.equal((await copied).status, 201);
    assert.equal((await copiedChild).status, 201);
    await page
      .getByRole('heading', { name: 'Home Reset (copy)', exact: true })
      .waitFor();
    await page.reload();
    await editDescription.waitFor();
    assert.equal(
      await editDescription.textContent(),
      'Kitchen first.\nThen the hallway.',
    );
    await page
      .getByRole('button', { name: 'Subtask: Find spare bulbs' })
      .waitFor();

    await options.click();
    await menu
      .getByRole('menuitem', { name: 'Delete project', exact: true })
      .click();
    const confirmation = page.getByRole('alertdialog');
    await confirmation.getByRole('button', { name: 'Keep project' }).click();
    await options.and(page.locator(':focus')).waitFor();
    await options.click();
    await menu
      .getByRole('menuitem', { name: 'Delete project', exact: true })
      .click();
    const copyId = new URL(page.url()).pathname.split('/').at(-1)!;
    assert.notEqual(copyId, originalId);
    const deleted = waitForWorkspaceResult(
      page,
      (call) => call.operation === 'projectDelete' && call.params.id === copyId,
    );
    await confirmation.getByRole('button', { name: 'Delete project' }).click();
    assert.equal((await deleted).status, 200);
    await page.waitForURL('**/all-tasks');
    await page.goto(originalUrl.toString());
    await page
      .getByRole('button', { name: 'Subtask: Find spare bulbs' })
      .waitFor();

    console.log(
      `PASS projects ${width}px: inline create and edit, persistence after reload, Today star, task duplication and delete`,
    );
    await page.close();
  }
} finally {
  await browser.close();
}
