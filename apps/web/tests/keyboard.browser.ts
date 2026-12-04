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
      const path = new URL(route.request().url()).pathname;
      assert.equal(route.request().method(), 'GET');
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
    console.log(
      `PASS task keyboard ${width}px: task focus, editor, shortcut guide, and focus restoration`,
    );
    await context.close();
  }
} finally {
  await browser.close();
}
