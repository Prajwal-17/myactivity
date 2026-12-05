import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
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
const captureDir = process.env.PROJECT_CAPTURE_DIR;
if (captureDir) await mkdir(captureDir, { recursive: true });

try {
  for (const width of [1280, 768, 390, 320]) {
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
    await page.waitForURL('**/today');
    await page.getByRole('heading', { name: 'Today', exact: true }).waitFor();

    if (mobile)
      await page.getByRole('button', { name: 'Projects', exact: true }).click();
    else if (
      (await page.locator('#desktop-sidebar').getAttribute('aria-hidden')) ===
      'true'
    )
      await page.keyboard.press('Control+b');
    await page
      .getByRole(mobile ? 'menuitem' : 'button', {
        name: 'Add project',
        exact: true,
      })
      .click();
    await page.waitForURL('**/new-project');
    assert.equal(await page.getByRole('dialog').count(), 0);
    const colorPicker = page.getByRole('button', { name: /project color/i });
    assert.equal(await colorPicker.count(), 0);
    const name = page.getByRole('textbox', { name: 'Project name' });
    await name.and(page.locator(':focus')).waitFor();
    const originalField = await name.elementHandle();
    if (captureDir)
      await page.screenshot({
        path: path.join(captureDir, `new-project-${width}.png`),
      });
    if (mobile)
      assert.equal(
        await page
          .getByRole('button', { name: 'Projects', exact: true })
          .getAttribute('aria-current'),
        'page',
      );
    assert.equal(
      await page
        .getByRole('button', { name: /^(Create project|Save changes|Cancel)$/ })
        .count(),
      0,
    );
    const created = waitForWorkspaceResult(
      page,
      (call) => call.operation === 'projectCreate',
    );
    await name.fill('Home Reset');
    const description = page.getByRole('textbox', {
      name: 'Project description',
    });
    await description.fill('Keep the essentials in working order.');
    const creation = await created;
    assert.equal(creation.status, 201);
    assert.equal(creation.call.body?.color, 'blue');
    await page.waitForURL('**/projects/*');
    await page.getByRole('form', { name: 'Edit project' }).waitFor();
    assert(
      await originalField?.evaluate((field) => field.isConnected),
      'Creation must preserve the input DOM and caret',
    );
    const originalUrl = new URL(page.url());
    const originalId = originalUrl.pathname.split('/').at(-1)!;
    const projectApi = base + '/api/projects/' + originalId;
    await description.and(page.locator(':focus')).waitFor();
    const continued = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'projectUpdate' &&
        call.body?.description ===
          'Keep the essentials in working order. Ready.',
    );
    await description.press('End');
    await description.pressSequentially(' Ready.');
    assert.equal((await continued).status, 200);
    await description.and(page.locator(':focus')).waitFor();
    const changedColor = await page.request.patch(projectApi, {
      headers: { Origin: base },
      data: { color: 'violet' },
    });
    assert.equal(changedColor.status(), 200);
    await page.reload();

    await description.waitFor();
    assert.equal(await colorPicker.count(), 0);
    assert.equal(
      await description.inputValue(),
      'Keep the essentials in working order. Ready.',
    );
    const saved = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'projectUpdate' &&
        call.params.id === originalId &&
        call.body?.description === 'Kitchen first.\nThen the hallway.',
    );
    await description.fill('Kitchen first.\nThen the hallway.');
    assert.equal((await saved).status, 200);
    await description.and(page.locator(':focus')).waitFor();
    const alignment = await page
      .getByRole('form', { name: 'Edit project' })
      .evaluate((form) => {
        const title = form.querySelector('input')!;
        const notes = form.querySelector('textarea')!;
        return {
          titleX: title.getBoundingClientRect().x,
          notesX: notes.getBoundingClientRect().x,
          titlePadding: getComputedStyle(title).paddingLeft,
          notesPadding: getComputedStyle(notes).paddingLeft,
          overflow: form.scrollWidth > form.clientWidth,
        };
      });
    assert.equal(alignment.titleX, alignment.notesX);
    assert.equal(alignment.titlePadding, alignment.notesPadding);
    assert.equal(alignment.overflow, false);
    const savedProject = await page.request.get(projectApi);
    assert.equal(savedProject.status(), 200);
    assert.equal((await savedProject.json()).project.color, 'violet');

    const navigationSave = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'projectUpdate' &&
        call.body?.description === 'Saved while leaving the page.',
    );
    await description.fill('Saved while leaving the page.');
    await page.goBack();
    assert.equal((await navigationSave).status, 200);
    await page.goForward();
    await description.waitFor();
    assert.equal(
      await description.inputValue(),
      'Saved while leaving the page.',
    );

    const offlineSave = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'projectUpdate' &&
        call.body?.description === 'Saved offline.',
    );
    await page.context().setOffline(true);
    await description.fill('Saved offline.');
    await description.press('Escape');
    assert.equal(await page.locator('[data-sync-status]').count(), 0);
    await page.context().setOffline(false);
    assert.equal((await offlineSave).status, 200);
    const restored = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'projectUpdate' &&
        call.body?.description === 'Kitchen first.\nThen the hallway.',
    );
    await description.fill('Kitchen first.\nThen the hallway.');
    assert.equal((await restored).status, 200);
    await description.press('Tab');
    if (captureDir) {
      for (const theme of ['light', 'dark']) {
        await page.evaluate((theme) => {
          document.documentElement.classList.toggle('dark', theme === 'dark');
          document.documentElement.style.colorScheme = theme;
        }, theme);
        await page.evaluate(() => new Promise(requestAnimationFrame));
        await page.evaluate(() =>
          Promise.allSettled(
            document.getAnimations().map((animation) => animation.finished),
          ),
        );
        await page.screenshot({
          path: path.join(captureDir, `project-${theme}-${width}.png`),
        });
      }
    }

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
    await description.waitFor();
    assert.equal(
      await description.inputValue(),
      'Kitchen first.\nThen the hallway.',
    );
    await page
      .getByRole('button', { name: 'Task: Check the lights', exact: true })
      .press('Enter');
    const toolbar = page.locator('[data-composer-toolbar]');
    const dateButton = toolbar.getByRole('button', { name: 'Task date' });
    const checklist = toolbar.getByRole('button', { name: 'Checklist' });
    assert.equal(await toolbar.locator('time').count(), 0);
    const undatedBounds = await dateButton.boundingBox();
    const checklistBounds = await checklist.boundingBox();
    assert(undatedBounds && checklistBounds);
    assert(undatedBounds.x + undatedBounds.width <= checklistBounds.x);
    assert(checklistBounds.x - (undatedBounds.x + undatedBounds.width) <= 4);
    const dateTrigger = await dateButton.elementHandle();
    const taskScheduled = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'taskUpdate' &&
        call.params.id === taskId &&
        call.body?.date === dayKey(),
    );
    await dateButton.click();
    const taskScheduled = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'taskUpdate' &&
        call.params.id === taskId &&
        call.body?.date === dayKey(),
    );
    await page
      .getByRole('dialog', { name: 'Choose date' })
      .getByRole('button', { name: 'Today', exact: true })
      .click();
    const date = toolbar.locator('time');
    assert.equal(await date.innerText(), 'Today');
    assert.equal(await date.getAttribute('datetime'), dayKey());
    const dateBounds = await date.boundingBox();
    const buttonBounds = await dateButton.boundingBox();
    assert(dateBounds && buttonBounds);
    assert(dateBounds.x + dateBounds.width < checklistBounds.x);
    assert(buttonBounds.x < undatedBounds.x);
    await dateButton.and(page.locator(':focus')).waitFor();
    assert(
      await dateTrigger?.evaluate((node) => node === document.activeElement),
    );
    assert.equal(
      await toolbar.getByRole('button', { name: 'Task date' }).count(),
      1,
    );
    assert.equal(await dateButton.locator('time').count(), 1);
    await dateButton.click();
    await page.getByRole('dialog', { name: 'Choose date' }).waitFor();
    await page.keyboard.press('Escape');
    await dateButton.and(page.locator(':focus')).waitFor();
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
      'Archive project',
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
    await description.waitFor();
    assert.equal(
      await description.inputValue(),
      'Kitchen first.\nThen the hallway.',
    );
    await page
      .getByRole('button', { name: 'Expand task: Check the lights' })
      .click();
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
      .getByRole('button', { name: 'Expand task: Check the lights' })
      .click();
    await page
      .getByRole('button', { name: 'Subtask: Find spare bulbs' })
      .waitFor();

    console.log(
      `PASS projects ${width}px: button-free creation, autosave without losing focus, aligned fields, persistence after reload, Today star, task duplication and delete`,
    );
    await page.close();
  }
} finally {
  await browser.close();
}
