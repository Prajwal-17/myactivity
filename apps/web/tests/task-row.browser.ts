import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mockWorkspace } from './workspace-browser.ts';
import { dayKey, shiftDay } from '@myactivity/shared/domain/dates';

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
  undatedList: 'someday',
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
    const completedAt = new Date().toISOString();
    const tasks = [
      {
        ...task('parent', 'Plan [guide](https://example.com)'),
        notes: 'Read the guide.',
      },
      task('child', 'First step', 'parent'),
      task('next', 'Next task'),
      { ...task('older', 'Older task'), date: shiftDay(dayKey(), -4) },
      { ...task('current', 'Today task'), date: dayKey(), projectId: 'work' },
      { ...task('recent', 'Recent task'), date: shiftDay(dayKey(), -1) },
      ...['first', 'second', 'third'].map((id) => ({
        ...task(`done-${id}`, `Completed task ${id}`),
        completedAt,
      })),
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
    await page.goto(base + '/today');
    await page.locator('[data-task-id="current"]').waitFor();
    assert.equal(
      await page
        .locator('[data-task-id="current"] [data-task-indicator="today"]')
        .count(),
      0,
    );
    const navigation = page.getByRole('navigation', {
      name: width <= 760 ? 'Mobile navigation' : 'Task lists',
    });
    const todayIcon = navigation
      .getByRole('button', { name: 'Today' })
      .locator('svg');
    const doneToday = page.getByRole('link', {
      name: '3 done today',
      exact: true,
    });
    assert.equal(await doneToday.getAttribute('href'), '/logbook');
    const wasDark = await page.evaluate(() =>
      document.documentElement.classList.contains('dark'),
    );
    for (const [dark, color] of [
      [false, 'rgb(165, 104, 0)'],
      [true, 'rgb(255, 198, 44)'],
    ] as const) {
      await page.evaluate((enabled) => {
        localStorage.setItem('myactivity-theme', enabled ? 'dark' : 'light');
        window.dispatchEvent(new Event('myactivity-theme-change'));
      }, dark);
      await page.waitForFunction(
        (enabled) =>
          document.documentElement.classList.contains('dark') === enabled,
        dark,
      );
      await page.waitForFunction(
        ({ selector, expected }) => {
          const icon = document.querySelector(selector);
          return icon && getComputedStyle(icon).color === expected;
        },
        {
          selector:
            width <= 760
              ? 'nav[aria-label="Mobile navigation"] button[aria-current="page"] svg'
              : 'nav[aria-label="Task lists"] button[aria-label="Today"] svg',
          expected: color,
        },
      );
      assert.equal(
        await todayIcon.evaluate((icon) => getComputedStyle(icon).color),
        color,
      );
      await doneToday.hover();
      await page.waitForFunction(
        (link) => {
          const style = getComputedStyle(link);
          const heading = link.closest('header')!.querySelector('h1')!;
          return (
            style.color === getComputedStyle(heading).color &&
            style.textDecorationLine === 'underline'
          );
        },
        await doneToday.elementHandle(),
      );
    }
    await page.evaluate((enabled) => {
      localStorage.setItem('myactivity-theme', enabled ? 'dark' : 'light');
      window.dispatchEvent(new Event('myactivity-theme-change'));
    }, wasDark);
    assert.deepEqual(
      await page
        .locator('[data-task-id]')
        .evaluateAll((rows) =>
          rows.map((row) => row.getAttribute('data-task-id')),
        ),
      ['current', 'recent', 'older'],
    );
    assert.match(
      await page.locator('[data-task-id="recent"]').innerText(),
      /1 day overdue/,
    );
    assert.match(
      await page.locator('[data-task-id="older"]').innerText(),
      /4 days overdue/,
    );
    assert.match(
      (await page
        .locator('[data-task-id="recent"] [data-task-main]')
        .getAttribute('aria-description'))!,
      /1 day overdue/,
    );
    if (reducedMotion) await doneToday.press('Enter');
    else await doneToday.click();
    await page.waitForURL('**/logbook');
    await page.getByRole('heading', { name: 'Logbook', exact: true }).waitFor();
    await page.locator('[data-task-id="done-first"]').waitFor();
    await page.goto(base + '/all-tasks');
    const todayIndicator = page.locator(
      '[data-task-id="current"] [data-task-indicator="today"]',
    );
    await todayIndicator.waitFor();
    assert.equal(
      await todayIndicator.evaluate((icon) => getComputedStyle(icon).color),
      wasDark ? 'rgb(255, 198, 44)' : 'rgb(165, 104, 0)',
    );
    await page.goto(base + '/someday');
    const parent = page.locator('[data-task-id="parent"]');
    const main = parent.locator('[data-task-main]');
    const child = parent.locator('[data-subtask-id="child"]');
    const disclosure = parent.getByRole('button', { name: /^Expand task:/ });
    const expandAll = page.getByRole('button', { name: 'Expand subtasks' });
    await disclosure.waitFor();
    assert.equal(await disclosure.getAttribute('aria-expanded'), 'false');
    assert.equal(await child.isVisible(), false);
    assert.equal(await expandAll.getAttribute('aria-pressed'), 'false');
    await expandAll.click();
    await child.waitFor();
    await page.getByRole('button', { name: 'Collapse subtasks' }).click();
    await child.waitFor({ state: 'hidden' });
    await disclosure.press('Enter');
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
    assert.equal(
      await parent
        .getByRole('link', { name: 'Link: guide' })
        .getAttribute('href'),
      'https://example.com',
    );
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
    await child.locator('[data-subtask-main]').press('Enter');
    await page.locator('[data-task-editor]').waitFor();
    const editor = page.locator('[data-task-editor]');
    assert.equal(
      await editor
        .getByRole('textbox', { name: 'Notes' })
        .evaluate((el) => getComputedStyle(el).fontSize),
      '14px',
    );
    assert.equal(
      await editor
        .getByRole('button', { name: 'Task date', exact: true })
        .evaluate((el) => getComputedStyle(el).fontSize),
      '14px',
    );
    assert.equal(
      await editor
        .getByRole('button', { name: 'Project actions', exact: true })
        .count(),
      0,
    );
    await page.close();
  }
} finally {
  await browser.close();
}
