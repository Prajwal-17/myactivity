import assert from 'node:assert/strict';
import { chromium, type Locator } from 'playwright';
import { mockWorkspace, waitForWorkspaceResult } from './workspace-browser.ts';

const base = process.env.BROWSER_BASE_URL || 'http://localhost:5173';
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});
const stamp = '2026-10-09T10:00:00Z';
const task = (id: string, title: string, position: number) => ({
  id,
  title,
  position,
  notes: id === 'first' ? 'Check the latest draft.' : '',
  parentId: null,
  projectId: 'work',
  date: '2026-10-09',
  time: null,
  completedAt: null,
  createdAt: stamp,
  updatedAt: stamp,
});

async function bounds(locator: Locator) {
  const box = await locator.boundingBox();
  assert(box, 'Drag row must have bounds');
  return box;
}

async function checkLiftSize(
  surface: Locator,
  source: { width: number; height: number },
) {
  const lifted = await bounds(surface);
  assert.ok(
    Math.abs(lifted.width - source.width) < 1,
    'Lift keeps the row width',
  );
  assert.ok(
    Math.abs(lifted.height - source.height) < 1,
    'Lift keeps the row height',
  );
  return lifted;
}

try {
  for (const phone of [false, true]) {
    const context = await browser.newContext({
      viewport: { width: phone ? 390 : 1280, height: 850 },
      hasTouch: phone,
      isMobile: phone,
      reducedMotion: phone ? 'reduce' : 'no-preference',
      colorScheme: phone ? 'dark' : 'light',
      serviceWorkers: 'block',
    });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    async function waitForKeyboardPickup(announcement: string) {
      await page.getByText(announcement, { exact: true }).waitFor();
      // The keyboard sensor attaches its key listener on a deferred timer.
      await page.evaluate(
        () =>
          new Promise<void>((resolve) => {
            requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
          }),
      );
    }
    await page.addInitScript(
      (theme) => localStorage.setItem('myactivity-theme', theme),
      phone ? 'dark' : 'light',
    );
    await page.clock.setFixedTime(new Date(stamp));
    const tasks = [
      task('first', 'Write the brief', 0),
      task('second', 'Review the draft', 1024),
      task('third', 'Share the update', 2048),
      { ...task('child', 'Check sources', 0), parentId: 'first' },
    ];
    const writes: Array<{ id: string; body: Record<string, unknown> }> = [];
    await mockWorkspace(page, async (route) => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      if (request.method() === 'PATCH' && path.startsWith('/api/tasks/')) {
        const id = path.split('/').at(-1)!;
        const row = tasks.find((item) => item.id === id);
        const body = request.postDataJSON();
        writes.push({ id, body });
        return route.fulfill({ json: { task: Object.assign(row!, body) } });
      }
      const json =
        path === '/api/me'
          ? { user: { id: 'fixture', email: 'fixture@example.test' } }
          : path === '/api/projects'
            ? {
                projects: [
                  {
                    id: 'work',
                    name: 'Work',
                    color: 'blue',
                    position: 0,
                    createdAt: stamp,
                    updatedAt: stamp,
                  },
                ],
              }
            : path.endsWith('/attachments')
              ? { attachments: [] }
              : { tasks };
      await route.fulfill({ json });
    });
    await page.goto(base + '/today');
    const row = (id: string) => page.locator(`[data-task-id="${id}"]`);
    const first = row('first').locator('[data-task-main]');
    await first.waitFor();
    const disclosure = row('first').getByRole('button', {
      name: 'Expand task: Write the brief',
    });
    await page.getByRole('button', { name: 'Expand subtasks' }).click();
    const child = row('first').getByRole('button', {
      name: 'Subtask: Check sources',
      exact: true,
    });
    await child.waitFor();
    assert.equal(await child.getAttribute('aria-roledescription'), null);
    assert.equal(await child.getAttribute('aria-describedby'), null);
    const childBounds = await bounds(child);
    const childPoint = {
      x: childBounds.x + 40,
      y: childBounds.y + childBounds.height / 2,
    };
    const belowChild = { x: childPoint.x, y: childPoint.y + 55 };
    if (phone) {
      const touch = await context.newCDPSession(page);
      await touch.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [childPoint],
      });
      await page.waitForTimeout(350);
      await touch.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [belowChild],
      });
      assert.equal(await page.locator('.task-drag-surface').count(), 0);
      await touch.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      });
      await touch.detach();
    } else {
      await page.mouse.move(childPoint.x, childPoint.y);
      await page.mouse.down();
      await page.mouse.move(belowChild.x, belowChild.y, { steps: 10 });
      assert.equal(await page.locator('.task-drag-surface').count(), 0);
      await page.mouse.up();
    }
    assert.equal(
      writes.length,
      0,
      'Dragging an inline subtask must not change tasks',
    );
    await child.press('Space');
    await page.locator('[data-task-editor]').waitFor();
    assert.equal(await page.locator('.task-drag-surface').count(), 0);
    await page
      .getByRole('textbox', { name: 'Task name', exact: true })
      .press('Escape');
    await child.waitFor();
    const source = await bounds(first);
    const sourceRow = await bounds(row('first'));
    const target = await bounds(row('second').locator('[data-task-main]'));
    const surface = page.locator('.task-drag-surface');
    const gripOffset = phone ? 80 : source.width - 48;
    const sourcePoint = {
      x: source.x + gripOffset,
      y: source.y + source.height / 2,
    };
    const targetPoint = {
      x: target.x + gripOffset,
      y: target.y + target.height - 2,
    };
    const afterSecond = row('second').locator(
      '.task-insertion-marker[data-edge="after"]',
    );

    if (phone) {
      const touch = await context.newCDPSession(page);
      await touch.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [sourcePoint],
      });
      await surface.waitFor();
      await checkLiftSize(surface, sourceRow);
      await touch.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [targetPoint],
      });
      await afterSecond.waitFor();
      await checkLiftSize(surface, sourceRow);
      const saved = waitForWorkspaceResult(
        page,
        (call) => call.operation === 'taskUpdate' && call.params.id === 'first',
      );
      await touch.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      });
      await saved;
      await surface.waitFor({ state: 'hidden' });
      assert.equal(await page.locator('.task-drag-settling').count(), 0);
      assert.equal(writes.length, 1);
      assert.equal(await page.locator('[data-task-editor]').count(), 0);
    } else {
      await page.mouse.move(sourcePoint.x, sourcePoint.y);
      await page.mouse.down();
      await page.mouse.move(targetPoint.x, targetPoint.y, { steps: 10 });
      await afterSecond.waitFor();
      await surface.getByText('Write the brief', { exact: true }).waitFor();
      await surface.getByText('Work', { exact: true }).waitFor();
      assert.equal(
        await surface.locator('[data-task-indicator="description"]').count(),
        1,
      );
      assert.equal(await row('first').getAttribute('data-drag-source'), 'true');
      const lifted = await checkLiftSize(surface, sourceRow);
      assert.ok(
        Math.abs(lifted.x - sourceRow.x) < 1,
        'Lift follows the original grip',
      );
      assert.equal(
        await surface
          .locator('[data-task-id], [data-subtask-id], [id]')
          .count(),
        0,
      );
      assert.deepEqual(
        await bounds(row('second').locator('[data-task-main]')),
        target,
      );
      await page.keyboard.press('Escape');
      await page.mouse.up();
      await surface.waitFor({ state: 'hidden' });
      assert.equal(writes.length, 0);

      await first.focus();
      await page.keyboard.press('Space');
      await waitForKeyboardPickup('Picked up Write the brief.');
      await page.keyboard.press('Enter');
      await surface.waitFor({ state: 'hidden' });
      assert.equal(writes.length, 0, 'Dropping in place must not write');

      await page.keyboard.press('Space');
      await waitForKeyboardPickup('Picked up Write the brief.');
      await page.keyboard.press('ArrowDown');
      await afterSecond.waitFor();
      const saved = waitForWorkspaceResult(
        page,
        (call) => call.operation === 'taskUpdate' && call.params.id === 'first',
      );
      await page.keyboard.press('Enter');
      await saved;
      await surface.waitFor({ state: 'hidden' });
      assert.equal(writes.length, 1);
      assert.equal(
        await first.evaluate((button) => document.activeElement === button),
        true,
      );

      const reordered = await bounds(first);
      const upperRow = await bounds(row('second').locator('[data-task-main]'));
      await page.mouse.move(
        reordered.x + 80,
        reordered.y + reordered.height / 2,
      );
      await page.mouse.down();
      await page.mouse.move(upperRow.x + 110, upperRow.y + 2, { steps: 10 });
      await row('second')
        .locator('.task-insertion-marker[data-edge="before"]')
        .waitFor();
      const mouseSaved = waitForWorkspaceResult(
        page,
        (call) => call.operation === 'taskUpdate' && call.params.id === 'first',
      );
      const settling = page.locator('.task-drag-settling');
      await Promise.all([settling.waitFor(), page.mouse.up()]);
      await checkLiftSize(surface, sourceRow);
      await mouseSaved;
      await surface.waitFor({ state: 'hidden' });
      assert.ok(Math.abs((await bounds(first)).y - upperRow.y) < 1);

      const third = await bounds(row('third').locator('[data-task-main]'));
      const parent = await bounds(first);
      await page.mouse.move(third.x + 80, third.y + third.height / 2);
      await page.mouse.down();
      await page.mouse.move(parent.x + 80, parent.y + parent.height / 2, {
        steps: 10,
      });
      await row('first')
        .locator('.task-insertion-marker[data-edge="after"]')
        .waitFor();
      assert.equal(await page.locator('[data-drop-nest]').count(), 0);
      const nested = waitForWorkspaceResult(
        page,
        (call) => call.operation === 'taskUpdate' && call.params.id === 'third',
      );
      await page.mouse.up();
      await nested;
      await row('third').waitFor();
      assert.notEqual(writes.at(-1)?.body.parentId, 'first');
    }
    assert.deepEqual(
      await page
        .locator('[data-task-id]')
        .evaluateAll((rows) =>
          rows.map((el) => el.getAttribute('data-task-id')),
        ),
      phone ? ['second', 'first', 'third'] : ['first', 'third', 'second'],
    );
    if (!phone) {
      await page.reload();
      await disclosure.click();
      await row('first').locator('[data-subtask-id="child"]').waitFor();
      const expanded = await bounds(row('first'));
      await first.focus();
      await page.keyboard.press('Space');
      await waitForKeyboardPickup('Picked up Write the brief.');
      await surface.getByText('Check sources', { exact: true }).waitFor();
      await checkLiftSize(surface, expanded);
      await page.keyboard.press('Escape');
      await surface.waitFor({ state: 'hidden' });

      await first.press('Enter');
      const editor = page.locator('[data-task-editor]');
      const grip = editor.getByRole('button', {
        name: 'Reorder subtask: Check sources',
      });
      const composerRow = await bounds(
        editor.locator('[data-subtask-id="child"]'),
      );
      await grip.press('Space');
      await waitForKeyboardPickup('Picked up Check sources.');
      await checkLiftSize(surface, composerRow);
      await page.keyboard.press('Escape');
      await surface.waitFor({ state: 'hidden' });
      assert.equal(
        await editor.count(),
        1,
        'Cancelling a drag must keep the editor open',
      );
      assert.equal(
        await grip.evaluate((button) => document.activeElement === button),
        true,
      );
      assert.equal(writes.length, 3);
    }
    assert.deepEqual(errors, []);
    await context.close();
  }
  console.log(
    'PASS non-draggable inline subtasks, editor subtask reordering, row lift, touch reordering, keyboard focus, no-op and cancelled drops, and parent-only pointer reordering',
  );
} finally {
  await browser.close();
}
