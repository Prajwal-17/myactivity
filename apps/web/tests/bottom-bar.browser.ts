import assert from 'node:assert/strict';
import { dayKey, shiftDay } from '@myactivity/shared/domain/dates';
import { chromium, type Page } from 'playwright';

const base = process.env.BROWSER_BASE_URL || 'http://localhost:5173';
assert(['localhost', '127.0.0.1'].includes(new URL(base).hostname));
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});

async function seed(page: Page) {
  const headers = { Origin: base };
  const projectId = crypto.randomUUID();
  const project = await page.request.post(base + '/api/projects', {
    headers,
    data: { id: projectId, name: 'Bar project', color: 'blue' },
  });
  assert.equal(project.status(), 201, await project.text());

  const today = dayKey();
  const tasks = [
    { title: 'Undated task' },
    { title: 'Someday task', undatedList: 'someday' },
    { title: 'Anytime task', undatedList: 'anytime' },
    { title: 'Today task', date: today },
    { title: 'Check without selecting', date: today },
    { title: 'Upcoming task', date: shiftDay(today, 1) },
    { title: 'Project task', projectId },
    { title: 'Finished task', completedAt: new Date().toISOString() },
    { title: 'Deleted task' },
  ];
  for (const [index, task] of tasks.entries()) {
    const id = crypto.randomUUID();
    const result = await page.request.post(base + '/api/tasks', {
      headers,
      data: {
        id,
        notes: '',
        projectId: null,
        parentId: null,
        date: null,
        time: null,
        completedAt: null,
        position: index * 1024,
        ...task,
      },
    });
    assert.equal(result.status(), 201, await result.text());
    if (task.title === 'Deleted task') {
      const deleted = await page.request.delete(base + '/api/tasks/' + id, {
        headers,
      });
      assert(deleted.ok(), await deleted.text());
    }
  }
  return projectId;
}

