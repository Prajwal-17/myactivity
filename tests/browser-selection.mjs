import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { login, base } from './auth.mjs';
import { monday } from '../lib/tasks.ts';
const cookie = await login(),
  week = monday(),
  prefix = 'Selection ' + crypto.randomUUID().slice(0, 6);
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
  args: ['--no-sandbox'],
});
const context = await browser.newContext({
  viewport: { width: 1280, height: 1000 },
  hasTouch: true,
});
await context.addCookies([
  {
    name: 'better-auth.session_token',
    value: cookie.split('=').slice(1).join('='),
    url: base,
  },
]);
const page = await context.newPage(),
  errors = [],
  created = [];
page.on('pageerror', (e) => errors.push(e.message));
const api = async (path, method = 'GET', data) => {
  const response = await context.request.fetch(base + '/api' + path, {
    method,
    ...(data ? { data } : {}),
  });
  assert(response.ok(), await response.text());
  return response.json();
};
async function create(name, parentId = null, position = 100000) {
  const id = crypto.randomUUID();
  created.push(id);
  return (
    await api('/tasks', 'POST', {
      id,
      title: prefix + ' ' + name,
      week,
      parentId,
      position,
    })
  ).task;
}
const row = (id) => page.locator(`[data-task-id="${id}"]`).last();
const button = (id) => row(id).locator('.task-body');
const state = () =>
  page.evaluate(
    () =>
      new Promise((resolve) => {
        const r = indexedDB.open('arc-offline-v1');
        r.onsuccess = () => {
          const q = r.result
            .transaction('state')
            .objectStore('state')
            .get('planner');
          q.onsuccess = () => resolve(q.result);
        };
      }),
  );
