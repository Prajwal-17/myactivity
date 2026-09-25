import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { login, base } from './auth.mjs';
import { monday, parseDate, dateKey } from '../lib/tasks.ts';
const cookie = await login(),
  week = monday();
const day = (n) => {
  const d = parseDate(week);
  d.setDate(d.getDate() + n);
  return dateKey(d);
};
const browser = await chromium.launch({ args: ['--no-sandbox'] });
const context = await browser.newContext({
  viewport: { width: 1920, height: 1000 },
});
await context.addCookies([
  {
    name: 'better-auth.session_token',
    value: cookie.split('=').slice(1).join('='),
    url: base,
  },
]);
const created = [],
  errors = [];
const api = async (path, method = 'GET', data) => {
  const r = await context.request.fetch(base + '/api' + path, {
    method,
    ...(data ? { data } : {}),
  });
  assert(r.ok(), await r.text());
  return r.json();
};
const create = async (title, date, parentId = null, notes = '') => {
  const id = crypto.randomUUID();
  created.push(id);
  return (
    await api('/tasks', 'POST', {
      id,
      title,
      notes,
      parentId,
      week,
      assignedDate: date,
      position: created.length * 1024,
    })
  ).task;
};
const page = await context.newPage();
page.on('pageerror', (e) => errors.push(e.message));
const row = (id, scope = page) =>
  scope.locator(`[data-task-id="${id}"]`).last();
