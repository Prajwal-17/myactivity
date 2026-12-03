import assert from 'node:assert/strict';
import { chromium } from 'playwright';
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
  for (const width of [1440, 390]) {
    const mobile = width === 390;
    const context = await browser.newContext({
      viewport: { width, height: 844 },
      isMobile: mobile,
      hasTouch: mobile,
    });
    await context.addInitScript(
      (theme) => localStorage.setItem('myactivity-theme', theme),
      mobile ? 'dark' : 'light',
    );
    const page = await context.newPage();
    observeWorkspace(page);
    const path = '/archived-projects';
    const archiveHeading = page.getByRole('heading', {
      name: 'Archived projects',
      exact: true,
    });
    await page.goto(base + path);
    await page.waitForURL('**/sign-in?next=%2Farchived-projects');
    await page
      .getByLabel('Local workspace email')
      .fill(`archive-${width}-${Date.now()}@example.test`);
    await page.getByRole('button', { name: 'Open local workspace' }).click();
    await page.waitForURL('**' + path);
    await archiveHeading.waitFor();
    await page
      .locator('output.sr-only')
      .filter({ hasText: 'No archived projects' })
      .waitFor({ state: 'attached' });

    const archived = 'Site relaunch';
    const another = 'Spring planning';
    const active = 'Current work';
    const projectId = crypto.randomUUID();
    for (const [id, name, color, isArchived] of [
      [projectId, archived, 'violet', true],
      [crypto.randomUUID(), another, 'green', true],
      [crypto.randomUUID(), active, 'blue', false],
    ] as const) {
      const response = await page.request.post(base + '/api/projects', {
        headers: { Origin: base },
        data: { id, name, color, archived: isArchived },
      });
      assert.equal(response.status(), 201);
    }
    const task = 'Review home page';
    const response = await page.request.post(base + '/api/tasks', {
      headers: { Origin: base },
      data: {
        id: crypto.randomUUID(),
        title: task,
        projectId,
        parentId: null,
        notes: '',
        date: null,
        time: null,
        completedAt: null,
        position: 0,
      },
    });
    assert.equal(response.status(), 201);

    await page.goto(base + '/today');
    if (mobile) {
      await page.getByRole('button', { name: 'Projects', exact: true }).click();
      const menu = page.getByRole('menu', { name: 'Projects', exact: true });
      await menu.getByRole('menuitem', { name: active, exact: true }).waitFor();
      assert.equal(await menu.getByText(archived, { exact: true }).count(), 0);
      await menu.getByRole('menuitem', { name: 'Archived projects' }).click();
    } else {
      const sidebar = page.getByRole('navigation', {
        name: 'Projects',
        exact: true,
      });
      await sidebar
        .getByRole('button', { name: active, exact: true })
        .waitFor();
      assert.equal(
        await sidebar.getByText(archived, { exact: true }).count(),
        0,
      );
      const entry = page.getByRole('link', {
        name: 'Archived projects',
        exact: true,
      });
      await entry.click();
      await entry.and(page.locator('[aria-current=page]')).waitFor();
    }
    await page.waitForURL('**' + path);
    await archiveHeading.waitFor();
    assert.equal(await page.getByRole('dialog').count(), 0);

    const archive = page.getByRole('list', { name: 'Archived projects' });
    const project = archive.getByRole('link', { name: archived, exact: true });
    const otherProject = archive.getByRole('link', {
      name: another,
      exact: true,
    });
    await project.waitFor();
    await otherProject.waitFor();
    assert.equal(
      await project
        .locator('svg')
        .evaluate((icon) => getComputedStyle(icon).color),
      await otherProject
        .locator('svg')
        .evaluate((icon) => getComputedStyle(icon).color),
      'Archived projects with different saved colors share an accent',
    );
    await archive.getByText('1 task', { exact: true }).waitFor();
    assert.equal(await archive.getByText(active, { exact: true }).count(), 0);
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
    );
    await project.click();
    await page.waitForURL('**/projects/' + projectId);
    await page
      .getByRole('button', { name: 'Task: ' + task, exact: true })
      .waitFor();
    await page.goBack();
    await archiveHeading.waitFor();
    await page.reload();
    await project.waitFor();

    const result = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'projectUpdate' && call.params.id === projectId,
    );
    const restore = archive.getByRole('button', {
      name: 'Restore ' + archived,
    });
    await restore.press('Enter');
    await project.waitFor({ state: 'hidden' });
    await otherProject.and(page.locator(':focus')).waitFor();
    assert.equal((await result).status, 200);
    assert.equal(new URL(page.url()).pathname, path);
    await page.reload();
    await otherProject.waitFor();
    assert.equal(await project.count(), 0);
    if (mobile) {
      await page.getByRole('button', { name: 'Projects', exact: true }).click();
      await page
        .getByRole('menuitem', { name: archived, exact: true })
        .waitFor();
      await page.keyboard.press('Escape');
    } else {
      await page
        .getByRole('navigation', { name: 'Projects', exact: true })
        .getByRole('button', { name: archived, exact: true })
        .waitFor();
    }

    await archive
      .getByRole('button', { name: 'Restore ' + another })
      .press('Enter');
    await page
      .locator('output.sr-only')
      .filter({ hasText: 'No archived projects' })
      .waitFor({ state: 'attached' });
    await archiveHeading.and(page.locator(':focus')).waitFor();
    await context.close();
  }
  console.log(
    'Archive navigation, deep links, project details, and restore passed at desktop and phone widths.',
  );
} finally {
  await browser.close();
}
