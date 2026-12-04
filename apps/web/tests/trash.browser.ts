import assert from 'node:assert/strict';
import { workspaceCallSchema } from '@myactivity/shared/api/workspace-protocol';
import { chromium, type Page } from 'playwright';
import {
  observeWorkspace,
  waitForWorkspaceResult,
} from './workspace-browser.ts';

async function assertEmptyTrash(page: Page, status = 'No tasks in Trash.') {
  const content = page.locator('[aria-label="Trash tasks"]');
  await content.locator('output.sr-only').filter({ hasText: status }).waitFor();
  await content.locator('svg.size-20').waitFor();
  assert.equal(await content.getByRole('button', { name: 'Retry' }).count(), 0);
  await page
    .getByRole('button', { name: 'Empty Trash' })
    .waitFor({ state: 'hidden' });
}

const base = process.env.BROWSER_BASE_URL || 'http://localhost:5173';
assert(['localhost', '127.0.0.1'].includes(new URL(base).hostname));
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});
try {
  for (const width of [1440, 390]) {
    const context = await browser.newContext({
      viewport: { width, height: width === 390 ? 844 : 900 },
      colorScheme: width === 390 ? 'dark' : 'light',
      isMobile: width === 390,
      hasTouch: width === 390,
    });
    const page = await context.newPage();
    observeWorkspace(page);
    const account = `trash-${width}-${Date.now()}@example.test`;
    await page.goto(base + '/sign-in');
    await page.getByLabel('Local workspace email').fill(account);
    await page.getByRole('button', { name: 'Open local workspace' }).click();
    await page.waitForURL('**/today');

    const keep = 'Recover my task';
    const purge = 'Permanently delete my edited task';
    const direct = 'Delete without sending to Trash';
    const alsoDirect = 'Also delete without sending to Trash';
    const directId = crypto.randomUUID();
    const alsoDirectId = crypto.randomUUID();
    for (const [id, title] of [
      [crypto.randomUUID(), keep],
      [crypto.randomUUID(), 'Permanently delete my task'],
      [directId, direct],
      [alsoDirectId, alsoDirect],
    ]) {
      const response = await page.request.post(base + '/api/tasks', {
        headers: { Origin: base },
        data: {
          id,
          title,
          notes: 'Saved notes',
          projectId: null,
          parentId: null,
          date: '2026-12-03',
          time: '18:00',
          completedAt: null,
          position: 0,
        },
      });
      assert.equal(response.status(), 201);
    }
    await page.goto(base + '/all-tasks');
    const taskButton = (title: string) =>
      page.getByRole('button', { name: 'Task: ' + title, exact: true });
    const activateDelete = async (name: string) => {
      const button = page.getByRole('button', { name, exact: true });
      if (width === 390) await button.tap();
      else await button.click();
    };
    await taskButton(keep).waitFor();
    await page.getByRole('button', { name: 'Add task', exact: true }).click();
    const titleField = page.getByRole('textbox', { name: 'Task name' });
    await titleField.fill('Discarded draft');
    await activateDelete('Delete draft');
    await page
      .getByRole('form', { name: 'New task' })
      .waitFor({ state: 'hidden' });
    assert.equal(await taskButton('Discarded draft').count(), 0);

    await taskButton(keep).focus();
    await taskButton(keep).and(page.locator(':focus')).waitFor();
    assert.equal(await titleField.count(), 0);
    const trashed = waitForWorkspaceResult(
      page,
      (call) => call.operation === 'taskDelete',
    );
    await page.keyboard.press('Delete');
    assert.equal((await trashed).status, 200);
    await taskButton(keep).waitFor({ state: 'hidden' });

    await taskButton('Permanently delete my task').press('Enter');
    const edited = waitForWorkspaceResult(
      page,
      (call) => call.operation === 'taskUpdate' && call.body?.title === purge,
    );
    await titleField.fill(purge);
    assert.equal((await edited).status, 200);
    await activateDelete('Delete task');
    await taskButton(purge).waitFor({ state: 'hidden' });

    const confirmation = page.getByRole('alertdialog', {
      name: 'Delete permanently?',
    });
    await taskButton(direct).focus();
    await page.keyboard.press('Shift+Delete');
    await confirmation
      .getByRole('button', { name: 'Keep', exact: true })
      .click();
    await taskButton(direct).and(page.locator(':focus')).waitFor();
    await taskButton(direct).click({ modifiers: ['Control'] });
    await taskButton(alsoDirect).click();
    await page.keyboard.press('Shift+Delete');
    await confirmation.getByText(/the 2 selected tasks/).waitFor();
    const purged = waitForWorkspaceResult(
      page,
      (call) => call.operation === 'taskPurge',
    );
    await confirmation
      .getByRole('button', { name: 'Delete permanently', exact: true })
      .click();
    assert.deepEqual((await purged).call.body, {
      source: 'workspace',
      ids: [directId, alsoDirectId],
    });
    await taskButton(direct).waitFor({ state: 'hidden' });
    await taskButton(alsoDirect).waitFor({ state: 'hidden' });
    await confirmation.waitFor({ state: 'hidden' });
    await page.goto(base + '/trash');
    const selected = page.getByRole('button', {
      name: 'Select deleted task: ' + keep,
    });
    await selected.click();
    assert.equal(await selected.getAttribute('aria-pressed'), 'true');
    assert.equal(
      await page
        .getByRole('button', { name: 'Select deleted task: ' + direct })
        .count(),
      0,
    );
    const move = page.getByRole('button', { name: 'Move task', exact: true });
    assert.equal(await move.textContent(), width === 390 ? '' : 'Move');
    await move.locator('svg').waitFor();
    await move.click();
    await page
      .getByRole('combobox', { name: 'Search destinations' })
      .fill('inbox');
    await page.getByRole('option', { name: 'Inbox', exact: true }).click();
    await selected.waitFor({ state: 'hidden' });
    await page
      .getByRole('dialog', { name: 'Move from Trash' })
      .waitFor({ state: 'hidden' });

    await page
      .getByRole('button', { name: 'Empty Trash', exact: true })
      .click();
    await page.getByRole('button', { name: 'Keep tasks' }).click();
    await page
      .getByRole('button', { name: 'Select deleted task: ' + purge })
      .waitFor();
    const deletedTask = page.getByRole('button', {
      name: 'Select deleted task: ' + purge,
    });
    await deletedTask.click();
    await page.keyboard.press('Shift+Delete');
    await confirmation
      .getByRole('button', { name: 'Delete permanently', exact: true })
      .click();
    await assertEmptyTrash(page);
    await page.reload();
    await assertEmptyTrash(page);
    if (width === 1440) {
      let failTrashRead = true;
      await page.routeWebSocket('**/api/workspace/socket?*', (socket) => {
        const server = socket.connectToServer();
        socket.onMessage((message) => {
          const call =
            message === 'ping'
              ? null
              : workspaceCallSchema.safeParse(JSON.parse(String(message)));
          if (
            failTrashRead &&
            call?.success &&
            call.data.operation === 'taskList' &&
            call.data.params.view === 'trash'
          ) {
            socket.send(
              JSON.stringify({
                type: 'result',
                requestId: call.data.requestId,
                status: 500,
                data: { error: 'Test Trash load failure' },
              }),
            );
          } else server.send(message);
        });
      });
      await page.reload();
      await assertEmptyTrash(page, 'Trash is unavailable.');
      failTrashRead = false;
      await page.reload();
      await assertEmptyTrash(page);
    }
    await page.goto(base + '/inbox');
    await page
      .getByRole('button', { name: 'Task: ' + keep, exact: true })
      .waitFor();
    assert.equal(
      await page
        .getByRole('button', { name: 'Task: ' + purge, exact: true })
        .count(),
      0,
    );
    await context.close();
  }
  console.log(
    'Focused Delete, confirmed Shift+Delete, bulk selection, Trash recovery, and reload passed at desktop and phone widths.',
  );
} finally {
  await browser.close();
}