async function until(fn, label) {
  for (let i = 0; i < 80; i++) {
    if (await fn()) return;
    await page.waitForTimeout(100);
  }
  assert.fail(label);
}
async function synced(p = page) {
  await until(
    () =>
      p.evaluate(
        () =>
          new Promise((resolve) => {
            const r = indexedDB.open('arc-offline-v2');
            r.onsuccess = () => {
              const q = r.result
                .transaction('state')
                .objectStore('state')
                .get('planner');
              q.onsuccess = () => {
                resolve(!q.result?.jobs.length);
                r.result.close();
              };
            };
          }),
      ),
    'outbox did not sync',
  );
}
await mkdir('/tmp/todo-polish', { recursive: true });
try {
  const root = await create(
    'Design a quieter workspace',
    day(2),
    null,
    'Make the everyday interactions feel effortless.\nReview on desktop and mobile before shipping.',
  );
  const child = await create('Review the completion controls', day(2), root.id);
  const child2 = await create('Refine drag and drop', day(2), root.id);
  const other = await create('Write release notes', day(3));
  await create('Clear the small things', day(0));
  await create('Read a chapter', day(4));
  await page.goto(base);
  await row(root.id).waitFor();
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: 'Account', exact: true }).click();
  for (const name of ['Select tasks', 'Undo last action'])
    assert.equal(
      await page.getByRole('button', { name, exact: true }).count(),
      0,
    );
  assert.equal(
    await page.getByRole('button', { name: 'Sign out', exact: true }).count(),
    1,
  );
  await page.keyboard.press('Escape');
  const checkbox = row(root.id).getByRole('checkbox');
  assert.equal(await page.locator('.drag-handle').count(), 0);
  assert.equal(
    await checkbox.evaluate((el) => getComputedStyle(el).opacity),
    '0',
    'desktop checks rest out of view',
  );
  await row(root.id).hover();
  await until(
    async () =>
      (await checkbox.evaluate((el) => getComputedStyle(el).opacity)) === '1',
    'hover reveals completion',
  );
  const heading = page.locator('.day-heading').filter({
    hasText: `${parseDate(day(2)).getDate()} ${parseDate(day(2)).toLocaleDateString('en', { month: 'short' })}`,
  });
  assert.equal(await heading.count(), 1, 'day precedes month');
  await checkbox.click();
  await until(
    async () => (await checkbox.getAttribute('aria-checked')) === 'true',
    'complete',
  );
  await checkbox.click();
  await until(
    async () => (await checkbox.getAttribute('aria-checked')) === 'false',
    'reopen',
  );
  const labelStyle = await row(root.id)
    .locator('.task-label')
    .evaluate((el) => ({
      whiteSpace: getComputedStyle(el).whiteSpace,
      overflow: getComputedStyle(el).textOverflow,
    }));
  assert.deepEqual(labelStyle, { whiteSpace: 'nowrap', overflow: 'ellipsis' });
  assert(
    await row(root.id)
      .locator('.task-body')
      .evaluate(
        (el) =>
          el
            .querySelector('.task-note-icon')
            .compareDocumentPosition(el.querySelector('.task-label')) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    'note icon precedes title',
  );
  await page.screenshot({ path: '/tmp/todo-polish/desktop.png' });
  await row(root.id).locator('.task-body').click();
  const dialog = page.getByRole('dialog', { name: 'Edit task', exact: true });
  await dialog.waitFor();
  const sub = row(child.id, dialog),
    check = sub.getByRole('checkbox'),
    bin = sub.getByRole('button', {
      name: 'Delete subtask Review the completion controls',
      exact: true,
    });
  assert(await check.isVisible());
  assert.equal(await check.evaluate((el) => getComputedStyle(el).opacity), '1');
  // Read all positions in one animation frame while the drawer enters.
  assert(
    await sub.evaluate((el) => {
      const a = el.querySelector('[role="checkbox"]').getBoundingClientRect();
      const b = el.querySelector('.subtask-delete').getBoundingClientRect();
      const title = el.querySelector('.task-body').getBoundingClientRect();
      return a.right <= title.left + 0.5 && title.right <= b.left + 0.5;
    }),
    'subtask completion left, title centre, bin right',
  );
  await check.click();
  await until(
    async () => (await check.getAttribute('aria-checked')) === 'true',
    'subtask complete',
  );
  await check.click();
  await until(
    async () => (await check.getAttribute('aria-checked')) === 'false',
    'subtask reopen',
  );
  await page.waitForTimeout(180);
  await page.screenshot({ path: '/tmp/todo-polish/drawer.png' });
  // Subtask drag within the editor.
  const source = await sub.locator('.task-body').boundingBox(),
    target = await row(child2.id, dialog).boundingBox();
  await page.mouse.move(source.x + 40, source.y + 15);
  await page.mouse.down();
  await page.mouse.move(target.x + 70, target.y + target.height - 3, {
    steps: 15,
  });
  await page.waitForTimeout(150);
  await page.mouse.up();
  await synced();
  const subtasks = (await api('/tasks?week=' + week)).tasks
    .filter((t) => t.parentId === root.id)
    .sort((a, b) => a.position - b.position);
  assert.equal(subtasks[1].id, child.id, 'subtask reorder');
  await bin.click();
  await until(
    async () => (await row(child.id, dialog).count()) === 0,
    'subtask deletion',
  );
  await dialog
    .locator('.drawer-notice')
    .getByRole('button', { name: 'Undo', exact: true })
    .click();
  await row(child.id, dialog).waitFor();
  await synced();
  await page.getByRole('button', { name: 'Close task details' }).click();
  await dialog.waitFor({ state: 'hidden' });
  await page.waitForTimeout(250);
  // Cross-day dragging follows the insertion guide and carries child dates.
  const from = await row(root.id).locator('.task-body').boundingBox(),
    to = await row(other.id).boundingBox();
  await page.mouse.move(from.x + 45, from.y + 20);
  await page.mouse.down();
  await page.mouse.move(to.x + 65, to.y + to.height - 4, { steps: 20 });
  await page.waitForTimeout(180);
  assert(await page.locator('.drag-preview').isVisible());
  assert.deepEqual(
    await page.locator('.drag-preview').evaluate((el) => {
      const c = getComputedStyle(el);
      return [c.backgroundColor, c.borderTopWidth, c.boxShadow, c.borderRadius];
    }),
    ['rgb(0, 0, 0)', '0px', 'none', '0px'],
  );
  assert.equal(await page.locator('.drop-guide').innerText(), '');
  await page.screenshot({ path: '/tmp/todo-polish/drag.png' });
  await page.mouse.up();
  await synced();
  await until(async () => {
    const all = (await api('/tasks?week=' + week)).tasks;
    return all
      .filter((t) => t.id === root.id || t.parentId === root.id)
      .every((t) => t.assignedDate === day(3));
  }, 'cross-day move');
  // Keyboard users can reveal completion and cancel a drag without opening the editor.
  await page.keyboard.press('Tab');
  await row(root.id).locator('.task-body').focus();
  assert.equal(
    await checkbox.evaluate((el) => getComputedStyle(el).opacity),
    '1',
  );
  assert.equal(
    await row(root.id)
      .locator('.task-body')
      .evaluate((el) => getComputedStyle(el).outlineStyle),
    'none',
    'task focus has no blue box',
  );
  assert.equal(
    await row(root.id)
      .locator('.task-label')
      .evaluate((el) => getComputedStyle(el).textDecorationLine),
    'underline',
    'keyboard focus remains visible',
  );
  await page.keyboard.press('Space');
  await page.locator('.drag-preview').waitFor();
  // dnd-kit attaches its keyboard listener on a deferred timer after activation.
  await page.waitForTimeout(100);
  await page.keyboard.press('Escape');
  await page.locator('.drag-preview').waitFor({ state: 'hidden' });
  assert.equal(
    await page.getByRole('dialog', { name: 'Edit task', exact: true }).count(),
    0,
  );
  // Main-task deletion and Undo preserve the whole task and its notes.
  await row(root.id).locator('.task-body').click();
  await page.getByRole('button', { name: 'Delete task', exact: true }).click();
  await row(other.id).getByRole('checkbox').click();
  await page
    .locator('[data-sonner-toast]')
    .getByRole('button', { name: 'Undo', exact: true })
    .click();
  await row(root.id).waitFor();
  await synced();
  const restored = (await api('/tasks?week=' + week)).tasks;
  assert(
    restored.find((t) => t.id === other.id).completedAt,
    'Undo deletion preserves later edits',
  );
  assert.equal(restored.find((t) => t.id === root.id).notes, root.notes);
  assert.equal(restored.filter((t) => t.parentId === root.id).length, 2);
  // Mobile: no selection entry points, all completion controls visible and distinct from actions.
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  await mobile.addCookies(await context.cookies());
  const phone = await mobile.newPage();
  phone.on('pageerror', (e) => errors.push(e.message));
  await phone.goto(base);
  await row(root.id, phone).waitFor();
  assert.equal(
    await row(root.id, phone)
      .getByRole('checkbox')
      .evaluate((el) => getComputedStyle(el).opacity),
    '1',
    'mobile check stays visible',
  );
  const header = phone.locator('.week-header');
  const nav = await header.locator('nav').boundingBox(),
    headerTitle = await header.locator('h1').boundingBox();
  assert(
    headerTitle.x + headerTitle.width <= nav.x,
    'mobile title and buttons do not overlap',
  );
  assert(
    Math.abs(headerTitle.y + headerTitle.height / 2 - nav.y - nav.height / 2) <
      2,
    'header is vertically aligned',
  );
  assert.equal(
    await phone.locator('.month-label-compact').innerText(),
    parseDate(week).toLocaleDateString('en', {
      month: 'short',
      year: 'numeric',
    }),
  );
  const circles = await header
    .locator('nav > button')
    .evaluateAll((nodes) =>
      nodes.map((n) => [
        n.getBoundingClientRect().width,
        n.getBoundingClientRect().height,
      ]),
    );
  assert.deepEqual(circles, [
    [40, 40],
    [40, 40],
    [40, 40],
    [40, 40],
  ]);
  await header.screenshot({ path: '/tmp/todo-polish/mobile-header.png' });
  await phone.getByRole('button', { name: 'Account', exact: true }).click();
  assert.equal(
    await phone
      .getByRole('button', { name: 'Select tasks', exact: true })
      .count(),
    0,
  );
  await phone.keyboard.press('Escape');
  await row(root.id, phone).locator('.task-body').click();
  const mobileDialog = phone.getByRole('dialog', {
    name: 'Edit task',
    exact: true,
  });
  await mobileDialog.waitFor();
  assert(await row(child.id, mobileDialog).getByRole('checkbox').isVisible());
  await phone.getByRole('button', { name: 'More task options' }).click();
  assert.equal(
    await phone
      .getByRole('button', { name: 'Select subtasks', exact: true })
      .count(),
    0,
  );
  await phone.keyboard.press('Escape');
  const bounds = await mobileDialog.boundingBox();
  assert(
    bounds.x >= -1 &&
      bounds.y >= -1 &&
      bounds.x + bounds.width <= 391 &&
      bounds.y + bounds.height <= 845,
    'mobile drawer fits viewport',
  );
  await phone.waitForTimeout(250);
  await phone.screenshot({ path: '/tmp/todo-polish/mobile-drawer.png' });
  const notes = mobileDialog.locator('.notes-input');
  await notes.fill(
    Array.from({ length: 28 }, (_, i) => `Scrollable note line ${i + 1}`).join(
      '\n',
    ),
  );
  await notes.blur();
  await synced(phone);
  const scroll = mobileDialog.locator('.drawer-scroll');
  assert.equal(
    await scroll.evaluate((el) => getComputedStyle(el).scrollbarWidth),
    'none',
  );
  assert(
    await scroll.evaluate((el) => el.scrollHeight > el.clientHeight),
    'long dialog can scroll',
  );
  await scroll.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  assert(
    await scroll.evaluate((el) => el.scrollTop > 0),
    'hidden scrollbar preserves scrolling',
  );
  await notes.fill(root.notes);
  await notes.blur();
  await synced(phone);
  await scroll.evaluate((el) => {
    el.scrollTop = 0;
  });

  // Long-press the task text to drag; no separate handle.
  const cdp = await mobile.newCDPSession(phone);
  const touchFrom = await row(child.id, mobileDialog)
    .locator('.task-body')
    .boundingBox();
  const touchTo = await row(child2.id, mobileDialog).boundingBox();
  const x = touchFrom.x + touchFrom.width / 2,
    y = touchFrom.y + touchFrom.height / 2,
    end = touchTo.y + 5;
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x, y }],
  });
  await phone.waitForTimeout(260);
  for (let i = 1; i <= 12; i++) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: x + 5, y: y + ((end - y) * i) / 12 }],
    });
    await phone.waitForTimeout(20);
  }
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
  await synced(phone);
  const touchOrder = (await api('/tasks?week=' + week)).tasks
    .filter((t) => t.parentId === root.id)
    .sort((a, b) => a.position - b.position);
  assert.equal(touchOrder[0].id, child.id, 'touch reorder');
  await phone.getByRole('button', { name: 'Close task details' }).click();
  await mobileDialog.waitFor({ state: 'hidden' });
  await phone.waitForTimeout(250);
  await phone.screenshot({
    path: '/tmp/todo-polish/mobile.png',
    fullPage: true,
  });
  assert.equal(
    await phone.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
    true,
    'mobile has no horizontal overflow',
  );
  await phone.setViewportSize({ width: 320, height: 700 });
  assert(
    await phone.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    'small phone fits',
  );
  await page.setViewportSize({ width: 900, height: 900 });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    'tablet fits',
  );
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(
    await checkbox.evaluate((el) => getComputedStyle(el).transitionDuration),
    '1e-05s',
  );
  assert.deepEqual(errors, []);
  await mobile.close();
  console.log(
    'PASS: desktop completion/reopen, visible subtask checks, separated actions, mouse reorder, day moves with children, delete/Undo retention, mobile selection removal, touch drag, responsive layout, and no browser errors.',
  );
} catch (e) {
  await page.screenshot({ path: '/tmp/todo-polish/failure.png' });
  throw e;
} finally {
  for (const t of (await api('/tasks?all=1')).tasks.filter(
    (t) => created.includes(t.id) && !t.parentId,
  ))
    await api('/tasks/' + t.id + '?revision=' + t.revision, 'DELETE');
  await browser.close();
}
