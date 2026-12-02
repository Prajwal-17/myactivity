import assert from 'node:assert/strict';
import type { BrowserContext, Page } from 'playwright';

export interface ScheduleFixtureState {
  tasks: Array<{
    date: string | null;
    time: string | null;
    dayPart?: string | null;
  }>;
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
    // The schedule popover lives on list rows; the someday list shows every
    // task regardless of its date, so the flow stays reachable after moves.
    await page.goto(
      (process.env.BROWSER_BASE_URL || 'http://127.0.0.1:3000') + '/inbox',
      { waitUntil: 'domcontentloaded' },
    );
    await page.locator('[data-task-id="review"]').waitFor();
    const open = async (): Promise<void> => {
      // Planner rows schedule from the date chip in the row meta.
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
    const row0: {
      date: string | null;
      time: string | null;
      dayPart?: string | null;
    } = state.tasks[0];
    await open();
    await popup.getByRole('button', { name: 'Tomorrow', exact: true }).click();
    // Planner scheduling is day-part based; no clock control exists.
    await popup
      .getByRole('combobox', { name: 'Time of day', exact: true })
      .selectOption('afternoon');
    state.failNext = true;
    // A retryable failure queues the write and closes the popover with the
    // draft kept; re-saving nudges the drainer into retrying it.
    await popup.getByRole('button', { name: 'Save', exact: true }).click();
    await popup.waitFor({ state: 'hidden' });
    await open();
    assert.equal(
      await popup
        .getByRole('button', { name: 'Tomorrow', exact: true })
        .getAttribute('aria-pressed'),
      'true',
      'The queued reschedule keeps its draft',
    );
    await popup.getByRole('button', { name: 'Save', exact: true }).click();
    await popup.waitFor({ state: 'hidden' });
    for (let i = 0; i < 50 && row0.date !== '2026-09-26'; i++)
      await page.waitForTimeout(100);
    assert.equal(row0.date, '2026-09-26');
    assert.equal(row0.time, '17:30', 'A part edit keeps the legacy clock span');
    assert.equal(row0.dayPart, 'afternoon');
    // The someday list keeps every task reachable; no day switch is needed.
    await open();
    await popup
      .getByRole('button', { name: 'Remove date', exact: true })
      .click();
    // Clearing the date clears the part atomically.
    assert.equal(
      await popup.getByRole('combobox', { name: 'Time of day' }).count(),
      0,
    );
    await popup.getByRole('button', { name: 'Save', exact: true }).click();
    await popup.waitFor({ state: 'hidden' });
    assert.equal(state.tasks[0].date, null);
    assert.equal(state.tasks[0].time, null);
    assert.equal(state.tasks[0].dayPart, null);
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
