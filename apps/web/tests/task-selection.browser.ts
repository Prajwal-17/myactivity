import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { dayKey, shiftDay } from '@myactivity/shared/domain/dates';
import { themeStorageKey } from '../src/lib/theme-script.ts';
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
    observeWorkspace(page);
    await page.goto(base + '/sign-in');
    await page
      .getByLabel('Local workspace email')
      .fill(`selection-${crypto.randomUUID()}@example.test`);
    await page.getByRole('button', { name: 'Open local workspace' }).click();
    await page.waitForURL('**/today');

    const projectId = crypto.randomUUID();
    const headingId = crypto.randomUUID();
    const headers = { Origin: base };
    const project = await page.request.post(base + '/api/projects', {
      headers,
      data: {
        id: projectId,
        name: 'Selection destination',
        color: 'blue',
        headings: [{ id: headingId, name: 'Planning' }],
      },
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
          time: index === 1 ? '14:00' : null,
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
    else await row(0).click({ button: 'right' });
    assert.equal(await item('Copy links').count(), 0);
    await item('Copy selected tasks').click();
    await page.waitForFunction(async () => {
      const text = await navigator.clipboard.readText();
      return (
        text.includes('Draft brief') &&
        text.includes('Review notes') &&
        !text.includes('Keep separate')
      );
    });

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
      await schedule.getByRole('button', { name: /^(Save|Cancel)$/ }).count(),
      0,
    );
    const scheduled = Promise.all(
      ids
        .slice(0, 2)
        .map((id) =>
          waitForWorkspaceResult(
            page,
            (call) =>
              call.operation === 'taskUpdate' &&
              call.params.id === id &&
              call.body?.date === shiftDay(dayKey(), 1),
          ),
        ),
    );
    await schedule
      .getByRole('button', { name: 'Tomorrow', exact: true })
      .click();
    await schedule.waitFor({ state: 'hidden' });
    await scheduled;

    const move = selection.getByRole('button', {
      name: 'Move selected tasks',
      exact: true,
    });
    const destinations = page.getByRole('dialog', { name: 'Move 2 tasks' });
    const destination = (name: string) =>
      destinations.getByRole('option', { name, exact: true });
    if (phone) await move.tap();
    else await move.click();
    await destinations.waitFor();
    assert.deepEqual(await destinations.getByRole('option').allTextContents(), [
      'Anytime',
      'Someday',
      'Inbox',
      'Selection destination',
      'Planning',
    ]);
    const search = destinations.getByRole('combobox', {
      name: 'Search projects',
    });
    await search.and(page.locator(':focus')).waitFor();
    await search.fill('selection destination');
    assert.equal(await destination('Anytime').count(), 0);
    if (process.env.BROWSER_SELECTION_SCREENSHOTS)
      await page.screenshot({
        path: `${process.env.BROWSER_SELECTION_SCREENSHOTS}/move-${width}.png`,
        animations: 'disabled',
      });
    const projectDestination = destination('Selection destination');
    if (phone) await projectDestination.tap();
    else await projectDestination.click();
    await destinations.waitFor({ state: 'hidden' });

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
    await page
      .getByRole('checkbox', { name: 'Reopen task: Draft brief', exact: true })
      .waitFor();
    await more.click();
    await item('Mark as open').click();
    await page
      .getByRole('checkbox', {
        name: 'Complete task: Draft brief',
        exact: true,
      })
      .waitFor();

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

    const movedToHeading = Promise.all(
      ids
        .slice(0, 2)
        .map((id) =>
          waitForWorkspaceResult(
            page,
            (call) =>
              call.operation === 'taskUpdate' &&
              call.params.id === id &&
              call.body?.headingId === headingId,
          ),
        ),
    );
    await more.click();
    await item('Move…').click();
    await destinations
      .getByRole('combobox', { name: 'Search projects' })
      .fill('Planning');
    await destination('Planning in Selection destination').click();
    await destinations.waitFor({ state: 'hidden' });
    await movedToHeading;

    const unscheduled = Promise.all(
      ids
        .slice(0, 2)
        .map((id) =>
          waitForWorkspaceResult(
            page,
            (call) =>
              call.operation === 'taskUpdate' &&
              call.params.id === id &&
              call.body?.date === null &&
              (id !== ids[1] || call.body?.time === null),
          ),
        ),
    );
    if (phone) {
      await move.tap();
      await destination('Anytime').tap();
    } else {
      await move.press('Enter');
      await destinations
        .getByRole('combobox', { name: 'Search projects' })
        .waitFor();
      await page.keyboard.press('Escape');
      await page.waitForFunction(
        () =>
          document.activeElement?.getAttribute('aria-label') ===
          'Move selected tasks',
      );
      await move.press('Enter');
      await destinations
        .getByRole('combobox', { name: 'Search projects' })
        .fill('Anytime');
      await page.keyboard.press('Enter');
    }
    await destinations.waitFor({ state: 'hidden' });
    await unscheduled;
    await page.waitForFunction(
      async ({ taskIds, childId }) => {
        const tasks = await Promise.all(
          taskIds.map(async (id) => (await fetch('/api/tasks/' + id)).json()),
        );
        const { task: child } = await (
          await fetch('/api/tasks/' + childId)
        ).json();
        return (
          child?.projectId === null &&
          child?.parentId === taskIds[0] &&
          tasks.every(
            ({ task }) =>
              task.projectId === null &&
              task.undatedList === 'anytime' &&
              task.date === null &&
              task.time === null,
          )
        );
      },
      { taskIds: ids.slice(0, 2), childId },
    );

    const movedToSomeday = Promise.all(
      ids
        .slice(0, 2)
        .map((id) =>
          waitForWorkspaceResult(
            page,
            (call) =>
              call.operation === 'taskUpdate' &&
              call.params.id === id &&
              call.body?.undatedList === 'someday',
          ),
        ),
    );
    await more.click();
    await item('Move…').click();
    await destination('Someday').click();
    await destinations.waitFor({ state: 'hidden' });
    await movedToSomeday;

    if (phone)
      await page.getByRole('button', { name: 'Done', exact: true }).click();
    else await page.keyboard.press('Escape');
    await selection.waitFor({ state: 'hidden' });

    await page.goto(base + '/someday');
    await row(0).waitFor();
    await row(1).waitFor();
    await context.close();
  }
} finally {
  await browser.close();
}
