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
    [600, 320],
    [390, 844],
    [320, 568],
  ].filter(
    ([width]) =>
      !process.env.SCHEDULE_WIDTHS ||
      process.env.SCHEDULE_WIDTHS.split(',').includes(String(width)),
  )) {
    const { page, state, errors, context } = await fixture(width, height);
    await page.goto(new URL('/all-tasks', page.url()).href);
    const popup = page.getByRole('dialog', {
      name: 'Schedule Review task details',
      exact: true,
    });
    const task = page.getByRole('button', {
      name: 'Task: Review task details',
      exact: true,
    });
    const open = async (nearRightEdge = false): Promise<void> => {
      const x = nearRightEdge
        ? await task.evaluate((element) => element.clientWidth - 16)
        : 48;
      await task.click({ button: 'right', position: { x, y: 12 } });
      const when = page
        .getByRole('menu', { name: 'Actions for Review task details' })
        .getByRole('menuitem', { name: 'When…', exact: true });
      await when.click({ trial: true });
      const item = await when.boundingBox();
      assert(item, 'The When menu item must be measurable');
      await when.click();
      await popup.waitFor();
      if (width > 760) {
        const box = await popup.boundingBox();
        assert(box, 'The date picker must be measurable');
        const left = Math.max(12, Math.min(item.x, width - box.width - 12));
        assert.ok(
          Math.abs(box.x - left) <= 2,
          `Expected the date picker next to When (${left}), got ${box.x}`,
        );
        const gap = Math.max(
          box.y - item.y - item.height,
          item.y - box.y - box.height,
        );
        const spaceAbove = item.y - 20;
        const spaceBelow = height - item.y - item.height - 20;
        if (Math.max(spaceAbove, spaceBelow) >= box.height)
          assert.ok(gap >= 6 && gap <= 10, `Unexpected picker gap: ${gap}`);
        else
          assert.ok(gap <= 10, 'The picker may overlap when neither side fits');
      }
    };
    await open();
    assert.equal(
      await popup.getByRole('heading', { name: 'When', exact: true }).count(),
      1,
    );
    assert.equal(
      await popup.locator('.rdp-caption_label').innerText(),
      'September',
    );
    const today = popup.getByRole('button', { name: /Friday, September 25/ });
    assert.equal(
      await today.locator('svg').count(),
      1,
      'Today must use a star',
    );
    assert.equal(await today.getAttribute('data-today'), 'true');
    assert.equal(
      await today.innerText(),
      '',
      'The star replaces the day numeral',
    );
    assert.equal(
      await popup
        .getByRole('button', { name: /^(All day|Morning|Evening)$/ })
        .count(),
      0,
    );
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
      await page.screenshot({
        path: `${output}/${width}-schedule-${theme}.png`,
        animations: 'disabled',
      });
    }
    assert.equal(
      await popup.getByRole('button', { name: /^(Save|Cancel)$/ }).count(),
      0,
    );
    await popup
      .getByRole('button', { name: 'Close date picker', exact: true })
      .click();
    await popup.waitFor({ state: 'hidden' });
    assert.equal(
      state.writes.length,
      0,
      'Dismissing the picker must not write',
    );
    assert.equal(state.tasks[0].date, '2026-09-25');
    await open(width > 760);
    state.failNext = true;
    await popup.getByRole('button', { name: 'Tomorrow', exact: true }).click();
    await popup.waitFor({ state: 'hidden' });
    await page
      .getByText('Test save failed. Try again.', { exact: true })
      .waitFor({ state: width > 760 ? 'visible' : 'attached' });
    const saved = waitForWorkspaceResult(
      page,
      (call) => call.operation === 'taskUpdate' && call.params.id === 'review',
    );
    await page
      .getByRole('button', { name: 'Retry', exact: true })
      .first()
      .click();
    await saved;
    assert.equal(state.tasks[0].date, '2026-09-26');
    assert.equal(state.tasks[0].time, '17:30');
    // The saved day is another section in the same date range.
    await page
      .locator('[data-sonner-toast] [data-close-button]')
      .evaluateAll((buttons) => {
        for (const button of buttons) (button as HTMLButtonElement).click();
      });
    await page.locator('[data-task-id="review"]').waitFor();
    await open();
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
    await open();
    assert.equal(
      await popup
        .getByRole('button', { name: 'Inbox', exact: true })
        .getAttribute('aria-pressed'),
      'true',
    );
    await popup
      .getByRole('button', { name: 'Close date picker', exact: true })
      .click();
    await popup.waitFor({ state: 'hidden' });
    await page
      .getByRole('button', { name: 'Task: Review task details', exact: true })
      .press('Enter');
    const editor = page.locator('.task-editor-form');
    const trigger = editor.getByRole('button', {
      name: 'Task date',
      exact: true,
    });
    const picker = page.getByRole('dialog', {
      name: 'Choose date',
      exact: true,
    });
    await trigger.waitFor();
    assert.equal(await trigger.innerText(), 'Inbox');
    // Exercise the real editor trigger at every viewport edge, including when
    // neither side has enough room for a full-height calendar.
    for (const [left, top] of [
      [12, 12],
      [width - 100, 12],
      [12, height - 55],
      [width - 100, height - 55],
      [width / 2 - 40, height / 2 - 20],
    ]) {
      await trigger.evaluate(
        (button, position) => {
          button.style.cssText = `position:fixed;left:${position.left}px;top:${position.top}px;width:80px;height:32px;z-index:45`;
        },
        { left, top },
      );
      await trigger.click();
      await picker.waitFor();
      await page.waitForTimeout(200);
      const bounds = await picker.boundingBox();
      assert(bounds);
      assert(
        bounds.x >= 11 && bounds.x + bounds.width <= width - 11,
        'Picker must respect horizontal viewport padding',
      );
      assert(
        bounds.y >= 11 && bounds.y + bounds.height <= height - 11,
        'Picker must respect vertical viewport padding',
      );
      assert.equal(
        await picker.evaluate((el) => el.scrollWidth > el.clientWidth),
        false,
      );
      if (height >= 450) {
        const body = picker.locator('.overflow-y-auto');
        assert.equal(
          await body.evaluate((el) => el.scrollHeight > el.clientHeight + 1),
          false,
          'The calendar should fit without internal scrolling when the viewport is tall enough',
        );
      }
      await page.keyboard.press('Escape');
      await picker.waitFor({ state: 'hidden' });
      assert.equal(
        await editor.isVisible(),
        true,
        'Escape must only close the picker',
      );
      assert.equal(
        await trigger.evaluate((button) => button === document.activeElement),
        true,
        'Focus must return to the trigger',
      );
    }
    await trigger.evaluate((button) => button.removeAttribute('style'));
    await trigger.click();
    await page.screenshot({
      path: `${output}/${width}-editor-date-dark.png`,
      animations: 'disabled',
    });
    await picker.getByRole('button', { name: 'Today', exact: true }).click();
    await picker.waitFor({ state: 'hidden' });
    assert.equal(await trigger.innerText(), 'Today');
    assert.equal(await trigger.locator('svg').count(), 1);
    await trigger.click();
    const todayButton = picker.getByRole('button', {
      name: /Friday, September 25/,
    });
    await todayButton.focus();
    await todayButton.press('ArrowRight');
    await page.keyboard.press('Enter');
    await picker.waitFor({ state: 'hidden' });
    assert.match(await trigger.innerText(), /Sep 26|26 Sep/);
    await trigger.click();
    for (let index = 0; index < 4; index++)
      await picker.locator('.rdp-button_next').click();
    assert.equal(
      await picker.locator('.rdp-caption_label').innerText(),
      'January',
    );
    const dateSaved = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'taskUpdate' && call.body?.date === '2027-01-01',
    );
    await picker
      .getByRole('button', { name: /Friday, January 1st, 2027/ })
      .click();
    await picker.waitFor({ state: 'hidden' });
    assert.match(await trigger.innerText(), /Jan 1|1 Jan/);
    assert.doesNotMatch(await trigger.innerText(), /2027/);
    assert.equal((await dateSaved).status, 200);
    assert(await editor.isVisible());
    await trigger.click();
    const inboxSaved = waitForWorkspaceResult(
      page,
      (call) => call.operation === 'taskUpdate' && call.body?.date === null,
    );
    await picker.getByRole('button', { name: 'Inbox', exact: true }).click();
    await picker.waitFor({ state: 'hidden' });
    assert.equal(await trigger.innerText(), 'Inbox');
    assert.equal((await inboxSaved).status, 200);
    assert(await editor.isVisible());
    assert.equal(state.tasks[0].date, null);
    assert.equal(state.tasks[0].time, null);
    assert.deepEqual(
      errors.filter((error) => !error.includes('status of 500')),
      [],
    );
    console.log(
      `PASS schedule ${width} × ${height}: themes, viewport edges, keyboard, year boundary, instant selection, failure recovery, Inbox`,
    );
    await context.close();
  }
}
