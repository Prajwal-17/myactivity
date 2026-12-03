import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { dayKey, shiftDay } from '@myactivity/shared/domain/dates';
import { themeStorageKey } from '../src/lib/theme-script.ts';

const base = process.env.BROWSER_BASE_URL || 'http://localhost:5173';
assert(['localhost', '127.0.0.1'].includes(new URL(base).hostname));
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});

try {
  for (const width of [1280, 390]) {
    const phone = width < 760;
    const context = await browser.newContext({
      viewport: { width, height: 840 },
      colorScheme: phone ? 'light' : 'dark',
      isMobile: phone,
      hasTouch: phone,
      permissions: ['clipboard-read', 'clipboard-write'],
    });
    await context.addInitScript(
      ({ key, theme }) => localStorage.setItem(key, theme),
      { key: themeStorageKey, theme: phone ? 'light' : 'dark' },
    );
    const page = await context.newPage();
    await page.goto(base + '/sign-in');
    await page
      .getByLabel('Local workspace email')
      .fill(`selection-${crypto.randomUUID()}@example.test`);
    await page.getByRole('button', { name: 'Open local workspace' }).click();
    await page.waitForURL('**/week');

    const projectId = crypto.randomUUID();
    const headers = { Origin: base };
    const project = await page.request.post(base + '/api/projects', {
      headers,
      data: { id: projectId, name: 'Selection destination', color: 'blue' },
    });
    assert.equal(project.status(), 201);
    const tasks = [
      'Draft brief',
      'Review notes',
      'Send update',
      'Keep separate',
    ];
    const ids = tasks.map(() => crypto.randomUUID());
    const childId = crypto.randomUUID();
    for (const [index, title] of [...tasks, 'Research sources'].entries()) {
      const result = await page.request.post(base + '/api/tasks', {
        headers,
        data: {
          id: ids[index] ?? childId,
          title,
          notes: 'Details to keep',
          projectId: null,
          parentId: index === tasks.length ? ids[0] : null,
          date: index === 1 ? dayKey() : null,
          time: null,
          completedAt: null,
          position: index * 1024,
        },
      });
      assert.equal(result.status(), 201, await result.text());
    }

    await page.goto(base + '/all-tasks');
    const selection = page.getByRole('region', { name: 'Selection actions' });
    const row = (index: number) =>
      page.getByRole('button', {
        name: `Task: ${tasks[index]}`,
        exact: true,
      });
    const check = (index: number) =>
      page.getByRole('checkbox', {
        name: `Select task: ${tasks[index]}`,
        exact: true,
      });
    const menu = () =>
      page.getByRole('menu', { name: 'Selected task actions' });
    const item = (name: string) =>
      menu().getByRole('menuitem', { name, exact: true });
    const more = selection.getByRole('button', {
      name: 'Selected task options',
    });

    if (phone) {
      await page.getByRole('button', { name: 'More page options' }).click();
      await page
        .getByRole('menuitem', { name: 'Select tasks', exact: true })
        .click();
      await check(0).tap();
      await check(1).tap();
    } else {
      await row(0).click({ button: 'right' });
      await page
        .getByRole('menuitem', { name: 'Select task', exact: true })
        .click();
      await row(2).click({ modifiers: ['Shift'] });
      assert.equal(await check(2).isChecked(), true);
      await check(2).click();
      await row(0).click({ button: 'right' });
      await item('Copy links').click();
      await page.getByText('Task links copied', { exact: true }).waitFor();
      assert.deepEqual(
        (await page.evaluate(() => navigator.clipboard.readText()))
          .split('\n')
          .map((url) => new URL(url).searchParams.get('task')),
        ids.slice(0, 2),
      );
    }
    await selection.waitFor();
    assert.equal(
      await page.locator('.task-row[data-bulk-selected]').count(),
      2,
    );
    assert.equal(await check(0).isChecked(), true);
    assert.equal(await check(1).isChecked(), true);
    assert.equal(await check(3).isChecked(), false);
    await page
      .getByRole('status')
      .filter({ hasText: '2 selected' })
      .first()
      .waitFor();

    if (phone) await more.tap();
    else await row(1).click({ button: 'right' });
    if (process.env.BROWSER_SELECTION_SCREENSHOTS)
      await page.screenshot({
        path: `${process.env.BROWSER_SELECTION_SCREENSHOTS}/selection-${width}.png`,
        animations: 'disabled',
      });
    await item('When…').click();
    const schedule = page.getByRole('dialog', { name: 'Schedule 2 tasks' });
    assert.equal(
      await schedule
        .getByRole('button', { name: 'Save', exact: true })
        .isDisabled(),
      true,
    );
    await schedule
      .getByRole('button', { name: 'Tomorrow', exact: true })
      .click();
    await schedule.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByText('2 tasks rescheduled', { exact: true }).waitFor();

    await selection
      .getByRole('button', { name: 'Move selected tasks', exact: true })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Move 2 tasks' });
    const search = dialog.getByRole('combobox', { name: 'Search projects' });
    await search.fill('destination');
    if (process.env.BROWSER_SELECTION_SCREENSHOTS)
      await page.screenshot({
        path: `${process.env.BROWSER_SELECTION_SCREENSHOTS}/move-${width}.png`,
        animations: 'disabled',
      });
    const bounds = (await dialog.boundingBox())!;
    assert.ok(Math.abs(bounds.x + bounds.width / 2 - width / 2) < 2);
    await search.press('Enter');
    await page.getByText('2 tasks moved', { exact: true }).waitFor();

    await more.click();
    await item('Duplicate 2 tasks').click();
    await page
      .getByRole('button', { name: 'Task: Draft brief (copy)', exact: true })
      .waitFor();
    await page
      .getByRole('button', { name: 'Task: Review notes (copy)', exact: true })
      .waitFor();
    await more.click();
    await item('Mark as complete').click();
    await page.getByText('2 tasks completed', { exact: true }).waitFor();
    await more.click();
    await item('Mark as open').click();
    await page.getByText('2 tasks reopened', { exact: true }).waitFor();

    if (!phone) await context.setOffline(true);
    await selection
      .getByRole('button', { name: 'Move selected tasks to Trash' })
      .click();
    await row(0).waitFor({ state: 'hidden' });
    await row(1).waitFor({ state: 'hidden' });
    await row(3).waitFor();
    const trashed = page.getByText('2 tasks moved to Trash', { exact: true });
    await trashed.waitFor();
    await trashed
      .locator('xpath=ancestor::li')
      .getByRole('button', { name: 'Undo' })
      .click();
    await row(0).waitFor();
    await row(1).waitFor();
    if (phone)
      await page.getByRole('button', { name: 'Done', exact: true }).click();
    else {
      await context.setOffline(false);
      await check(0).focus();
      await page.keyboard.press('Control+a');
      assert.equal(
        await page.locator('.task-row[data-bulk-selected]').count(),
        6,
      );
      await page.keyboard.press('Escape');
    }
    await selection.waitFor({ state: 'hidden' });

    await page.waitForFunction(
      async ({ expected, projectId, date, childId }) => {
        const get = async (id: string) =>
          (await fetch('/api/tasks/' + id)).json();
        const [first, second, untouched, child] = await Promise.all(
          expected.map(get),
        );
        return (
          [first.task, second.task].every(
            (task) =>
              task?.projectId === projectId &&
              task.date === date &&
              task.completedAt === null,
          ) &&
          untouched.task?.projectId === null &&
          child.task?.id === childId &&
          child.task?.parentId === expected[0] &&
          child.task?.projectId === projectId
        );
      },
      {
        expected: [ids[0], ids[1], ids[3], childId],
        projectId,
        date: shiftDay(dayKey(), 1),
        childId,
      },
    );
    await context.close();
  }
} finally {
  await browser.close();
}
