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
  weeklyNotes: Record<string, { plan: string; review: string }>;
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
    await row.locator('.task-completion-time:visible').waitFor();
    assert.equal(await page.locator('.completed-toggle').count(), 0);
    const time = row.locator('time:visible');
    const savedTime = '2026-09-25T10:00:00.000Z';
    await completed;
    assert.equal(
      state.tasks.find((task) => task.id === 'review')?.completedAt,
      savedTime,
    );
    assert.equal(await time.getAttribute('datetime'), savedTime);
    assert.equal(await time.textContent(), '25/9 3:30 pm');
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
        path: `${output}/${width}-completion-${theme.toLowerCase()}.png`,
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
      .getByRole('button', { name: 'Couldn’t sync · Retry', exact: true })
      .first()
      .click();
    await reopened;
    await complete.waitFor();
    assert.equal(
      state.tasks.find((task) => task.id === 'review')?.completedAt,
      null,
    );
    assert.equal(await row.locator('.task-completion-time:visible').count(), 0);
    await page.clock.setFixedTime(new Date('2026-09-26T00:30:00Z'));
    await complete.click();
    assert.equal(
      await time.getAttribute('datetime'),
      '2026-09-26T00:30:00.000Z',
      'Completing again should show the new completion time',
    );
    // The authenticated root now opens Week directly, with desktop navigation collapsed.
    assert.equal(new URL(page.url()).pathname, '/week');
    await page
      .getByRole('button', { name: 'Weekly plan', exact: true })
      .click();
    await page
      .getByRole('heading', {
        name: 'Weekly plan · Week 39',
        exact: true,
      })
      .waitFor();
    assert.equal(
      await page
        .getByText('Set the outcome and guardrails for this week.', {
          exact: true,
        })
        .count(),
      0,
    );
    const plan = page.getByRole('textbox', {
      name: 'Weekly plan text',
      exact: true,
    });
    await plan.fill('# Ship the release\n\n- Keep scope tight');
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Preview', exact: true })
      .click();
    await plan.waitFor({ state: 'hidden' });
    await page
      .getByRole('heading', { name: 'Ship the release', exact: true })
      .waitFor();
    await page.screenshot({
      path: `${output}/${width}-weekly-note-preview.png`,
    });
    const planSaved = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'weekUpdate' && typeof call.body?.plan === 'string',
    );
    await page.getByRole('button', { name: 'Save plan', exact: true }).click();
    await planSaved;
    await page
      .getByRole('button', { name: 'Weekly review', exact: true })
      .click();
    const review = page.getByRole('textbox', {
      name: 'Weekly review text',
      exact: true,
    });
    await review.fill('## Review\n\n- The scope stayed focused');
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Preview', exact: true })
      .click();
    await review.waitFor({ state: 'hidden' });
    await page.getByRole('heading', { name: 'Review', exact: true }).waitFor();
    const reviewSaved = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'weekUpdate' &&
        typeof call.body?.review === 'string',
    );
    await page
      .getByRole('button', { name: 'Save review', exact: true })
      .click();
    await reviewSaved;
    assert.equal(
      state.weeklyNotes['2026-09-21'].plan,
      '# Ship the release\n\n- Keep scope tight',
    );
    assert.equal(
      state.weeklyNotes['2026-09-21'].review,
      '## Review\n\n- The scope stayed focused',
    );
    await page.screenshot({
      path: `${output}/${width}-weekly-notes.png`,
    });
    assert.deepEqual(
      errors.filter((error) => !error.includes('status of 500')),
      [],
    );
    console.log(
      `PASS completion ${width}px: compact inline time in both themes, reload, failed reopen, fresh timestamp`,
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
    await page.goto(new URL('/someday', page.url()).href);
    const row = page.locator('[data-task-id="review"]');
    await row.hover();
    await page
      .getByRole('button', {
        name: 'Reschedule Review task details',
        exact: true,
      })
      .click();
    const popup = page.getByRole('dialog', {
      name: 'Schedule Review task details',
      exact: true,
    });
    await popup.waitFor();
    await page.waitForTimeout(250);
    const bounds = await popup.boundingBox();
    assert(bounds, 'Schedule dialog must be measurable');
    const save = popup.getByRole('button', { name: 'Save', exact: true });
    const saveBounds = await save.boundingBox();
    assert(saveBounds, 'Save button must be measurable');
    assert(
      bounds.y >= 0 && bounds.y + bounds.height <= height + 1,
      'Schedule exceeds viewport',
    );
    assert(
      saveBounds.y >= 0 && saveBounds.y + saveBounds.height <= height,
      'Save is offscreen',
    );
    await popup.getByRole('button', { name: /Saturday, September 26/ }).click();
    await popup.getByRole('combobox', { name: 'Hour', exact: true }).click();
    await page.getByRole('option', { name: '7', exact: true }).click();
    await popup
      .getByRole('combobox', { name: 'AM or PM', exact: true })
      .click();
    await page.getByRole('option', { name: 'AM', exact: true }).click();
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${output}/${width}-schedule.png` });
    state.failNext = true;
    await save.click();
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
      .getByRole('button', { name: 'Couldn’t sync · Retry', exact: true })
      .first()
      .click();
    await retried;
    assert.equal(
      state.tasks.find((t) => t.id === 'review')?.date,
      '2026-09-26',
    );
    assert.equal(state.tasks.find((t) => t.id === 'review')?.time, '07:30');
    await page.reload();
    await row.waitFor();
    assert.match(
      (await row
        .getByRole('button', {
          name: 'Change scheduled date for Review task details',
          exact: true,
        })
        .innerText()) ?? '',
      /26 Sat · 7:30 AM/,
    );
    await row.hover();
    await page
      .getByRole('button', {
        name: 'Reschedule Review task details',
        exact: true,
      })
      .click();
    await popup
      .getByRole('button', { name: 'Remove date', exact: true })
      .click();
    const removed = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'taskUpdate' &&
        call.params.id === 'review' &&
        call.body?.date === null,
    );
    await save.click();
    await popup.waitFor({ state: 'hidden' });
    await removed;
    assert.equal(state.tasks.find((t) => t.id === 'review')?.date, null);
    assert.equal(state.tasks.find((t) => t.id === 'review')?.time, null);
    assert.deepEqual(
      errors.filter((e) => !e.includes('status of 500')),
      [],
    );
    console.log(
      `PASS scheduling ${width} × ${height}: visible Save, calendar scroll, AM/PM, failure/retry, reload, remove date`,
    );
    await context.close();
  }

  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ]) {
    const { page, state, errors, context } = await fixture(width, height);
    await page.goto(new URL('/someday', page.url()).href);
    await openEditor(page);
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
    await page
      .getByRole('button', { name: 'Task time: 5:30 PM', exact: true })
      .click();
    await page.getByRole('combobox', { name: 'Hour', exact: true }).click();
    await page.getByRole('option', { name: '12', exact: true }).click();
    await page.getByRole('combobox', { name: 'AM or PM', exact: true }).click();
    await page.getByRole('option', { name: 'AM', exact: true }).click();
    await page.getByRole('listbox').waitFor({ state: 'hidden' });
    await page.keyboard.press('Escape');
    await page
      .getByRole('dialog', { name: 'Choose a 12-hour task time', exact: true })
      .waitFor({ state: 'hidden' });
    await geometry(page, width, height);
    state.failNext = true;
    await page
      .getByRole('button', { name: 'Save changes', exact: true })
      .click();
    await page
      .getByText('Test save failed. Try again.', { exact: true })
      .waitFor({ state: width > 760 ? 'visible' : 'attached' });
    await page.locator('.task-editor-form').waitFor({ state: 'hidden' });
    assert.equal(state.tasks.find((t) => t.id === 'review')?.time, '17:30');
    const timeSaved = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'taskUpdate' &&
        call.params.id === 'review' &&
        call.body?.time === '00:30',
    );
    await page
      .getByRole('button', { name: 'Couldn’t sync · Retry', exact: true })
      .first()
      .click();
    await timeSaved;
    assert.equal(state.tasks.find((t) => t.id === 'review')?.time, '00:30');
    assert.equal(
      state.tasks.find((t) => t.id === 'review')?.date,
      '2026-09-26',
    );
    assert.equal(new URL(page.url()).pathname, '/someday');
    const row = page.locator('[data-task-id="review"]');
    if (width > 760) {
      await row.hover();
      await page
        .getByRole('button', {
          name: 'Add subtask to Review task details',
          exact: true,
        })
        .click();
      const quick = page.getByRole('textbox', {
        name: 'New subtask for Review task details',
        exact: true,
      });
      await quick.fill('A quick step');
      await quick.press('Enter');
    } else {
      await openEditor(page);
      await page
        .getByRole('textbox', { name: 'New subtask', exact: true })
        .fill('A quick step');
      await page
        .getByRole('textbox', { name: 'New subtask', exact: true })
        .press('Enter');
      await page
        .getByRole('button', { name: 'Save changes', exact: true })
        .click();
      await page.locator('.task-editor-form').waitFor({ state: 'hidden' });
    }
    const child = page.getByRole('button', {
      name: 'Subtask: A quick step',
      exact: true,
    });
    await child.waitFor();
    assert(
      !(await page.locator('.task-editor-form').count()),
      'Quick add should not open editor',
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
    await child.hover();
    await page
      .getByRole('button', {
        name: 'Delete subtask: A quick step',
        exact: true,
      })
      .click();
    await child.waitFor({ state: 'hidden' });
    await childRemoved;
    assert(!state.tasks.some((t) => t.title === 'A quick step'));
    assert.deepEqual(
      errors.filter((e) => !e.includes('status of 500')),
      [],
    );
    console.log(
      `PASS workflows ${width} × ${height}: image preview/download/delete confirmation, date/time, inline subtask add/delete`,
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
