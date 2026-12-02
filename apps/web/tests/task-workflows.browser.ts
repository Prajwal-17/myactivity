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
    await complete.click();
    // Planner rows are clock-free: completed tasks fold into a disclosure.
    const disclosure = page.getByText('Completed (1)', { exact: true });
    await disclosure.waitFor();
    await disclosure.click();
    await row.waitFor();
    assert.equal(await page.locator('.completed-toggle').count(), 0);
    const savedTime = '2026-09-25T10:00:00.000Z';
    assert.equal(
      state.tasks.find((task) => task.id === 'review')?.completedAt,
      savedTime,
    );
    assert.equal(
      await row.locator('time').count(),
      0,
      'Planner rows stay clock-free',
    );
    for (const theme of ['Light', 'Dark']) {
      // Theme lives in the sidebar's account menu; mobile has no sidebar.
      const account = page.getByRole('button', { name: 'Account menu' });
      if (await account.count()) {
        await account.click();
        await page
          .getByRole('menuitem', {
            name:
              theme === 'Light'
                ? 'Switch to light theme'
                : 'Switch to dark theme',
            exact: true,
          })
          .click();
      }
      assert.equal(await row.isVisible(), true);
      await page.screenshot({
        path: `${output}/${width}-completion-${theme.toLowerCase()}.png`,
      });
    }
    await page.reload();
    await disclosure.waitFor();
    await disclosure.click();
    await row.waitFor();
    const reopen = row.getByRole('checkbox', {
      name: 'Reopen task: Review task details',
      exact: true,
    });
    state.failNext = true;
    await reopen.click();
    // A retryable failure keeps the write queued: the row already shows the
    // reopen while the server keeps the saved completion until it lands.
    await complete.waitFor();
    assert.equal(
      state.tasks.find((task) => task.id === 'review')?.completedAt,
      savedTime,
      'The server keeps the saved completion until the queued write lands',
    );
    assert.equal(await row.locator('.task-completion-time:visible').count(), 0);
    await page.clock.setFixedTime(new Date('2026-09-26T00:30:00Z'));
    await complete.click();
    for (
      let i = 0;
      i < 30 &&
      state.tasks.find((task) => task.id === 'review')?.completedAt !==
        '2026-09-26T00:30:00.000Z';
      i++
    )
      await page.waitForTimeout(100);
    assert.equal(
      state.tasks.find((task) => task.id === 'review')?.completedAt,
      '2026-09-26T00:30:00.000Z',
      'Completing again should record the new completion time',
    );
    // The authenticated root opens Today directly.
    assert.equal(new URL(page.url()).pathname, '/today');
    assert.deepEqual(
      errors.filter((error) => !error.includes('status of 500')),
      [],
    );
    console.log(
      `PASS completion ${width}px: clock-free completed disclosure, reload, failed reopen, fresh timestamp`,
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
    await page.goto(new URL('/inbox', page.url()).href);
    const row = page.locator('[data-task-id="review"]');
    await page
      .getByRole('button', {
        name: 'Change scheduled date for Review task details',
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
    await popup
      .getByRole('combobox', { name: 'Time of day', exact: true })
      .selectOption('afternoon');
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${output}/${width}-schedule.png` });
    state.failNext = true;
    // A retryable failure queues the write and closes the popover with the
    // draft kept; re-saving nudges the drainer into retrying it.
    await save.click();
    await popup.waitFor({ state: 'hidden' });
    await page
      .getByRole('button', {
        name: 'Change scheduled date for Review task details',
        exact: true,
      })
      .click();
    await popup.waitFor();
    assert.equal(
      await popup
        .getByRole('combobox', { name: 'Time of day', exact: true })
        .inputValue(),
      'afternoon',
      'The queued reschedule keeps its draft',
    );
    await save.click();
    await popup.waitFor({ state: 'hidden' });
    for (
      let i = 0;
      i < 50 &&
      state.tasks.find((t) => t.id === 'review')?.date !== '2026-09-26';
      i++
    )
      await page.waitForTimeout(100);
    assert.equal(
      state.tasks.find((t) => t.id === 'review')?.date,
      '2026-09-26',
    );
    assert.equal(
      state.tasks.find((t) => t.id === 'review')?.dayPart,
      'afternoon',
    );
    assert.equal(
      state.tasks.find((t) => t.id === 'review')?.time,
      '17:30',
      'A part edit keeps the legacy clock span',
    );
    await page.reload();
    await row.waitFor();
    assert.match(
      (await row
        .getByRole('button', {
          name: 'Change scheduled date for Review task details',
          exact: true,
        })
        .innerText()) ?? '',
      /26 Sat · Afternoon/,
    );
    await page
      .getByRole('button', {
        name: 'Change scheduled date for Review task details',
        exact: true,
      })
      .click();
    await popup
      .getByRole('button', { name: 'Remove date', exact: true })
      .click();
    await save.click();
    await popup.waitFor({ state: 'hidden' });
    // The queued write drains a beat after the popover closes.
    for (
      let i = 0;
      i < 50 && state.tasks.find((t) => t.id === 'review')?.date !== null;
      i++
    )
      await page.waitForTimeout(100);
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
    await page.goto(new URL('/inbox', page.url()).href);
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
      .getByRole('combobox', { name: 'Time of day', exact: true })
      .selectOption('afternoon');
    await geometry(page, width, height);
    state.failNext = true;
    // A retryable failure queues the write: the editor closes with the
    // draft kept and the queued reschedule lands through the retry.
    await page
      .getByRole('button', { name: 'Save changes', exact: true })
      .click();
    await page.locator('.task-editor-form').waitFor({ state: 'hidden' });
    // Re-saving the kept draft nudges the drainer into retrying the queue.
    await openEditor(page, state.tasks.find((t) => t.id === 'review')?.title);
    await page
      .getByRole('button', { name: 'Save changes', exact: true })
      .click();
    await page.locator('.task-editor-form').waitFor({ state: 'hidden' });
    for (
      let i = 0;
      i < 50 &&
      state.tasks.find((t) => t.id === 'review')?.date !== '2026-09-26';
      i++
    )
      await page.waitForTimeout(100);
    assert.equal(
      state.tasks.find((t) => t.id === 'review')?.date,
      '2026-09-26',
    );
    assert.equal(
      (state.tasks.find((t) => t.id === 'review') as { dayPart?: string })
        ?.dayPart,
      'afternoon',
    );
    assert.equal(
      state.tasks.find((t) => t.id === 'review')?.time,
      '17:30',
      'A part edit keeps the legacy clock span',
    );
    assert.equal(new URL(page.url()).pathname, '/inbox');
    const row = page.locator('[data-task-id="review"]');
    if (width > 760) {
      await row.hover();
      await page
        .getByRole('button', { name: 'Options for Review task details' })
        .click();
      await page.getByRole('menuitem', { name: 'Add subtask' }).click();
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
    await child.hover();
    await page
      .getByRole('button', {
        name: 'Delete subtask: A quick step',
        exact: true,
      })
      .click();
    await child.waitFor({ state: 'hidden' });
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
