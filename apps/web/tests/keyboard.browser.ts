// Isolated UI fixtures for keyboard traversal and the shortcut guide.
import { mockWorkspace } from './workspace-browser.ts';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const base = process.env.BROWSER_BASE_URL || 'http://localhost:4173';
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});
try {
  for (const width of [1280, 390]) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      isMobile: width < 760,
      hasTouch: width < 760,
    });
    const page = await context.newPage();
    const tasks = [0, 1].map((index) => ({
      id: `keyboard-${index}`,
      title: `Keyboard task ${index}`,
      notes: '',
      projectId: null,
      parentId: null,
      date: null,
      undatedList: 'someday',
      time: null,
      completedAt: null,
      position: index,
      createdAt: '2026-10-11T10:00:00Z',
      updatedAt: '2026-10-11T10:00:00Z',
    }));
    await mockWorkspace(page, (route) => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      if (path === '/api/tasks' && request.method() === 'POST') {
        const date = '2026-10-11T10:00:00Z';
        const task = {
          ...request.postDataJSON(),
          createdAt: date,
          updatedAt: date,
        };
        tasks.push(task);
        return route.fulfill({ status: 201, json: { task } });
      }
      assert.equal(request.method(), 'GET');
      const json =
        path === '/api/me'
          ? { user: { id: 'keyboard', email: 'keyboard@example.test' } }
          : path === '/api/tasks'
            ? { tasks }
            : path === '/api/projects'
              ? { projects: [] }
              : path.endsWith('/attachments')
                ? { attachments: [] }
                : null;
      assert(json, `Unexpected fixture request: ${path}`);
      return route.fulfill({ json });
    });
    await page.goto(base + '/someday');
    const first = page.getByRole('button', {
      name: 'Task: Keyboard task 0',
      exact: true,
    });
    const second = page.getByRole('button', {
      name: 'Task: Keyboard task 1',
      exact: true,
    });
    await first.waitFor();
    const skipLink = page.getByRole('link', { name: 'Skip to tasks' });
    const main = page.getByRole('main');
    await page.keyboard.press('Tab');
    await skipLink.and(page.locator(':focus')).waitFor();
    await page.keyboard.press('Enter');
    await main.and(page.locator(':focus')).waitFor();
    if (width < 760) {
      await page.keyboard.press('Tab');
      await main
        .getByRole('button', { name: 'More page options', exact: true })
        .and(page.locator(':focus'))
        .waitFor();
    }
    const firstCheckbox = main.getByRole('checkbox', {
      name: 'Complete task: Keyboard task 0',
      exact: true,
    });
    await page.keyboard.press('Tab');
    await firstCheckbox.and(page.locator(':focus')).waitFor();
    await page.keyboard.press('Tab');
    await first.and(page.locator(':focus')).waitFor();
    await page.keyboard.press('Shift+Tab');
    await firstCheckbox.and(page.locator(':focus')).waitFor();

    if (width < 760) {
      assert.equal(
        await first.evaluate((node) =>
          getComputedStyle(node).getPropertyValue(
            '-webkit-tap-highlight-color',
          ),
        ),
        'rgba(0, 0, 0, 0)',
      );
      await first.tap();
    } else {
      await first.hover();
      await page.mouse.down();
      assert.equal(
        await first.evaluate(
          (node) =>
            getComputedStyle(node.closest('.task-row')!).backgroundColor,
        ),
        'rgba(0, 0, 0, 0)',
        'Pointer focus should not show the blue selection fill',
      );
      await page.mouse.up();
    }
    const editorTitle = page.getByPlaceholder('What needs to be done?');
    await editorTitle.waitFor();
    assert.equal(await editorTitle.inputValue(), 'Keyboard task 0');
    await editorTitle.and(page.locator(':focus')).waitFor();
    await page.keyboard.press('Tab');
    await main
      .getByRole('textbox', { name: 'Notes', exact: true })
      .and(page.locator(':focus'))
      .waitFor();
    await page.keyboard.press('Shift+Tab');
    await editorTitle.and(page.locator(':focus')).waitFor();
    await editorTitle.press('Escape');
    await first.and(page.locator(':focus')).waitFor();
    await page.keyboard.press('ArrowDown');
    assert(await second.evaluate((node) => node === document.activeElement));
    await page.keyboard.press('ArrowUp');
    assert(await first.evaluate((node) => node === document.activeElement));
    await page.keyboard.press('Enter');
    await page.getByPlaceholder('What needs to be done?').waitFor();
    assert.equal(
      await page.getByPlaceholder('What needs to be done?').inputValue(),
      'Keyboard task 0',
    );
    // Focus the editor after its opening transition; an action tooltip may
    // otherwise consume Escape before the dialog does.
    await page.getByPlaceholder('What needs to be done?').click();
    await page.getByRole('tooltip').waitFor({ state: 'hidden' });
    await page.keyboard.press('Shift+Delete');
    assert.equal(await page.getByRole('alertdialog').count(), 0);
    await page.keyboard.press('Escape');
    await page
      .getByPlaceholder('What needs to be done?')
      .waitFor({ state: 'hidden' });

    const desktop = width > 760;
    if (desktop) {
      const sidebar = page.getByRole('navigation', { name: 'Task lists' });
      await sidebar.waitFor();
      await page.keyboard.press('Control+b');
      await sidebar.waitFor({ state: 'hidden' });
      assert.equal(
        await page.getByRole('button', { name: 'Expand sidebar' }).count(),
        0,
      );
      await page.keyboard.press('Control+b');
      await sidebar.waitFor();
    }
    const shortcutTrigger = page.getByRole('button', {
      name: desktop ? 'Keyboard shortcuts' : 'More page options',
      exact: true,
    });
    const guide = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
    const closeGuide = guide.getByRole('button', {
      name: 'Close',
      exact: true,
    });
    await shortcutTrigger.click();
    if (!desktop)
      await page.getByRole('menuitem', { name: 'Keyboard shortcuts' }).click();
    await closeGuide.and(page.locator(':focus')).waitFor();
    await guide.getByRole('heading', { name: 'Reordering tasks' }).waitFor();
    assert.equal(
      await guide.getByText('Open Quick Find').count(),
      desktop ? 1 : 0,
    );
    assert.equal(
      await guide.getByText('Toggle sidebar').count(),
      desktop ? 1 : 0,
    );
    await page.keyboard.press('Escape');
    await shortcutTrigger.and(page.locator(':focus')).waitFor();

    await first.focus();
    await page.keyboard.press('?');
    await closeGuide.and(page.locator(':focus')).waitFor();
    await page.keyboard.press('Escape');
    await first.and(page.locator(':focus')).waitFor();

    await page.keyboard.press('Alt+/');
    await closeGuide.and(page.locator(':focus')).waitFor();
    await closeGuide.click();
    await first.and(page.locator(':focus')).waitFor();

    const add = page.getByRole('button', { name: 'Add task', exact: true });
    await second.focus();
    await page.keyboard.press('Tab');
    await add.and(page.locator(':focus')).waitFor();
    await page.keyboard.press('Shift+Tab');
    await second.and(page.locator(':focus')).waitFor();

    const previousButton = page.getByRole('button', {
      name: desktop ? 'Quick Find' : 'Projects',
      exact: true,
    });
    await previousButton.focus();
    await page.keyboard.press('Alt+n');
    await editorTitle.and(page.locator(':focus')).waitFor();
    await editorTitle.fill('Captured with keyboard');
    await editorTitle.press('Escape');
    await main
      .getByRole('button', {
        name: 'Task: Captured with keyboard',
        exact: true,
      })
      .and(page.locator(':focus'))
      .waitFor();

    await add.press('Enter');
    await editorTitle.and(page.locator(':focus')).waitFor();
    await editorTitle.press('Escape');
    await add.and(page.locator(':focus')).waitFor();

    tasks.push(
      ...Array.from({ length: 40 }, (_, index) => ({
        ...tasks[0],
        id: `extra-${index}`,
        title: `Earlier task ${index}`,
        position: tasks.length + index,
      })),
    );
    await page.reload();
    await main
      .getByRole('button', { name: 'Task: Earlier task 39', exact: true })
      .waitFor();
    await add.press('Enter');
    await editorTitle.and(page.locator(':focus')).waitFor();
    await editorTitle.fill('Capture at the end of a long list');
    await editorTitle.press('Escape');
    await main
      .getByRole('button', {
        name: 'Task: Capture at the end of a long list',
        exact: true,
      })
      .waitFor();
    await main.and(page.locator(':focus')).waitFor();
    assert.equal(await main.evaluate((node) => node.scrollTop), 0);
    console.log(
      `PASS task keyboard ${width}px: task focus, editor, shortcut guide, and focus restoration`,
    );
    await context.close();
  }
} finally {
  await browser.close();
}