try {
  for (const width of [1280, 390]) {
    const phone = width < 760;
    const context = await browser.newContext({
      viewport: { width, height: 840 },
      isMobile: phone,
      hasTouch: phone,
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    await page.goto(base + '/sign-in');
    await page
      .getByLabel('Local workspace email')
      .fill(`bottom-bar-${crypto.randomUUID()}@example.test`);
    await page.getByRole('button', { name: 'Open local workspace' }).click();
    await page.waitForURL('**/today');
    const projectId = await seed(page);
    await page.reload();

    const desktop = page.getByRole('region', { name: 'Workspace actions' });
    const mobile = page.getByRole('navigation', { name: 'Mobile navigation' });
    const normalBar = phone ? mobile : desktop;
    const selected = page.getByRole('region', { name: 'Selection actions' });
    const button = (name: string) =>
      normalBar.getByRole('button', { name, exact: true });
    const task = (title: string) =>
      page.getByRole('button', {
        name: 'Task: ' + title,
        exact: true,
      });
    const input = page.getByRole('textbox', { name: 'Task name', exact: true });
    const tap = async (locator: ReturnType<typeof button>) => {
      if (phone) await locator.tap();
      else await locator.click();
    };
    async function navigateList(name: string, path: string) {
      if (!phone) {
        await page
          .getByRole('navigation', { name: 'Task lists' })
          .getByRole('button', { name, exact: true })
          .click();
      } else if (name === 'Today' || name === 'Upcoming') {
        await tap(button(name));
      } else {
        await tap(button('Lists'));
        await tap(
          page
            .getByRole('menu', { name: 'Lists', exact: true })
            .getByRole('menuitem', { name, exact: true }),
        );
      }
      await page.waitForURL('**/' + path);
      await page
        .getByRole('heading', { level: 1, name, exact: true })
        .waitFor();
    }

    const completion = page.getByRole('checkbox', {
      name: 'Complete task: Check without selecting',
    });
    await completion.waitFor();
    const deleteAppearances = await normalBar.evaluateHandle((bar) => {
      const seen: Element[] = [];
      const observer = new MutationObserver((records) => {
        for (const record of records) {
          for (const node of record.addedNodes) {
            if (
              node instanceof Element &&
              node.matches('[data-task-delete-trigger]')
            )
              seen.push(node);
          }
          if (record.attributeName === 'data-task-delete-trigger')
            seen.push(record.target as Element);
        }
      });
      observer.observe(bar, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['data-task-delete-trigger'],
      });
      return { seen, observer };
    });
    await tap(completion);
    await task('Check without selecting').waitFor({ state: 'detached' });
    assert.equal(
      await deleteAppearances.evaluate(({ seen, observer }) => {
        observer.disconnect();
        return seen.length;
      }),
      0,
      'Completing a task must never show Delete in the navigation',
    );

    for (const [path, name, title] of [
      ['inbox', 'Inbox', 'Undated task'],
      ['today', 'Today', 'Today task'],
      ['week', 'Upcoming', 'Upcoming task'],
      ['anytime', 'Anytime', 'Anytime task'],
      ['someday', 'Someday', 'Someday task'],
      ['all-tasks', 'All tasks', 'Today task'],
      ['logbook', 'Logbook', 'Finished task'],
      ['projects/' + projectId, 'Bar project', 'Project task'],
    ]) {
      if (name === 'Bar project') {
        if (phone) {
          await tap(button('Projects'));
          await tap(page.getByRole('menuitem', { name, exact: true }));
        } else {
          await page
            .getByRole('navigation', { name: 'Projects' })
            .getByRole('button', { name: /^Bar project/ })
            .click();
        }
        await page.waitForURL('**/' + path);
      } else await navigateList(name, path);

      await normalBar.waitFor();
      assert.equal(await button('Move task').count(), 0);
      assert.equal(await button('Delete task').count(), 0);
      await page
        .getByRole('button', { name: 'Add task', exact: true })
        .waitFor();
      if (name === 'Today' && !phone) {
        const bounds = await task(title).boundingBox();
        assert(bounds);
        await page.mouse.move(
          bounds.x + bounds.width / 2,
          bounds.y + bounds.height / 2,
        );
        await page.mouse.down();
        try {
          await task(title).and(page.locator(':focus')).waitFor();
          assert.equal(await button('Delete task').count(), 0);
          await button('Quick Find').waitFor();
        } finally {
          await page.mouse.up();
        }
      } else if (name === 'Today') await tap(task(title));
      else await task(title).press('Enter');
      await input.waitFor();
      await button('Delete task').waitFor();
      await button(phone ? 'More task options' : 'More page options').waitFor();
      await tap(button('Move task'));
      const move = page.getByRole('dialog', { name: 'Move task', exact: true });
      await move
        .getByRole('option', { name: 'Someday', exact: true })
        .waitFor();
      await page.keyboard.press('Escape');
      await move.waitFor({ state: 'hidden' });
      await tap(
        name === 'Bar project'
          ? page.getByRole('textbox', { name: 'Project name', exact: true })
          : page.getByRole('heading', { level: 1, name, exact: true }),
      );
      await input.waitFor({ state: 'hidden' });
      await button('Move task').waitFor({ state: 'hidden' });

      await tap(
        page.getByRole('button', { name: 'More page options', exact: true }),
      );
      await tap(
        page.getByRole('menuitem', { name: 'Select tasks', exact: true }),
      );
      await selected.waitFor();
      await normalBar.waitFor({ state: 'hidden' });
      const moveSelected = selected.getByRole('button', {
        name: 'Move selected tasks',
        exact: true,
      });
      assert.equal(await moveSelected.isDisabled(), true);
      await tap(
        page.getByRole('checkbox', {
          name: 'Select task: ' + title,
          exact: true,
        }),
      );
      if (!phone && name === 'Today') {
        await page.setViewportSize({ width: 760, height: 840 });
        await page.waitForFunction(() => {
          const bar = document.querySelector('[data-task-selection-actions]');
          return (bar?.getBoundingClientRect().height ?? 0) >= 62;
        });
        assert((await moveSelected.boundingBox())!.height >= 44);
        await page.setViewportSize({ width, height: 840 });
      }
      await tap(moveSelected);
      const destinations = page.getByRole('dialog', {
        name: 'Move task',
        exact: true,
      });
      await destinations.waitFor();
      assert.deepEqual(
        await destinations.getByRole('option').allTextContents(),
        ['Anytime', 'Someday', 'Inbox', 'Bar project'],
      );
      await page.keyboard.press('Escape');
      await destinations.waitFor({ state: 'hidden' });
      if (name === 'Today') {
        await page.goBack();
        await page.waitForURL('**/inbox');
        await normalBar.waitFor();
        await page.goForward();
        await page.waitForURL('**/today');
      } else {
        await tap(page.getByRole('button', { name: 'Done', exact: true }));
      }
      await selected.waitFor({ state: 'hidden' });
      await normalBar.waitFor();
    }

    await tap(page.getByRole('button', { name: 'Add task', exact: true }));
    await input.fill('Captured in project');
    await input.press('Enter');
    await task('Captured in project').waitFor();

    await navigateList('Today', 'today');
    await task('Today task').press('Enter');
    await button('Delete task').waitFor();
    await navigateList('Someday', 'someday');
    await input.waitFor({ state: 'hidden' });
    await button('Delete task').waitFor({ state: 'hidden' });
    await button('Move task').waitFor({ state: 'hidden' });

    const undated = [
      ['Inbox', 'inbox', 'Undated task'],
      ['Anytime', 'anytime', 'Anytime task'],
      ['Someday', 'someday', 'Someday task'],
    ] as const;
    for (const [name, path, title] of undated) {
      await navigateList(name, path);
      await task(title).waitFor();
      for (const [, , other] of undated)
        if (other !== title) assert.equal(await task(other).count(), 0);
      assert.equal(await task('Captured in project').count(), 0);
      assert.equal(await task('Project task').count(), 0);
    }
    await tap(page.getByRole('button', { name: 'Add task', exact: true }));
    await input.fill('Captured in Someday');
    await input.press('Enter');
    await task('Captured in Someday').waitFor();
    await task('Someday task').press('Enter');
    await tap(button('Delete task'));
    await task('Someday task').waitFor({ state: 'hidden' });
    await navigateList('Anytime', 'anytime');
    await task('Anytime task').waitFor();
    assert.equal(await task('Project task').count(), 0);
    assert.equal(await task('Captured in Someday').count(), 0);
    await task('Anytime task').press('Enter');
    await tap(button('Delete task'));
    await task('Anytime task').waitFor({ state: 'hidden' });
    await navigateList('Inbox', 'inbox');
    await task('Undated task').waitFor();

    await page.goto(base + '/projects/' + projectId);
    await task('Project task').waitFor();
    await task('Captured in project').press('Enter');
    await tap(button('Move task'));
    const projectMove = page.getByRole('dialog', {
      name: 'Move task',
      exact: true,
    });
    await tap(
      projectMove.getByRole('option', { name: 'Anytime', exact: true }),
    );
    await projectMove.waitFor({ state: 'hidden' });
    await input.press('Enter');
    await task('Captured in project').waitFor({ state: 'hidden' });
    await navigateList('Anytime', 'anytime');
    await task('Captured in project').waitFor();
    assert.equal(await task('Project task').count(), 0);

    await navigateList('Trash', 'trash');
    await page
      .getByRole('button', { name: 'Add task', exact: true })
      .waitFor({ state: 'hidden' });
    await page
      .getByRole('button', { name: 'Select deleted task: Anytime task' })
      .waitFor();
    await tap(
      page.getByRole('button', { name: 'Select deleted task: Someday task' }),
    );
    await tap(button('Move task'));
    const trashMove = page.getByRole('dialog', { name: 'Move from Trash' });
    await tap(trashMove.getByRole('option', { name: 'Someday', exact: true }));
    await button('Move task').waitFor({ state: 'hidden' });
    await navigateList('Someday', 'someday');
    await task('Someday task').waitFor();
    await task('Captured in Someday').waitFor();
    assert.equal(await task('Anytime task').count(), 0);
    await navigateList('Trash', 'trash');
    await tap(
      page.getByRole('button', { name: 'Select deleted task: Deleted task' }),
    );
    await tap(button('Move task'));
    await tap(trashMove.getByRole('option', { name: 'Inbox', exact: true }));
    await button('Move task').waitFor({ state: 'hidden' });

    for (const path of ['archived-projects', 'new-project', 'account']) {
      await page.goto(base + '/' + path);
      await normalBar.waitFor();
      assert.equal(
        await page
          .getByRole('button', { name: 'Add task', exact: true })
          .count(),
        0,
      );
      if (!phone) await button('Quick Find').waitFor();
      if (!phone && path === 'archived-projects') {
        const more = button('More page options');
        await more.hover();
        const bounds = await more.boundingBox();
        assert(bounds);
        assert.equal(bounds.width, bounds.height);
      }
    }
    if (phone) {
      assert.equal(
        await button('Profile').getAttribute('aria-current'),
        'page',
      );
      await tap(button('Today'));
    } else {
      await button('Quick Find').click();
      await page
        .getByRole('dialog', { name: 'Quick Find' })
        .getByRole('option')
        .filter({ hasText: /^Today$/ })
        .click();
    }
    await page.waitForURL('**/today');
    await normalBar.waitFor();
    console.log(
      `Bottom bar switched correctly across workspace pages at ${width}px.`,
    );
    await context.close();
  }
} finally {
  await browser.close();
}
