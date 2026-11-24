import { waitForWorkspaceResult } from './workspace-browser.ts';
import assert from 'node:assert/strict';
import type { BrowserContext, Page } from 'playwright';

export interface ScheduleFixtureState {
  tasks: Array<{ date: string | null; time: string | null }>;
  writes: unknown[];
  failNext: boolean;
  [key: string]: unknown;
}

export interface ScheduleFixtureResult {
  page: Page;
  state: ScheduleFixtureState;
  errors: string[];
  context: BrowserContext;
}

export type ScheduleFixture = (
  width: number,
  height: number,
) => Promise<ScheduleFixtureResult>;

export async function checkSchedule({
  fixture,
  output,
}: {
  fixture: ScheduleFixture;
  output: string;
}): Promise<void> {
  for (const [width, height] of [
    [1280, 800],
    [800, 450],
    [390, 844],
    [320, 568],
  ].filter(
    ([width]) =>
      !process.env.SCHEDULE_WIDTHS ||
      process.env.SCHEDULE_WIDTHS.split(',').includes(String(width)),
  )) {
    const { page, state, errors, context } = await fixture(width, height);
    const open = async (): Promise<void> => {
      if (width > 760) {
        await page.locator('[data-task-id="review"]').hover();
        await page
          .getByRole('button', {
            name: 'Reschedule Review task details',
            exact: true,
          })
          .click();
      } else
        await page
          .getByRole('button', {
            name: 'Change scheduled date for Review task details',
            exact: true,
          })
          .click();
      await page
        .getByRole('dialog', {
          name: width <= 760 ? 'Schedule task' : 'Schedule Review task details',
          exact: true,
        })
        .waitFor();
    };
    await open();
    const popup = page.getByRole('dialog', {
      name: width <= 760 ? 'Schedule task' : 'Schedule Review task details',
      exact: true,
    });
    for (const theme of ['light', 'dark']) {
      await page.evaluate((theme) => {
        localStorage.setItem('myactivity-theme', theme);
        window.dispatchEvent(new Event('myactivity-theme-change'));
      }, theme);
      await page.waitForTimeout(250);
      const bounds = await popup.boundingBox();
      assert(bounds, 'Schedule dialog must be measurable');
      assert(bounds.y >= 0 && bounds.y + bounds.height <= height + 1);
      assert(bounds.x >= 0 && bounds.x + bounds.width <= width + 1);
      assert.equal(
        await popup.evaluate((el) => el.scrollWidth > el.clientWidth),
        false,
      );
      const save = await popup
        .getByRole('button', { name: 'Save', exact: true })
        .boundingBox();
      assert(save, 'Save button must be measurable');
      assert(save.y >= 0 && save.y + save.height <= height);
      await page.screenshot({
        path: `${output}/${width}-schedule-${theme}.png`,
        animations: 'disabled',
      });
    }
    await popup.getByRole('button', { name: 'Tomorrow', exact: true }).click();
    assert.equal(state.writes.length, 0, 'Shortcut must only change the draft');
    await popup.getByRole('button', { name: 'Cancel', exact: true }).click();
    await popup.waitFor({ state: 'hidden' });
    assert.equal(state.tasks[0].date, '2026-09-25');
    await open();
    await popup.getByRole('button', { name: 'Tomorrow', exact: true }).click();
    await popup.getByRole('combobox', { name: 'Hour', exact: true }).click();
    await page.getByRole('option', { name: '7', exact: true }).click();
    state.failNext = true;
    await popup.getByRole('button', { name: 'Save', exact: true }).click();
    await popup.waitFor({ state: 'hidden' });
    await page
      .getByText('Test save failed. Try again.', { exact: true })
      .waitFor({ state: width > 760 ? 'visible' : 'attached' });
    const saved = waitForWorkspaceResult(
      page,
      (call) => call.operation === 'taskUpdate' && call.params.id === 'review',
    );
    await page
      .getByRole('button', { name: 'Couldn’t sync · Retry', exact: true })
      .first()
      .click();
    await saved;
    assert.equal(state.tasks[0].date, '2026-09-26');
    assert.equal(state.tasks[0].time, '19:30');
    // Select the saved day so the task remains reachable after moving dates.
    for (const close of await page
      .locator('[data-sonner-toast]:visible [data-close-button]')
      .all())
      await close.click();
    await page.locator('[data-week-date="2026-09-26"]').click();
    await open();
    await popup
      .getByRole('button', { name: 'Remove date', exact: true })
      .click();
    assert.equal(
      await popup
        .getByRole('combobox', { name: 'Hour', exact: true })
        .isDisabled(),
      true,
    );
    const removed = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'taskUpdate' &&
        call.params.id === 'review' &&
        call.body?.date === null,
    );
    await popup.getByRole('button', { name: 'Save', exact: true }).click();
    await popup.waitFor({ state: 'hidden' });
    await removed;
    assert.equal(state.tasks[0].date, null);
    assert.equal(state.tasks[0].time, null);
    assert.deepEqual(
      errors.filter((error) => !error.includes('status of 500')),
      [],
    );
    console.log(
      `PASS schedule ${width} × ${height}: themes, viewport, cancel, time, failure recovery, remove date`,
    );
    await context.close();
  }
}
