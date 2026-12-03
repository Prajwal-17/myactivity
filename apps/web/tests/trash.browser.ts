import assert from 'node:assert/strict';
import { workspaceCallSchema } from '@myactivity/shared/api/workspace-protocol';
import { chromium, type Page } from 'playwright';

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
    const account = `trash-${width}-${Date.now()}@example.test`;
    await page.goto(base + '/sign-in');
    await page.getByLabel('Local workspace email').fill(account);
    await page.getByRole('button', { name: 'Open local workspace' }).click();
    await page.waitForURL('**/today');

    const keep = 'Recover my task';
    const purge = 'Permanently delete my task';
    for (const [id, title] of [
      [crypto.randomUUID(), keep],
      [crypto.randomUUID(), purge],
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

    for (const title of [keep, purge]) {
      await taskButton(title).click();
      await titleField.fill('Unsaved edit');
      if (title === keep) await taskButton(purge).focus();
      await activateDelete('Delete task');
      await page
        .getByRole('form', { name: 'Task details' })
        .waitFor({ state: 'hidden' });
      await taskButton(title).waitFor({ state: 'hidden' });
      await page
        .getByRole('button', { name: 'Delete task', exact: true })
        .waitFor({ state: 'hidden' });
      assert.equal(await taskButton('Unsaved edit').count(), 0);
    }
    await page.goto(base + '/trash');
    const selected = page.getByRole('button', {
      name: 'Select deleted task: ' + keep,
    });
    await selected.click();
    assert.equal(await selected.getAttribute('aria-pressed'), 'true');
    const move = page.getByRole('button', { name: 'Move task', exact: true });
    assert.equal(await move.textContent(), '');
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
    await page
      .getByRole('button', { name: 'Empty Trash', exact: true })
      .click();
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Empty Trash', exact: true })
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
    'Trash selection, Move to Inbox, Empty Trash confirmation, and reload passed at desktop and phone widths.',
  );
} finally {
  await browser.close();
}
