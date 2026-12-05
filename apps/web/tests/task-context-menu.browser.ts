import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, type Page } from 'playwright';
import { dayKey, shiftDay } from '@myactivity/shared/domain/dates';
import { themeStorageKey } from '../src/lib/theme-script.ts';

const base = process.env.BROWSER_BASE_URL || 'http://localhost:5173';
assert(['localhost', '127.0.0.1'].includes(new URL(base).hostname));
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});
const output = 'outputs/task-context-menu';
await mkdir(output, { recursive: true });

const taskButton = (page: Page, title: string) =>
  page.getByRole('button', { name: 'Task: ' + title, exact: true });
async function openMenu(page: Page, title: string) {
  await taskButton(page, title).click({ button: 'right' });
  const menu = page.getByRole('menu', {
    name: 'Actions for ' + title,
    exact: true,
  });
  await menu.waitFor();
  assert.equal(await page.locator('.task-row[data-state=open]').count(), 1);
  const box = await menu.boundingBox();
  const viewport = page.viewportSize()!;
  assert.ok(
    box &&
      box.x >= 0 &&
      box.y >= 0 &&
      box.x + box.width <= viewport.width &&
      box.y + box.height <= viewport.height,
  );
  return menu;
}

try {
  for (const { width, theme } of [
    { width: 1440, theme: 'light' },
    { width: 1440, theme: 'dark' },
    { width: 390, theme: 'light' },
    { width: 390, theme: 'dark' },
  ] as const) {
    const phone = width === 390;
    const context = await browser.newContext({
      viewport: { width, height: phone ? 844 : 900 },
      colorScheme: theme,
      isMobile: phone,
      hasTouch: phone,
      permissions: ['clipboard-read', 'clipboard-write'],
    });
    await context.addInitScript(
      ({ key, value }) => localStorage.setItem(key, value),
      { key: themeStorageKey, value: theme },
    );
    const page = await context.newPage();
    const account = `menu-${width}-${theme}-${Date.now()}@example.test`;
    await page.goto(base + '/sign-in');
    await page.getByLabel('Local workspace email').fill(account);
    await page.getByRole('button', { name: 'Open local workspace' }).click();
    await page.waitForURL('**/today');

    const prefix = crypto.randomUUID();
    const projectId = prefix + ':project';
    const seeds = [
      { name: 'Unscheduled task', id: prefix + ':inbox' },
      {
        name: 'Deferred task',
        id: prefix + ':someday',
        undatedList: 'someday',
      },
      {
        name: 'Anytime task',
        id: prefix + ':anytime',
        undatedList: 'anytime',
      },
      { name: 'Review launch notes', id: prefix + ':today', date: dayKey() },
      {
        name: 'Tomorrow task',
        id: prefix + ':upcoming',
        date: shiftDay(dayKey(), 1),
      },
      {
        name: 'Finished task',
        id: prefix + ':logbook',
        completedAt: new Date().toISOString(),
      },
      { name: 'Project task', id: prefix + ':project-task', projectId },
      {
        name: 'Read draft',
        id: prefix + ':child',
        parentId: prefix + ':today',
      },
    ];
    const project = await page.request.post(base + '/api/projects', {
      headers: { Origin: base },
      data: { id: projectId, name: 'Launch project', color: 'blue' },
    });
    assert.equal(project.status(), 201);
    for (const {
      name,
      id,
      date,
      completedAt,
      projectId,
      parentId,
      undatedList,
    } of seeds) {
      const response = await page.request.post(base + '/api/tasks', {
        headers: { Origin: base },
        data: {
          id,
          title: name,
          notes: 'Notes to keep',
          projectId: projectId ?? null,
          parentId: parentId ?? null,
          date: date ?? null,
          undatedList,
          time: null,
          completedAt: completedAt ?? null,
          position: 0,
        },
      });
      assert.equal(response.status(), 201);
    }
    await page.goto(base + '/today');
    assert.equal(
      await page
        .locator('html')
        .evaluate((element) => element.classList.contains('dark')),
      theme === 'dark',
    );
    const title = 'Review launch notes';
    const row = taskButton(page, title);
    let openActions;
    if (phone) {
      await row.click({ trial: true });
      const box = (await page
        .locator('.task-row')
        .filter({ has: row })
        .boundingBox())!;
      const session = await context.newCDPSession(page);
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: box.x + 2, y: box.y + 10 }],
      });
      const menu = page.getByRole('menu', { name: 'Actions for ' + title });
      await menu.waitFor();
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      });
      await menu.waitFor();
      await session.detach();
      openActions = menu;
    } else openActions = await openMenu(page, title);
    assert.equal(
      await openActions
        .getByRole('menuitem', { name: 'Edit task', exact: true })
        .count(),
      0,
    );
    const firstAction = openActions.getByRole('menuitem').first();
    const rowHeight = await firstAction.evaluate((item) =>
      parseFloat(getComputedStyle(item).height),
    );
    assert.equal(rowHeight, phone ? 44 : 28);
    const menuWidth = await openActions.evaluate((menu) =>
      parseFloat(getComputedStyle(menu).width),
    );
    assert.equal(menuWidth, 208);
    assert.equal(await openActions.getByRole('separator').count(), 3);
    assert.equal(await openActions.locator('kbd').isVisible(), !phone);
    await page.screenshot({
      path: `${output}/${width}-${theme}.png`,
      animations: 'disabled',
    });
    if (phone) {
      await page.keyboard.press('Escape');
      await openActions.waitFor({ state: 'hidden' });
      await row.tap();
      const editor = page.getByRole('form', { name: 'Task details' });
      await editor.waitFor();
      await editor.getByRole('textbox', { name: 'Task name' }).press('Escape');
      await editor.waitFor({ state: 'hidden' });
    } else await page.keyboard.press('Escape');

    if (!phone && theme === 'light') {
      await row.focus();
      await page.keyboard.press('Shift+F10');
      const keyboardMenu = page.getByRole('menu', {
        name: 'Actions for ' + title,
      });
      await keyboardMenu.waitFor();
      await page.keyboard.press('End');
      await keyboardMenu
        .getByRole('menuitem', { name: 'Move to Trash' })
        .and(page.locator('[data-highlighted]'))
        .waitFor();
      await page.keyboard.press('Escape');
      await page.waitForFunction(
        (name) => document.activeElement?.getAttribute('aria-label') === name,
        'Task: ' + title,
      );
      await page.getByRole('button', { name: 'Expand task: ' + title }).click();
      await page
        .getByRole('button', { name: 'Subtask: Read draft', exact: true })
        .click({ button: 'right' });
      await page
        .getByRole('menu', { name: 'Actions for subtask Read draft' })
        .getByRole('menuitem', { name: 'Mark as complete' })
        .click();
      await page
        .getByRole('checkbox', { name: 'Reopen subtask: Read draft' })
        .waitFor();

      await row.focus();
      await page.keyboard.press('Shift+F10');
      const when = keyboardMenu.getByRole('menuitem', { name: 'When…' });
      await when.waitFor();
      await page.keyboard.press('Home');
      await when.and(page.locator('[data-highlighted]')).waitFor();
      await page.keyboard.press('Enter');
      const picker = page.getByRole('dialog', { name: 'Schedule ' + title });
      await picker.waitFor();
      await page.keyboard.press('Escape');
      await picker.waitFor({ state: 'hidden' });
      await page.waitForFunction(
        (name) => document.activeElement?.getAttribute('aria-label') === name,
        'Task: ' + title,
      );

      let menu = await openMenu(page, title);
      assert.equal(
        await menu
          .getByRole('menuitem', { name: 'Copy link', exact: true })
          .count(),
        0,
      );
      await menu
        .getByRole('menuitem', { name: 'Copy task', exact: true })
        .click();
      await page.waitForFunction(
        async (title) =>
          (await navigator.clipboard.readText()).startsWith('- [ ] ' + title),
        title,
      );
      await page.goto(
        base + '/all-tasks?' + new URLSearchParams({ task: prefix + ':today' }),
      );
      await page.getByRole('form', { name: 'Task details' }).waitFor();

      for (const [path, name] of [
        ['/inbox', 'Unscheduled task'],
        ['/week', 'Tomorrow task'],
        ['/anytime', 'Anytime task'],
        ['/someday', 'Deferred task'],
        ['/all-tasks', title],
        ['/logbook', 'Finished task'],
        ['/projects/' + encodeURIComponent(projectId), 'Project task'],
      ]) {
        await page.goto(base + path);
        const actions = await openMenu(page, name);
        if (path === '/logbook')
          await actions
            .getByRole('menuitem', { name: 'Mark as open' })
            .waitFor();
        await page.keyboard.press('Escape');
      }

      await page.goto(base + '/today');
      menu = await openMenu(page, title);
      await menu.getByRole('menuitem', { name: 'Duplicate task' }).click();
      await taskButton(page, title + ' (copy)').waitFor();
      menu = await openMenu(page, title);
      await menu.getByRole('menuitem', { name: 'Move…', exact: true }).click();
      await page
        .getByRole('combobox', { name: 'Search projects' })
        .fill('launch');
      await page.getByRole('option', { name: 'Launch project' }).click();
      await page.getByRole('dialog').waitFor({ state: 'hidden' });

      menu = await openMenu(page, title);
      await menu.getByRole('menuitem', { name: 'Move to Trash' }).waitFor();
      await page.keyboard.press('Delete');
      await row.waitFor({ state: 'hidden' });
      await page.goto(base + '/trash');
      const deleted = page.getByRole('button', {
        name: 'Select deleted task: ' + title,
      });
      await deleted.click({ button: 'right' });
      await page
        .getByRole('menu', { name: 'Actions for deleted task ' + title })
        .getByRole('menuitem', { name: 'Put back…' })
        .click();
      await page.getByRole('option', { name: 'Inbox', exact: true }).click();
      await deleted.waitFor({ state: 'hidden' });
    }
    await context.close();
  }
  console.log(
    'Task menus passed across every list, with keyboard, link, schedule, move, duplicate, Trash, and phone long-press checks.',
  );
} finally {
  await browser.close();
}
