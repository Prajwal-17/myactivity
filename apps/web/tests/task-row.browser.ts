import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mockWorkspace } from './workspace-browser.ts';

const base = process.env.BROWSER_BASE_URL || 'http://localhost:5173';
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});
const stamp = '2026-10-09T10:00:00Z';
const task = (id: string, title: string, parentId: string | null = null) => ({
  id,
  title,
  parentId,
  position: 0,
  projectId: null,
  notes: '',
  date: null,
  time: null,
  completedAt: null,
  createdAt: stamp,
  updatedAt: stamp,
});
try {
  for (const [width, reducedMotion] of [
    [1280, false],
    [390, false],
    [1280, true],
    [390, true],
  ] as const) {
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      reducedMotion: reducedMotion ? 'reduce' : 'no-preference',
      serviceWorkers: 'block',
    });
    const tasks = [
      {
        ...task('parent', 'Plan [guide](https://example.com)'),
        notes: 'Read the guide.',
      },
      task('child', 'First step', 'parent'),
      task('next', 'Next task'),
    ];
    await mockWorkspace(page, async (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path === '/api/me')
        return route.fulfill({
          json: { user: { id: 'demo', email: 'demo@example.test' } },
        });
      if (path === '/api/projects')
        return route.fulfill({ json: { projects: [] } });
      return route.fulfill({
        json: path.endsWith('/attachments')
          ? { attachments: [] }
          : { tasks, hasAttachments: { parent: true } },
      });
    });
    await page.goto(base + '/someday');
    const parent = page.locator('[data-task-id="parent"]');
    const main = parent.locator('[data-task-main]');
    const child = parent.locator('[data-subtask-id="child"]');
    await child.waitFor();
    const indicators = ['description', 'subtasks', 'attachments'];
    assert.deepEqual(
      await parent
        .locator('[data-task-indicator]')
        .evaluateAll((icons) =>
          icons.map((icon) => icon.getAttribute('data-task-indicator')),
        ),
      indicators,
    );
    for (const indicator of indicators) {
      assert(
        await parent
          .locator(`[data-task-indicator="${indicator}"]`)
          .isVisible(),
      );
    }
    assert.equal(
      await page.locator('[data-task-id="next"] [data-task-indicator]').count(),
      0,
    );
    const rowBox = await child.boundingBox();
    const checkBox = await child.getByRole('checkbox').boundingBox();
    assert(rowBox && checkBox);
    assert.equal(rowBox.height, width <= 760 ? 32 : 28);
    assert.ok(
      Math.abs(
        rowBox.y + rowBox.height / 2 - (checkBox.y + checkBox.height / 2),
      ) < 1,
    );
    if (width > 760) {
      await child.hover();
      const background = await parent.evaluate(
        (el) => getComputedStyle(el).backgroundColor,
      );
      assert.notEqual(background, 'rgba(0, 0, 0, 0)');
      assert.equal(
        await parent
          .locator('.task-row')
          .evaluate((el) => getComputedStyle(el).backgroundColor),
        'rgba(0, 0, 0, 0)',
      );
      assert.equal(
        await page
          .locator('[data-task-id="next"]')
          .evaluate((el) => getComputedStyle(el).backgroundColor),
        'rgba(0, 0, 0, 0)',
      );
    }
    assert.equal(await parent.locator('a').count(), 0);
    assert.equal(
      await child
        .getByRole('button', { name: /Delete subtask|Reorder subtask/ })
        .count(),
      0,
    );
    await main.focus();
    const focus = await parent
      .locator('.task-row')
      .evaluate((el) => getComputedStyle(el).outlineStyle);
    assert.notEqual(focus, 'none');
    await child.locator('[data-subtask-main]').click();
    await page.locator('[data-task-editor]').waitFor();
    const editor = page.locator('[data-task-editor]');
    await page.waitForTimeout(400);
    assert.equal(await editor.evaluate((el) => el.style.height), '');
    assert.equal(await editor.evaluate((el) => el.style.overflow), '');
    assert.equal(
      await editor
        .getByLabel('Task name', { exact: true })
        .evaluate((el) => getComputedStyle(el).fontSize),
      '16px',
    );
    assert.equal(
      await editor
        .locator('.composer-subtask-title')
        .first()
        .evaluate((el) => getComputedStyle(el).fontSize),
      '14px',
    );
    assert.equal(
      await editor
        .getByLabel('New subtask')
        .evaluate((el) => getComputedStyle(el).fontSize),
      '14px',
    );
    assert.equal(
      await editor
        .getByRole('textbox', { name: 'Notes' })
        .evaluate((el) => getComputedStyle(el).fontSize),
      '14px',
    );
    for (const name of ['Task date', 'Project actions']) {
      assert.equal(
        await editor
          .getByRole('button', { name, exact: true })
          .evaluate((el) => getComputedStyle(el).fontSize),
        '14px',
      );
    }
    await page.close();
  }
} finally {
  await browser.close();
}
