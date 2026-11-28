import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import type { Note } from '@myactivity/shared/domain';
import { dayKey } from '@myactivity/shared/domain/dates';

const base = process.env.BROWSER_BASE_URL!;
assert(['localhost', '127.0.0.1'].includes(new URL(base).hostname));
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});
try {
  for (const width of [390, 1280]) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      isMobile: width < 760,
      hasTouch: width < 760,
    });
    const page = await context.newPage();
    page.setDefaultTimeout(15_000);
    await page.goto(base + '/sign-in');
    await page
      .getByLabel('Local workspace email')
      .fill(`revamp-${width}-${Date.now()}@example.test`);
    await page.getByRole('button', { name: 'Open local workspace' }).click();
    await page.waitForURL('**/today');
    await page.getByRole('heading', { name: 'Today', exact: true }).waitFor();
    const origin = { origin: base };
    const task = {
      id: crypto.randomUUID(),
      title: 'Check day part',
      notes: '',
      parentId: null,
      projectId: null,
      date: dayKey(),
      dayPart: 'morning',
      time: '09:00',
      end_time: '10:00',
      completedAt: null,
      position: 0,
    };
    const taskResponse = await context.request.post(base + '/api/tasks', {
      data: task,
      headers: origin,
    });
    assert.equal(taskResponse.status(), 201);
    await page.reload();
    await page.getByRole('heading', { name: 'Morning', exact: true }).waitFor();
    await page.getByText('Check day part', { exact: true }).waitFor();
    assert.equal(await page.getByText('9:00 AM', { exact: true }).count(), 0);
    const allDay = await context.request.patch(base + '/api/tasks/' + task.id, {
      headers: origin,
      data: { time: null },
    });
    assert.equal(allDay.status(), 200);
    const allDayTask = (await allDay.json()).task;
    assert.deepEqual(
      [
        allDayTask.date,
        allDayTask.dayPart,
        allDayTask.time,
        allDayTask.end_time,
      ],
      [task.date, 'morning', null, null],
    );
    const clear = await context.request.patch(base + '/api/tasks/' + task.id, {
      headers: origin,
      data: { date: null },
    });
    assert.equal(clear.status(), 200);
    assert.deepEqual(
      Object.fromEntries(
        Object.entries((await clear.json()).task).filter(([key]) =>
          ['date', 'dayPart', 'time', 'end_time'].includes(key),
        ),
      ),
      { date: null, dayPart: null, time: null, end_time: null },
    );
    await page
      .getByRole('navigation', {
        name: width < 760 ? 'Mobile planner navigation' : 'Planner navigation',
      })
      .getByRole('link', { name: 'Notes', exact: true })
      .click();
    await page.getByRole('link', { name: 'New note', exact: true }).click();
    await page
      .getByRole('heading', { name: 'New note', exact: true })
      .waitFor();
    await context.setOffline(true);
    await page.getByLabel('Title', { exact: true }).fill('Offline field note');
    await page.getByLabel('Note body').fill('First line\nSecond line');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByRole('link', { name: /Offline field note/ }).waitFor();
    const saved = page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/notes') &&
        response.request().method() === 'POST' &&
        response.status() === 201,
    );
    await context.setOffline(false);
    await saved;
    const notes = await context.request.get(base + '/api/notes');
    assert.equal(notes.status(), 200);
    const { notes: savedNotes }: { notes: Note[] } = await notes.json();
    assert.deepEqual(
      savedNotes.map((note) => [note.title, note.body, note.revision]),
      [['Offline field note', 'First line\nSecond line', 1]],
    );
    await page
      .getByRole('navigation', {
        name: width < 760 ? 'Mobile planner navigation' : 'Planner navigation',
      })
      .getByRole('link', { name: /^Inbox/ })
      .click();
    await page.getByRole('heading', { name: 'Inbox', exact: true }).waitFor();
    await context.setOffline(true);
    await page.keyboard.press('Alt+n');
    await page
      .getByRole('textbox', { name: 'Task name' })
      .fill('Captured offline');
    await page
      .getByRole('button', { name: 'Create task', exact: true })
      .click();
    const complete = page.getByRole('checkbox', {
      name: 'Complete task: Captured offline',
    });
    await complete.click();
    const disclosure = page
      .locator('details')
      .filter({ hasText: 'Completed (' });
    await disclosure.locator('summary').click();
    await disclosure
      .getByRole('checkbox', { name: 'Reopen task: Captured offline' })
      .waitFor();
    const uploaded = page.waitForResponse(
      (response) =>
        response.url().includes('/api/tasks/') &&
        response.request().method() === 'PATCH' &&
        response.status() === 200,
    );
    await context.setOffline(false);
    const synced = (await (await uploaded).json()).task;
    assert.equal(synced.title, 'Captured offline');
    assert(synced.completedAt);

    if (width === 1280) {
      await page.goto(base + '/week?date=2026-12-30&layout=board');
      await page.waitForURL('**/week?date=2026-12-30');
      await page
        .getByRole('heading', { name: 'Upcoming', exact: true })
        .waitFor();
      assert.equal(await page.locator('[data-week-column]').count(), 7);
      assert.equal(
        await page
          .locator('[data-week-column]')
          .last()
          .getAttribute('data-week-column'),
        '2027-01-05',
      );
      await page
        .getByRole('button', { name: 'Next 7 days', exact: true })
        .click();
      await page.waitForURL('**/week?date=2027-01-06');
      await page
        .getByRole('button', { name: 'Return to next 7 days', exact: true })
        .click();
      await page.waitForURL('**/week');
      for (const size of [320, 390, 768, 1099, 1100, 1440]) {
        await page.setViewportSize({ width: size, height: 900 });
        assert(
          await page
            .locator('#planner-content')
            .evaluate((node) => node.scrollWidth <= node.clientWidth),
          `No horizontal planner overflow at ${size}px`,
        );
        assert.equal(
          await page
            .getByRole('navigation', {
              name: 'Planner navigation',
              exact: true,
            })
            .isVisible(),
          size >= 1100,
        );
        assert.equal(
          await page
            .getByRole('navigation', {
              name: 'Mobile planner navigation',
              exact: true,
            })
            .isVisible(),
          size < 768,
        );
      }
      await page.getByRole('button', { name: 'New task', exact: true }).click();
      const draft = page.getByRole('dialog', { name: 'New task' });
      await draft
        .getByRole('textbox', { name: 'Task name' })
        .fill('Unsaved draft');
      await draft.getByRole('button', { name: 'Cancel', exact: true }).click();
      await page
        .getByRole('alertdialog', { name: 'Discard unsaved task changes?' })
        .waitFor();
      await page
        .getByRole('button', { name: 'Keep editing', exact: true })
        .click();
      assert.equal(
        await draft.getByRole('textbox', { name: 'Task name' }).inputValue(),
        'Unsaved draft',
      );
      await draft.getByRole('button', { name: 'Cancel', exact: true }).click();
      await page
        .getByRole('button', { name: 'Discard changes', exact: true })
        .click();
      await draft.waitFor({ state: 'hidden' });
      for (const view of ['day', 'week', 'month', 'agenda']) {
        await page.goto(base + '/calendar?view=' + view + '&date=2026-12-30');
        await page.locator('[data-view-toolbar]').waitFor();
        assert(new URL(page.url()).searchParams.get('view') === view);
      }
    }
    await context.close();
  }
  console.log(
    'PASS planner day parts, legacy schedule compatibility, and offline tasks and Notes on mobile and desktop',
  );
} finally {
  await browser.close();
}
