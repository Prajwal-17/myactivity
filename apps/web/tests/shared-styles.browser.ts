import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, type Locator } from 'playwright';
import { mockWorkspace } from './workspace-browser.ts';

// Exercise the generated CSS and the JavaScript layout switch together.
// Optional baseline output is kept outside source control for visual comparison.
const output = process.env.STYLE_AUDIT_OUTPUT ?? 'outputs/shared-styles';
const baseline = process.env.STYLE_AUDIT_BASELINE === '1';
const base = process.env.BROWSER_BASE_URL ?? 'http://localhost:5173';
const stamp = '2026-09-25T10:00:00Z';
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});
await mkdir(output, { recursive: true });

async function appearance(locator: Locator) {
  return locator.evaluate((element) => {
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    return {
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
      fontSize: style.fontSize,
      lineHeight: style.lineHeight,
      color: style.color,
      background: style.backgroundColor,
      border: style.borderColor,
      shadow: style.boxShadow,
    };
  });
}

try {
  for (const width of [1280, 761, 760, 390]) {
    for (const theme of ['light', 'dark']) {
      const context = await browser.newContext({
        viewport: { width, height: 900 },
        serviceWorkers: 'block',
        reducedMotion: theme === 'dark' ? 'reduce' : 'no-preference',
      });
      const page = await context.newPage();
      page.setDefaultTimeout(10000);
      await page.clock.setFixedTime(new Date(stamp));
      await page.addInitScript(
        (value) => localStorage.setItem('myactivity-theme', value),
        theme,
      );
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      let release!: () => void;
      const resources = new Promise<void>((resolve) => (release = resolve));
      await mockWorkspace(page, async (route) => {
        const path = new URL(route.request().url()).pathname;
        if (path === '/api/me')
          return route.fulfill({
            json: { user: { id: 'fixture', email: 'fixture@example.test' } },
          });
        if (path === '/api/projects')
          return route.fulfill({ json: { projects: [] } });
        if (path === '/api/tasks') {
          await resources;
          return route.fulfill({
            json: {
              tasks: [false, true].map((done) => ({
                id: done ? 'completed' : 'review',
                title: done ? 'Completed task' : 'Review task details',
                notes: '',
                projectId: null,
                parentId: null,
                date: '2026-09-25',
                time: null,
                completedAt: done ? stamp : null,
                position: done ? 1 : 0,
                createdAt: stamp,
                updatedAt: stamp,
              })),
            },
          });
        }
        if (path.endsWith('/attachments'))
          return route.fulfill({ json: { attachments: [] } });
        assert.fail(`Unexpected API request: ${path}`);
      });
      await page.goto(base + '/today', { waitUntil: 'domcontentloaded' });
      const loading = page.getByTestId('workspace-loading');
      await loading.waitFor();
      await page.evaluate(() => document.fonts.ready);
      const loadingTitle = await appearance(
        loading.locator('[data-loading-title]'),
      );
      const loadingRow = await appearance(
        loading.locator('[data-loading-task-row]').first(),
      );
      await page.screenshot({
        path: `${output}/${width}-${theme}-loading.png`,
        animations: 'disabled',
      });
      release();
      const title = page.getByRole('heading', { name: 'Today', exact: true });
      await title.waitFor();
      const loadedTitle = await appearance(title);
      const row = page.locator('[data-task-id="review"] .task-row');
      const loadedRow = await appearance(row);
      if (!baseline) {
        assert.equal(loadingTitle.x, loadedTitle.x);
        assert.equal(loadingTitle.y, loadedTitle.y);
        assert.equal(loadingTitle.fontSize, loadedTitle.fontSize);
        assert.equal(loadingTitle.lineHeight, loadedTitle.lineHeight);
        assert.equal(loadingRow.x, loadedRow.x);
        assert.equal(loadingRow.width, loadedRow.width);
        assert.equal(loadingRow.height, loadedRow.height);
      }
      assert.equal(
        await page
          .getByRole('navigation', { name: 'Mobile navigation' })
          .isVisible(),
        width <= 760,
      );
      if (!baseline && width > 760) {
        const add = page
          .getByRole('region', { name: 'Workspace actions' })
          .getByRole('button', { name: 'Add task', exact: true });
        const corners = await add.evaluate((button) => {
          const dock = button.parentElement!;
          const inner = button.getBoundingClientRect();
          const outer = dock.getBoundingClientRect();
          return {
            horizontalInset: inner.left - outer.left,
            verticalInset: inner.top - outer.top,
            outerRadius: parseFloat(getComputedStyle(dock).borderTopLeftRadius),
            innerRadius: parseFloat(
              getComputedStyle(button).borderTopLeftRadius,
            ),
          };
        });
        assert.equal(corners.horizontalInset, corners.verticalInset);
        assert.equal(
          corners.outerRadius,
          corners.innerRadius + corners.horizontalInset,
        );
      }
      await page.screenshot({
        path: `${output}/${width}-${theme}-loaded.png`,
        animations: 'disabled',
      });
      if (!baseline && width > 760) {
        const bar = page.getByRole('region', { name: 'Workspace actions' });
        const more = bar.getByRole('button', { name: 'More page options' });
        const quickFind = bar.getByRole('button', { name: 'Quick Find' });
        const tooltip = page.locator('[data-slot="tooltip-content"]');
        assert.equal(await more.getAttribute('title'), null);
        await more.hover();
        await tooltip.filter({ hasText: 'More page options' }).waitFor();
        const quickFindBounds = (await quickFind.boundingBox())!;
        await page.mouse.move(
          quickFindBounds.x + quickFindBounds.width / 2,
          quickFindBounds.y + quickFindBounds.height / 2,
          { steps: 8 },
        );
        await tooltip.waitFor({ state: 'hidden' });
        assert.equal(await quickFind.getAttribute('aria-describedby'), null);
        await more.focus();
        await tooltip.filter({ hasText: 'More page options' }).waitFor();
        await page.keyboard.press('Escape');
        await tooltip.waitFor({ state: 'hidden' });
        assert(
          await more.evaluate((button) => button === document.activeElement),
        );
      }
      const task = page.getByRole('button', {
        name: 'Task: Review task details',
        exact: true,
      });
      await task.click({ button: 'right' });
      const when = page.getByRole('menuitem', { name: 'When…', exact: true });
      if (!baseline) {
        const corners = await when.evaluate((item) => {
          const menu = getComputedStyle(item.closest('[role="menu"]')!);
          return {
            inset: parseFloat(menu.paddingLeft),
            outerRadius: parseFloat(menu.borderTopLeftRadius),
            innerRadius: parseFloat(getComputedStyle(item).borderTopLeftRadius),
          };
        });
        assert.equal(corners.outerRadius, corners.innerRadius + corners.inset);
      }
      await when.click();
      const schedule = page.getByRole('dialog', {
        name: 'Schedule Review task details',
        exact: true,
      });
      await schedule.waitFor();
      assert.equal(
        await schedule.getAttribute('data-slot'),
        width <= 760 ? 'sheet-content' : 'popover-content',
      );
      const overlay =
        width <= 760
          ? await appearance(page.locator('[data-slot="sheet-overlay"]'))
          : null;
      await page.keyboard.press('Tab');
      assert(
        await schedule.evaluate((element) =>
          element.contains(document.activeElement),
        ),
      );
      await page.keyboard.press('Escape');
      await schedule.waitFor({ state: 'hidden' });
      await page.waitForFunction(() =>
        document.activeElement?.matches(
          '.workspace-content h1, [data-task-main], [data-slot="context-menu-trigger"]',
        ),
      );
      await task.press('Enter');
      const composer = page.locator('[data-composer-surface]');
      await composer.waitFor();
      await page.waitForTimeout(300);
      const editor = await appearance(composer);
      assert.equal(
        await page
          .getByRole('textbox', { name: 'Task name', exact: true })
          .evaluate((element) => element === document.activeElement),
        true,
      );
      await page.screenshot({
        path: `${output}/${width}-${theme}-editor.png`,
        animations: 'disabled',
      });
      await page.keyboard.press('Escape');
      await page.goto(base + '/logbook');
      const check = page.getByRole('checkbox', {
        name: 'Reopen task: Completed task',
        exact: true,
      });
      await check.waitFor();
      const completion = await appearance(check);
      await check.hover();
      await page.waitForTimeout(180);
      const completionHover = await appearance(check);
      await page.mouse.down();
      await page.waitForTimeout(180);
      const completionActive = await appearance(check);
      await page.mouse.move(0, 0);
      await page.mouse.up();
      await page.emulateMedia({ forcedColors: 'active' });
      await page.waitForTimeout(180);
      const completionForced = await appearance(check);
      assert.notEqual(completionForced.background, completion.background);
      await page.emulateMedia({ forcedColors: 'none' });
      const projectBlue = await page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue(
          '--project-blue',
        ),
      );
      await page.evaluate(() =>
        document.documentElement.style.setProperty(
          '--logbook-completion',
          'rgb(100, 80, 200)',
        ),
      );
      await page.mouse.move(0, 0);
      await page.waitForTimeout(180);
      assert.equal((await appearance(check)).background, 'rgb(100, 80, 200)');
      assert.equal(
        await page.evaluate(() =>
          getComputedStyle(document.documentElement).getPropertyValue(
            '--project-blue',
          ),
        ),
        projectBlue,
      );
      await page.evaluate(() =>
        document.documentElement.style.removeProperty('--logbook-completion'),
      );
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
      );
      assert.deepEqual(errors, []);
      await writeFile(
        `${output}/${width}-${theme}.json`,
        JSON.stringify(
          {
            loadingTitle,
            loadedTitle,
            loadingRow,
            loadedRow,
            overlay,
            editor,
            completion,
            completionHover,
            completionActive,
            completionForced,
          },
          null,
          2,
        ),
      );
      console.log(
        `PASS shared styles ${width}px ${theme}: loading alignment, responsive navigation/schedule, keyboard focus, editor, Logbook states`,
      );
      await context.close();
    }
  }
} finally {
  await browser.close();
}