async function synced() {
  for (let i = 0; i < 120; i++) {
    if (!(await state()).jobs.length) return;
    await page.waitForTimeout(100);
  }
  assert.fail((await state()).error || 'Sync timed out');
}
async function undo() {
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(200);
}
async function drag(id, target, dx = 0) {
  const from = await button(id).boundingBox(),
    to = await target.boundingBox();
  assert(from && to);
  const x = from.x + Math.min(60, from.width / 2),
    y = from.y + from.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 6, y + 6, { steps: 3 });
  await page.mouse.move(x + dx, to.y + to.height * 0.8, { steps: 15 });
  await page.waitForTimeout(180);
  await page.mouse.up();
  await page.waitForTimeout(200);
}
try {
  const a = await create('Alpha'),
    a1 = await create('Child one', a.id, 1024),
    a2 = await create('Child two', a.id, 2048),
    a3 = await create('Child three', a.id, 3072),
    b = await create('Bravo', null, 101024);
  await api('/tasks/' + b.id, 'PATCH', {
    notes: 'Keep these notes',
    assignedDate: week,
    revision: 0,
  });
  const uploaded = await context.request.post(
    base + `/api/tasks/${b.id}/images?name=undo.png`,
    {
      headers: { 'Content-Type': 'image/png' },
      data: await readFile('public/icon-192.png'),
    },
  );
  assert(uploaded.ok());
  await page.goto(base);
  await page.getByPlaceholder('Write a task…').waitFor();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await button(b.id).click();
  await page.waitForFunction(
    () => document.querySelector('img[alt="undo.png"]')?.naturalWidth > 0,
  );
  await page.getByRole('button', { name: 'Close task details' }).click();
  await context.setOffline(true);
  await button(a.id).click({ modifiers: ['Control'] });
  await button(b.id).click({ modifiers: ['Control'] });
  assert.equal(await page.locator('[data-selected="true"]').count(), 2);
  await drag(
    a.id,
    page
      .getByRole('region', { name: 'Some day' })
      .getByPlaceholder('Something for later…'),
  );
  assert.equal(
    await page
      .getByRole('region', { name: 'Some day' })
      .locator(`[data-task-id="${a.id}"]`)
      .count(),
    1,
  );
  assert.equal(
    await page
      .getByRole('region', { name: 'Some day' })
      .locator(`[data-task-id="${b.id}"]`)
      .count(),
    1,
  );
  await undo();
  assert.equal(
    await page
      .getByRole('region', { name: 'Weekly tasks' })
      .locator(`[data-task-id="${a.id}"]`)
      .count(),
    1,
  );
  // A range includes children, but deletion only processes the two selected roots.
  await button(a.id).click({ modifiers: ['Control'] });
  await button(b.id).click({ modifiers: ['Shift'] });
  assert.equal(await page.locator('[data-selected="true"]').count(), 5);
  await page.keyboard.press('Delete');
  assert.equal(await row(a.id).count(), 1);
  await page
    .getByText('Press Delete again to delete', { exact: true })
    .waitFor();
  await page.keyboard.down('Delete');
  await page.keyboard.down('Delete');
  await page.keyboard.up('Delete');
  // The first down after the initial complete press is a valid second press; undo and explicitly test key-repeat separately.
  await undo();
  assert.equal(await row(a.id).count(), 1);
  await button(a.id).click({ modifiers: ['Control'] });
  await page.keyboard.down('Delete');
  await page.keyboard.down('Delete');
  await page.keyboard.up('Delete');
  assert.equal(await row(a.id).count(), 1, 'Holding Delete never confirms');
  await page.keyboard.press('Escape');
  await button(a.id).click({ modifiers: ['Control'] });
  await button(b.id).click({ modifiers: ['Control'] });
  await page.keyboard.press('Delete');
  await page.waitForTimeout(2700);
  await page.keyboard.press('Delete');
  assert.equal(await row(a.id).count(), 1, 'Expired confirmation only rearms');
  await page.keyboard.press('Delete');
  assert.equal(await row(a.id).count(), 0);
  assert.equal(await row(a1.id).count(), 0);
  await undo();
  assert.equal(await row(a1.id).count(), 1);
  // A whole Markdown paste undoes in one step, even while its empty composer still has focus.
  const composer = page.getByPlaceholder('Write a task…');
  await composer.focus();
  await composer.evaluate((element, text) => {
    const data = new DataTransfer();
    data.setData('text/plain', text);
    element.dispatchEvent(
      new ClipboardEvent('paste', {
        bubbles: true,
        cancelable: true,
        clipboardData: data,
      }),
    );
  }, `- ${prefix} pasted\n  - [x] ${prefix} nested paste`);
  await page.getByText(prefix + ' nested paste', { exact: true }).waitFor();
  await undo();
  assert.equal(
    await page.getByText(prefix + ' pasted', { exact: true }).count(),
    0,
  );
  // Subtask group drag inside the dialog, then undo without changing the parent.
  await button(a.id).click();
  await button(a1.id).click({ modifiers: ['Control'] });
  await button(a2.id).click({ modifiers: ['Control'] });
  await drag(a1.id, button(a3.id), 24);
  assert.equal(await row(a1.id).getAttribute('data-depth'), '1');
  assert.equal(await row(a2.id).getAttribute('data-depth'), '1');
  await undo();
  assert.equal(await row(a1.id).getAttribute('data-depth'), '0');
  assert.equal(await row(a2.id).getAttribute('data-depth'), '0');
  const title = page.getByRole('textbox', { name: 'Edit task title' });
  await title.focus();
  await title.press('End');
  await title.pressSequentially(' typed');
  await title.press('Control+z');
  assert.notEqual(
    await title.inputValue(),
    a.title + ' typed',
    'Native text undo stays native',
  );
  await title.fill(a.title);
  await title.press('Delete');
  await title.press('Delete');
  assert.equal(await row(a.id).count(), 1);
  await page.getByRole('button', { name: 'Close task details' }).click();
  await context.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await synced();
  // Undo a deletion after D1 and R2 already committed it.
  await button(b.id).click({ modifiers: ['Control'] });
  await page.keyboard.press('Delete');
  await page.keyboard.press('Delete');
  await synced();
  assert(!(await api('/tasks?all=1')).tasks.some((t) => t.id === b.id));
  await undo();
  await synced();
  const restored = (await api('/tasks?all=1')).tasks.find((t) => t.id === b.id);
  assert.equal(restored.notes, 'Keep these notes');
  assert.equal(restored.assignedDate, week);
  assert.equal((await api(`/tasks/${b.id}/images`)).images.length, 1);
  await mkdir('outputs/selection-tests', { recursive: true });
  await button(a.id).click({ modifiers: ['Control'] });
  await button(b.id).click({ modifiers: ['Control'] });
  await page.screenshot({ path: 'outputs/selection-tests/desktop.png' });
  // The same selection actions must be reachable without modifier keys on a phone.
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Account', exact: true }).tap();
  await page.getByRole('button', { name: 'Select tasks', exact: true }).tap();
  await button(a.id).tap();
  await button(b.id).tap();
  assert.equal(await page.locator('[data-selected="true"]').count(), 2);
  const toolbar = page.locator('[aria-label="Selected tasks"]');
  await toolbar.getByRole('button', { name: 'Delete', exact: true }).tap();
  assert.equal(await row(a.id).count(), 1);
  await toolbar
    .getByRole('button', { name: 'Confirm delete', exact: true })
    .tap();
  assert.equal(await row(a.id).count(), 0);
  await page
    .locator('[data-sonner-toast]')
    .getByRole('button', { name: 'Undo', exact: true })
    .last()
    .tap();
  await row(a.id).waitFor();
  await synced();
  assert.equal(await row(a1.id).count(), 1);
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    'No mobile horizontal overflow',
  );
  await button(a.id).tap();
  await page.getByRole('button', { name: 'More task options' }).tap();
  await page
    .getByRole('button', { name: 'Select subtasks', exact: true })
    .tap();
  await button(a1.id).tap();
  await button(a2.id).tap();
  assert.equal(
    await page.locator('[role="dialog"] [data-selected="true"]').count(),
    2,
  );
  await toolbar.getByRole('button', { name: 'Delete', exact: true }).tap();
  await toolbar
    .getByRole('button', { name: 'Confirm delete', exact: true })
    .tap();
  assert.equal(await row(a1.id).count(), 0);
  await page.getByRole('button', { name: 'More task options' }).tap();
  await page
    .getByRole('button', { name: 'Select subtasks', exact: true })
    .tap();
  await toolbar.getByRole('button', { name: 'Undo', exact: true }).tap();
  await row(a1.id).waitFor();
  await synced();
  await page.screenshot({ path: 'outputs/selection-tests/mobile.png' });
  assert.deepEqual(errors, []);
  console.log(
    'PASS: desktop multi-select/range, group drag across lists and within dialog, grouped paste undo, native text undo, two-press Delete, repeat/expiry protection, synced task/image restoration, and mobile selection/delete/undo.',
  );
} finally {
  await context.setOffline(false);
  const response = await context.request.get(base + '/api/tasks?all=1');
  if (response.ok()) {
    const { tasks } = await response.json();
    for (const t of tasks.filter((t) => created.includes(t.id) && !t.parentId))
      await context.request.delete(
        base + `/api/tasks/${t.id}?revision=${t.revision}`,
      );
  }
  await browser.close();
}
