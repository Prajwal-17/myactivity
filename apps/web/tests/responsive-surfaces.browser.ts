import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});
const stamp = '2026-10-07T09:00:00Z';
try {
  for (const width of process.env.RESPONSIVE_SHORT === '1'
    ? [360, 1024]
    : [280, 320, 375, 760, 768, 1024, 1440]) {
    const height = process.env.RESPONSIVE_SHORT === '1' ? 480 : 800;
    const context = await browser.newContext({
      viewport: { width, height },
      hasTouch: width <= 760,
      serviceWorkers: 'block',
    });
    const page = await context.newPage();
    await page.route('**/api/**', (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path === '/api/sync')
        return route.fulfill({
          json: new URL(route.request().url()).searchParams.has('since')
            ? {
                cursor: 1,
                tasks: [],
                projects: [],
                deletedTaskIds: [],
                deletedProjectIds: [],
                hasAttachments: {},
              }
            : {
                tasks: [
                  {
                    id: 'task',
                    title:
                      'A longer task title that should remain readable on small screens',
                    notes: '',
                    projectId: 'project',
                    parentId: null,
                    date: '2026-10-07',
                    time: '09:30',
                    completedAt: null,
                    position: 0,
                    createdAt: stamp,
                    updatedAt: stamp,
                  },
                ],
                projects: [
                  {
                    id: 'project',
                    name: 'A project with a longer name',
                    color: 'blue',
                    position: 0,
                    archived: false,
                    createdAt: stamp,
                    updatedAt: stamp,
                  },
                ],
                notes: [],
                cursor: 1,
              },
        });
      return route.fulfill({
        json:
          path === '/api/me'
            ? { user: { id: 'responsive', email: 'test@example.test' } }
            : path === '/api/projects'
              ? {
                  projects: [
                    {
                      id: 'project',
                      name: 'A project with a longer name',
                      color: 'blue',
                      position: 0,
                      archived: false,
                      createdAt: stamp,
                      updatedAt: stamp,
                    },
                  ],
                }
              : path.endsWith('/attachments')
                ? { attachments: [] }
                : {
                    tasks: [
                      {
                        id: 'task',
                        title:
                          'A longer task title that should remain readable on small screens',
                        notes: '',
                        projectId: 'project',
                        parentId: null,
                        date: '2026-10-07',
                        time: '09:30',
                        completedAt: null,
                        position: 0,
                        createdAt: stamp,
                        updatedAt: stamp,
                      },
                    ],
                  },
      });
    });
    for (const route of [
      '/today',
      '/inbox',
      '/projects/project',
      '/week?date=2026-10-07',
      '/calendar?view=day&date=2026-10-07',
      '/calendar?view=week&date=2026-10-07',
      '/calendar?view=month&date=2026-10-07',
      '/calendar?view=agenda&date=2026-10-07',
      '/projects',
      '/account',
    ]) {
      await page.goto(process.env.BROWSER_BASE_URL + route, {
        waitUntil: 'networkidle',
      });
      await page.locator('main').first().waitFor();
      const overflow = await page.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        width: document.documentElement.clientWidth,
      }));
      assert(
        overflow.scroll <= overflow.width,
        `${width}px ${route}: page overflows ${JSON.stringify(overflow)}`,
      );
      const collisions = await page
        .locator('[data-view-toolbar]')
        .evaluateAll((toolbars) =>
          toolbars.flatMap((toolbar) => {
            const buttons = [...toolbar.querySelectorAll('button')].filter(
              (button) => button.getClientRects().length > 0,
            );
            return buttons.flatMap((button, i) =>
              buttons.slice(i + 1).flatMap((other) => {
                const a = button.getBoundingClientRect();
                const b = other.getBoundingClientRect();
                return Math.min(a.right, b.right) - Math.max(a.left, b.left) >
                  1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
                  ? [
                      `${button.getAttribute('aria-label')} / ${other.getAttribute('aria-label')}`,
                    ]
                  : [];
              }),
            );
          }),
        );
      assert.deepEqual(
        collisions,
        [],
        `${width}px ${route}: toolbar controls overlap`,
      );
      if (width <= 760) {
        const nav = page.getByRole('navigation', {
          name: /Mobile( planner)? navigation/,
        });
        const buttons = nav.getByRole('link');
        for (let i = 0; i < (await buttons.count()); i++) {
          const rect = await buttons.nth(i).boundingBox();
          assert(
            rect &&
              rect.x >= 0 &&
              rect.x + rect.width <= width + 1 &&
              rect.width >= 44,
            `${width}px ${route}: navigation control out of bounds or too narrow`,
          );
        }
      }
    }
    await page.goto(process.env.BROWSER_BASE_URL + '/today', {
      waitUntil: 'networkidle',
    });
    await page.getByRole('button', { name: 'More page options' }).click();
    const menu = page.getByRole('menu', { name: 'Page options' });
    const menuBounds = await menu.boundingBox();
    assert(
      menuBounds &&
        menuBounds.x >= 0 &&
        menuBounds.x + menuBounds.width <= width + 1,
      `${width}px: page options menu outside viewport`,
    );
    await page.keyboard.press('Escape');
    await menu.waitFor({ state: 'detached' });
    await page.keyboard.press('Alt+n');
    const dialog = page.getByRole('dialog', { name: 'New task' });
    await dialog.waitFor();
    const bounds = await dialog.boundingBox();
    const saveButton = dialog.getByRole('button', { name: 'Create task' });
    await saveButton.scrollIntoViewIfNeeded();
    const save = await saveButton.boundingBox();
    assert(
      bounds &&
        save &&
        bounds.x >= 0 &&
        bounds.x + bounds.width <= width + 1 &&
        save.x >= 0 &&
        save.x + save.width <= width + 1 &&
        save.y >= 0 &&
        save.y + save.height <= height + 1,
      `${width}px: task editor or save control outside viewport`,
    );
    await context.close();
  }
} finally {
  await browser.close();
}
