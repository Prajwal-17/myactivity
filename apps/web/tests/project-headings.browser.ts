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
  for (const width of [1280, 390]) {
    const mobile = width < 760;
    const page = await browser.newPage({
      viewport: { width, height: 840 },
      isMobile: mobile,
      hasTouch: mobile,
      reducedMotion: 'reduce',
    });
    observeWorkspace(page);
    await page.goto(base + '/sign-in');
    await page
      .getByLabel('Local workspace email')
      .fill(`headings-${crypto.randomUUID()}@example.test`);
    await page.getByRole('button', { name: 'Open local workspace' }).click();
    await page.waitForURL('**/today');

    const projectId = crypto.randomUUID();
    const taskId = crypto.randomUUID();
    const headers = { Origin: base };
    const projectUrl = base + '/api/projects';
    const project = await page.request.post(projectUrl, {
      headers,
      data: { id: projectId, name: 'Launch plan', color: 'blue' },
    });
    assert.equal(project.status(), 201, await project.text());
    const task = await page.request.post(base + '/api/tasks', {
      headers,
      data: {
        id: taskId,
        title: 'Review agenda',
        notes: '',
        projectId,
        parentId: null,
        date: '2026-12-07',
        time: '09:30',
        completedAt: null,
        position: 0,
      },
    });
    assert.equal(task.status(), 201, await task.text());

    await page.goto(base + '/projects/' + projectId);
    const more = page.getByRole('button', {
      name: 'More page options',
      exact: true,
    });
    const addHeading = page.getByRole('menuitem', {
      name: 'Add heading',
      exact: true,
    });
    const draft = page.getByRole('textbox', {
      name: 'Heading name',
      exact: true,
    });
    const row = page.getByRole('button', {
      name: 'Task: Review agenda',
      exact: true,
    });

    await more.click();
    await addHeading.click();
    await draft.and(page.locator(':focus')).waitFor();
    await draft.press('Escape');
    await draft.waitFor({ state: 'hidden' });
    await more.and(page.locator(':focus')).waitFor();

    await more.click();
    await addHeading.click();
    const created = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'projectUpdate' && call.params.id === projectId,
    );
    await draft.fill('Planning');
    await draft.press('Escape');
    assert.equal((await created).status, 200);
    const section = page.getByRole('region', { name: 'Planning', exact: true });
    await section.waitFor();
    const { project: savedProject } = await (
      await page.request.get(projectUrl + '/' + projectId)
    ).json();
    const headingId = savedProject.headings[0].id;
    assert.equal(
      await section
        .getByRole('button', { name: 'Task: Review agenda' })
        .count(),
      0,
    );

    const assigned = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'taskUpdate' &&
        call.params.id === taskId &&
        call.body?.headingId === headingId,
    );
    if (mobile) {
      await row.press('Enter');
      await page
        .getByRole('button', { name: 'Move task', exact: true })
        .click();
      await page
        .getByRole('option', { name: 'Planning in Launch plan', exact: true })
        .click();
      await page
        .getByRole('textbox', { name: 'Task name', exact: true })
        .press('Enter');
    } else {
      const rowBox = (await row.boundingBox())!;
      const headingBox = (await section
        .getByRole('textbox', { name: 'Rename Planning' })
        .boundingBox())!;
      const x = rowBox.x + rowBox.width / 2;
      const y = rowBox.y + rowBox.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 10, y + 3, { steps: 4 });
      await page.mouse.move(
        headingBox.x + headingBox.width / 2,
        headingBox.y + headingBox.height / 2,
        { steps: 12 },
      );
      await page.mouse.up();
    }
    assert.equal((await assigned).status, 200);
    await section
      .getByRole('button', { name: 'Task: Review agenda' })
      .waitFor();

    const renamed = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'projectUpdate' && call.params.id === projectId,
    );
    const title = section.getByRole('textbox', { name: 'Rename Planning' });
    await title.fill('Preparation');
    assert.equal((await renamed).status, 200);
    const renamedSection = page.getByRole('region', {
      name: 'Preparation',
      exact: true,
    });
    await renamedSection
      .getByRole('textbox')
      .and(page.locator(':focus'))
      .waitFor();
    await page.reload();
    await renamedSection
      .getByRole('button', { name: 'Task: Review agenda' })
      .waitFor();

    const removed = waitForWorkspaceResult(
      page,
      (call) =>
        call.operation === 'projectUpdate' && call.params.id === projectId,
    );
    await renamedSection
      .getByRole('button', { name: 'Options for heading Preparation' })
      .click();
    await page.getByRole('menuitem', { name: 'Delete heading' }).click();
    assert.equal((await removed).status, 200);
    await renamedSection.waitFor({ state: 'hidden' });
    await row.waitFor();
    const taskUrl = base + '/api/tasks/' + taskId;
    const { task: retained } = await (await page.request.get(taskUrl)).json();
    assert.equal(retained.projectId, projectId);
    assert.equal(retained.headingId, null);
    assert.equal(retained.date, '2026-12-07');
    assert.equal(retained.time, '09:30');

    const invalid = await page.request.patch(taskUrl, {
      headers,
      data: { headingId },
    });
    assert.equal(invalid.status(), 400, await invalid.text());
    console.log(
      `PASS project headings ${width}px: create, assign task, rename, reload, delete heading and retain task`,
    );
    await page.context().close();
  }
} finally {
  await browser.close();
}
