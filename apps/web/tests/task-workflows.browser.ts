import { waitForWorkspaceResult } from './workspace-browser.ts';
import assert from 'node:assert/strict';
import type { BrowserContext, Page } from 'playwright';

export interface TaskWorkflowsTask {
  id: string;
  title: string;
  date: string | null;
  time: string | null;
  completedAt: string | null;
  parentId: string | null;
  [key: string]: unknown;
}

export interface TaskWorkflowsState {
  tasks: TaskWorkflowsTask[];
  attachments: Array<{ id: string }>;
  writes: unknown[];
  failNext: boolean;
  [key: string]: unknown;
}

export interface TaskWorkflowsFixtureResult {
  page: Page;
  state: TaskWorkflowsState;
  errors: string[];
  context: BrowserContext;
}

export type TaskWorkflowsFixture = (
  width: number,
  height: number,
  options?: { leadingTasks?: number; taskTitle?: string; signedOut?: boolean },
) => Promise<TaskWorkflowsFixtureResult>;

export type OpenEditor = (page: Page, title?: string) => Promise<void>;

export type CheckGeometry = (
  page: Page,
  width: number,
  height: number,
) => Promise<unknown>;

export async function checkTaskWorkflows({
  fixture,
  openEditor,
  geometry,
  output,
  png,
}: {
  fixture: TaskWorkflowsFixture;
  openEditor: OpenEditor;
  geometry: CheckGeometry;
  output: string;
  png: Buffer;
}): Promise<void> {
  for (const width of [1440, 390]) {
    const { page, state, errors, context } = await fixture(width, 900);
    const scheduledPage = page.url();
    const row = page.locator('[data-task-id="review"]');
    const complete = page.getByRole('checkbox', {
      name: 'Complete task: Review task details',
      exact: true,
    });
    const completed = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'taskUpdate' &&
        call.params.id === 'review' &&
        typeof call.body?.completedAt === 'string',
    );
    await complete.click();
    await row.waitFor({ state: 'hidden' });
    assert.equal(page.url(), scheduledPage);
    const savedTime = '2026-09-25T10:00:00.000Z';
    await completed;
    assert.equal(
      state.tasks.find((task) => task.id === 'review')?.completedAt,
      savedTime,
    );
    await page.goto(new URL('/all-tasks', scheduledPage).href);
    await row
      .getByRole('checkbox', {
        name: 'Reopen task: Review task details',
        exact: true,
      })
      .waitFor();
    assert.equal(await row.locator('time').count(), 0);
    assert.equal(
      await row
        .locator('.task-name')
        .evaluate((element) => getComputedStyle(element).textDecorationLine),
      'none',
    );
    const logbookPage = new URL('/logbook', scheduledPage).href;
    await page.goto(logbookPage);
    const time = row.locator('time');
    await time.waitFor();
    assert.equal(await time.getAttribute('datetime'), savedTime);
    assert.equal(await time.textContent(), '25 Sept');
    assert.match((await time.getAttribute('title')) ?? '', /3:30/i);
    assert.equal(await time.isVisible(), true);
    for (const theme of ['Light', 'Dark']) {
      const switchLabel =
        theme === 'Light' ? 'Switch to light theme' : 'Switch to dark theme';
      const switcher = page.getByRole('button', {
        name: switchLabel,
        exact: true,
      });
      if (await switcher.count()) await switcher.click();
      assert.equal(await time.isVisible(), true);
      await page.screenshot({
        path: `${output}/${width}-logbook-${theme.toLowerCase()}.png`,
      });
    }
    await page.reload();
    assert.equal(
      await time.getAttribute('datetime'),
      savedTime,
      'Completion time should survive reload',
    );
    const reopen = row.getByRole('checkbox', {
      name: 'Reopen task: Review task details',
      exact: true,
    });
    state.failNext = true;
    await reopen.click();
    await page
      .getByText('Test save failed. Try again.', { exact: true })
      .waitFor({ state: width > 760 ? 'visible' : 'attached' });
    assert.equal(
      await time.getAttribute('datetime'),
      savedTime,
      'Failed reopening should retain the saved completion time',
    );
    const reopened = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'taskUpdate' &&
        call.params.id === 'review' &&
        call.body?.completedAt === null,
    );
    await page
      .getByRole('button', { name: 'Retry', exact: true })
      .first()
      .click();
    await reopened;
    await row.waitFor({ state: 'hidden' });
    assert.equal(
      state.tasks.find((task) => task.id === 'review')?.completedAt,
      null,
    );
    await page.clock.setFixedTime(new Date('2026-09-26T00:30:00Z'));
    await page.goto(scheduledPage);
    const completedAgain = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'taskUpdate' &&
        call.params.id === 'review' &&
        call.body?.completedAt === '2026-09-26T00:30:00.000Z',
    );
    await complete.click();
    await completedAgain;
    await row.waitFor({ state: 'hidden' });
    await page.goto(logbookPage);
    assert.equal(
      await time.getAttribute('datetime'),
      '2026-09-26T00:30:00.000Z',
      'Completing again should show the new completion time',
    );
    assert.deepEqual(
      errors.filter((error) => !error.includes('status of 500')),
      [],
    );
    console.log(
      `PASS completion ${width}px: Logbook-only dates in both themes, reload, failed reopen, fresh timestamp`,
    );
    await context.close();
  }
  const longTitle =
    'Prepare the release notes, verify every keyboard and touch interaction, and confirm the unusuallylongunbrokenworkspacenamecannotpushthemetadataoractionsoutsidetherow';
  for (const width of [1280, 390]) {
    const { page, errors, context } = await fixture(width, 800, {
      taskTitle: longTitle,
    });
    const row = page.locator('[data-task-id="review"]');
    const metrics = await row.evaluate((element) => {
      const name = element.querySelector('.task-name')!;
      const rowBox = element.getBoundingClientRect();
      const nameBox = name.getBoundingClientRect();
      return {
        rowRight: rowBox.right,
        viewportWidth: document.documentElement.clientWidth,
        rowScrollWidth: element.scrollWidth,
        rowClientWidth: element.clientWidth,
        nameHeight: nameBox.height,
      };
    });
    assert(
      metrics.rowRight <= metrics.viewportWidth + 1,
      `Long task row exceeds the ${width}px viewport`,
    );
    assert(
      metrics.rowScrollWidth <= metrics.rowClientWidth + 1,
      `Long task content overflows its row at ${width}px`,
    );
    assert(metrics.nameHeight > 24, 'Long task title should wrap');
    await page.screenshot({ path: `${output}/${width}-long-task-title.png` });
    assert.deepEqual(errors, []);
    await context.close();
  }
  // 1536 × 718 approximates the CSS viewport in the reported 125%-zoom screenshot.
  // Also check a short window, where neither side of the trigger fits a full calendar.
  for (const [width, height] of [
    [1536, 718],
    [1024, 600],
    [800, 450],
  ]) {
    const { page, state, errors, context } = await fixture(width, height, {
      leadingTasks: height > 500 ? 4 : 1,
    });
    await page.goto(new URL('/all-tasks', page.url()).href);
    const row = page.locator('[data-task-id="review"]');
    await row.hover();
    await row
      .getByRole('button', { name: 'Task: Review task details', exact: true })
      .click({ button: 'right' });
    await page
      .getByRole('menu', { name: 'Actions for Review task details' })
      .getByRole('menuitem', { name: 'When…', exact: true })
      .click();
    const popup = page.getByRole('dialog', {
      name: 'Schedule Review task details',
      exact: true,
    });
    await popup.waitFor();
    await page.waitForTimeout(250);
    const bounds = await popup.boundingBox();
    assert(bounds, 'Schedule dialog must be measurable');
    assert(
      bounds.y >= 0 && bounds.y + bounds.height <= height + 1,
      'Schedule exceeds viewport',
    );
    assert.equal(
      await popup.getByRole('button', { name: /^(Save|Cancel)$/ }).count(),
      0,
    );
    await page.screenshot({ path: `${output}/${width}-schedule.png` });
    state.failNext = true;
    await popup.getByRole('button', { name: /Saturday, September 26/ }).click();
    await page
      .getByText('Test save failed. Try again.', { exact: true })
      .waitFor({ state: width > 760 ? 'visible' : 'attached' });
    await popup.waitFor({ state: 'hidden' });
    assert.equal(
      state.tasks.find((t) => t.id === 'review')?.date,
      '2026-09-25',
    );
    const retried = waitForWorkspaceResult(
      page,
      (call) => call.operation === 'taskUpdate' && call.params.id === 'review',
    );
    await page
      .getByRole('button', { name: 'Retry', exact: true })
      .first()
      .click();
    await retried;
    assert.equal(
      state.tasks.find((t) => t.id === 'review')?.date,
      '2026-09-26',
    );
    assert.equal(state.tasks.find((t) => t.id === 'review')?.time, '17:30');
    await page.reload();
    await row.waitFor();
    const scheduled = row.getByText('26 Sat', { exact: true });
    assert.match(await scheduled.innerText(), /26 Sat/);
    const title = await row.locator('.task-name').boundingBox();
    const scheduleLabel = await scheduled.boundingBox();
    assert(title && scheduleLabel);
    assert(scheduleLabel.x >= title.x + title.width);
    assert(scheduleLabel.x - (title.x + title.width) < 20);
    await row.hover();
    await row
      .getByRole('button', { name: 'Task: Review task details', exact: true })
      .click({ button: 'right' });
    await page
      .getByRole('menu', { name: 'Actions for Review task details' })
      .getByRole('menuitem', { name: 'When…', exact: true })
      .click();
    const removed = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'taskUpdate' &&
        call.params.id === 'review' &&
        call.body?.date === null,
    );
    await popup.getByRole('button', { name: 'Inbox', exact: true }).click();
    await popup.waitFor({ state: 'hidden' });
    await removed;
    assert.equal(state.tasks.find((t) => t.id === 'review')?.date, null);
    assert.equal(state.tasks.find((t) => t.id === 'review')?.time, null);
    assert.deepEqual(
      errors.filter((e) => !e.includes('status of 500')),
      [],
    );
    console.log(
      `PASS scheduling ${width} × ${height}: instant selection, calendar scroll, failure/retry, reload, Inbox`,
    );
    await context.close();
  }

  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ]) {
    const { page, state, errors, context } = await fixture(width, height);
    await page.goto(new URL('/all-tasks', page.url()).href);
    await openEditor(page);
    await page
      .getByRole('button', { name: 'Attachments', exact: true })
      .click();
    const fileInput = page.getByLabel('Choose task attachments', {
      exact: true,
    });
    await fileInput.setInputFiles({
      name: 'sample.png',
      mimeType: 'image/png',
      buffer: png,
    });
    const preview = page.getByRole('button', {
      name: 'View sample.png',
      exact: true,
    });
    await preview.waitFor();
    await preview.click();
    await page
      .getByRole('button', { name: 'Close image', exact: true })
      .click();
    const download = page.waitForEvent('download');
    await page
      .getByRole('link', { name: 'Download sample.png', exact: true })
      .click();
    assert.equal((await download).suggestedFilename(), 'sample.png');
    await page
      .getByRole('button', { name: 'Delete sample.png', exact: true })
      .click();
    assert.equal(state.attachments.length, 1, 'Delete must await confirmation');
    await page.getByRole('button', { name: 'Keep file', exact: true }).click();
    assert.equal(state.attachments.length, 1);
    await page
      .getByRole('button', { name: 'Delete sample.png', exact: true })
      .click();
    await page
      .getByRole('button', { name: 'Delete attachment', exact: true })
      .click();
    await preview.waitFor({ state: 'hidden' });
    assert.equal(state.attachments.length, 0);
    await page.getByRole('button', { name: 'Task date', exact: true }).click();
    await page
      .getByRole('dialog', { name: 'Choose date', exact: true })
      .getByRole('button', { name: /Saturday, September 26/ })
      .click();
    await geometry(page, width, height);
    state.failNext = true;
    await page.getByLabel('Task name', { exact: true }).press('Control+Enter');
    await page
      .getByText('Test save failed. Try again.', { exact: true })
      .waitFor({ state: width > 760 ? 'visible' : 'attached' });
    await page.locator('.task-editor-form').waitFor({ state: 'hidden' });
    assert.equal(state.tasks.find((t) => t.id === 'review')?.time, '17:30');
    const dateSaved = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'taskUpdate' &&
        call.params.id === 'review' &&
        call.body?.date === '2026-09-26',
    );
    await page
      .getByRole('button', { name: 'Retry', exact: true })
      .first()
      .click();
    await dateSaved;
    assert.equal(state.tasks.find((t) => t.id === 'review')?.time, '17:30');
    assert.equal(
      state.tasks.find((t) => t.id === 'review')?.date,
      '2026-09-26',
    );
    assert.equal(new URL(page.url()).pathname, '/all-tasks');
    const row = page.locator('[data-task-id="review"]');
    await openEditor(page);
    await page.getByRole('button', { name: 'Checklist', exact: true }).click();
    const quick = page.getByRole('textbox', {
      name: 'New subtask',
      exact: true,
    });
    await quick.fill('A quick step');
    await quick.press('Enter');
    await page.getByLabel('Task name', { exact: true }).press('Control+Enter');
    await page.locator('.task-editor-form').waitFor({ state: 'hidden' });
    await row.getByRole('button', { name: /^Expand task:/ }).click();
    const child = page.getByRole('button', {
      name: 'Subtask: A quick step',
      exact: true,
    });
    await child.waitFor();
    assert(
      !(await page.locator('.task-editor-form').count()),
      'Saving the quick add should restore the task row',
    );
    assert.notEqual(
      await row
        .locator('.task-main')
        .evaluate((el) => getComputedStyle(el).cursor),
      'grab',
    );
    const childRemoved = waitForWorkspaceResult(
      page,
      (call) => call.operation === 'taskDelete',
    );
    if (width > 760) {
      await child.press('Delete');
    } else {
      await child.tap();
      await child.and(page.locator(':focus')).waitFor();
      assert.equal(await page.locator('.task-editor-form').count(), 0);
      await page
        .getByRole('button', {
          name: 'Delete subtask',
          exact: true,
        })
        .tap();
    }
    await child.waitFor({ state: 'hidden' });
    await childRemoved;
    assert(!state.tasks.some((t) => t.title === 'A quick step'));
    assert.deepEqual(
      errors.filter((e) => !e.includes('status of 500')),
      [],
    );
    console.log(
      `PASS workflows ${width} × ${height}: image preview/download/delete confirmation, date, inline subtask add/delete`,
    );
    await context.close();
  }
  const { page, context } = await fixture(390, 844, { signedOut: true });
  await page
    .getByRole('button', { name: 'Continue with Google' })
    .first()
    .waitFor();
  assert.equal(
    await page.getByText('Loading workspace', { exact: true }).count(),
    0,
  );
  assert.equal(await page.locator('[data-task-id]').count(), 0);
  console.log('PASS signed-out state: no workspace or workspace skeleton');
  await context.close();
}
