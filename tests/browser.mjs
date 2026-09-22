import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { load } from './load.mjs';
const { emptySnapshot, newTask, base } = await load('lib/core/types.ts');
const { prepareOperation, applyCommand, checkExpected } =
  await load('lib/core/engine.ts');
const { today, addDays } = await load('lib/core/dates.ts');
const current = today();
async function syncNow() {
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
}
async function settled(predicate) {
  for (let i = 0; i < 200; i++) {
    if (predicate()) return;
    await new Promise((r) => setTimeout(r, 25));
  }
  assert(predicate(), 'Server state did not settle');
}
let server = emptySnapshot();
function command(command) {
  const p = prepareOperation(server, command);
  server = p.snapshot;
}
command({
  type: 'organization.put',
  entity: 'lists',
  value: {
    ...base('work'),
    name: 'Work',
    position: 1,
    color: '#6f98dc',
    icon: 'briefcase',
    archived: false,
    showCompleted: false,
    sort: 'manual',
  },
});
command({
  type: 'organization.put',
  entity: 'lists',
  value: {
    ...base('personal'),
    name: 'Personal',
    position: 2,
    color: '#bf9477',
    icon: 'home',
    archived: false,
    showCompleted: false,
    sort: 'manual',
  },
});
for (const [i, title] of [
  'Review the product brief',
  'A few things for the weekend',
  'Prepare the first draft',
  'Read a chapter',
].entries())
  command({
    type: 'task.create',
    task: newTask(title, {
      id: `sample-${i}`,
      listId: i % 2 ? 'personal' : 'work',
      plannedDate: i === 0 ? addDays(current, -1) : current,
      plannedTime: i === 2 ? '10:30' : null,
      position: i * 100,
    }),
  });
command({
  type: 'task.create',
  task: newTask('Outline the key points', {
    id: 'sample-child',
    parentId: 'sample-2',
    listId: 'work',
  }),
});
command({
  type: 'task.patch',
  ids: ['sample-2'],
  patch: {
    description: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Keep it simple. Make the next step clear.' },
          ],
        },
        {
          type: 'taskList',
          content: [
            {
              type: 'taskItem',
              attrs: { checked: false },
              content: [
                {
                  type: 'paragraph',
                  content: [
                    { type: 'text', text: 'Description checklist item' },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  },
});
await mkdir('docs/qa', { recursive: true });
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  serviceWorkers: process.env.TODO_PWA ? 'allow' : 'block',
  reducedMotion: 'reduce',
});
if (process.env.TODO_PWA)
  await context.addInitScript(() => {
    if (!localStorage.getItem('seeded-cache')) {
      localStorage.setItem('seeded-cache', 'true');
      void caches.open('todo-v2-shell-stale');
    }
  });
const page = await context.newPage();
async function screenshot(options) {
  await page.waitForFunction(() => {
    const e = document.querySelector('.detail-wrapper');
    return !e || getComputedStyle(e).opacity === '1';
  });
  await page.screenshot({ ...options, animations: 'disabled' });
}

const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const receipts = new Set();
const imageUploads = new Map();
let expired = false;
await context.route('**/api/auth/get-session', (route) =>
  route.fulfill({
    json: {
      session: {
        id: 'test-session',
        userId: 'test-owner',
        expiresAt: new Date(Date.now() + 86400000).toISOString(),
      },
      user: {
        id: 'test-owner',
        name: 'Test owner',
        email: 'owner@example.test',
        emailVerified: true,
      },
    },
  }),
);
await context.route('**/api/v2/**', async (route) => {
  if (expired)
    return route.fulfill({ status: 401, json: { error: 'Sign in' } });
  const path = new URL(route.request().url()).pathname;
  if (path.startsWith('/api/v2/images/')) {
    const id = path.split('/').at(-1);
    if (route.request().method() === 'PUT') {
      imageUploads.set(id, route.request().postDataBuffer());
      return route.fulfill({ json: { id } });
    }
    const bytes = imageUploads.get(id);
    return bytes
      ? route.fulfill({ body: bytes, contentType: 'image/png' })
      : route.fulfill({ status: 404, json: { error: 'Not uploaded' } });
  }
  if (path === '/api/v2/sync') return route.fulfill({ json: server });
  if (path === '/api/v2/mutations') {
    const op = route.request().postDataJSON();
    try {
      if (!receipts.has(op.id)) {
        const result = applyCommand(server, op.command, op.at, op.id);
        if (!checkExpected(op, result.changes))
          return route.fulfill({
            status: 409,
            json: { conflict: true, snapshot: server },
          });
        server = result.snapshot;
        receipts.add(op.id);
      }
      return route.fulfill({ json: { snapshot: server } });
    } catch (e) {
      return route.fulfill({ status: 400, json: { error: e.message } });
    }
  }
  return route.fulfill({ status: 404, json: { error: 'Not found' } });
});
try {
  await page.goto(process.env.TODO_TEST_URL ?? 'http://localhost:3000/', {
    waitUntil: 'networkidle',
  });
  await page.getByRole('heading', { name: 'Today', exact: true }).waitFor();
  assert.equal(
    await page.getByText('Description checklist item', { exact: true }).count(),
    0,
  );
  await screenshot({ path: 'docs/qa/1440-today.png' });
  await page
    .getByRole('button', { name: 'Task: Prepare the first draft', exact: true })
    .click();
  await page.getByLabel('Task title', { exact: true }).waitFor();
  await page.getByText('Description checklist item', { exact: true }).waitFor();
  await screenshot({ path: 'docs/qa/1440-detail.png' });
  await page
    .getByLabel('Add subtask', { exact: true })
    .fill('A real new subtask');
  await page.getByLabel('Add subtask', { exact: true }).press('Enter');
  await page
    .getByRole('button', { name: 'Task: A real new subtask', exact: true })
    .waitFor();
  await settled(() =>
    server.tasks.some((t) => t.title === 'A real new subtask'),
  );
  const countBefore = server.tasks.length;
  await page.locator('.description-editor input[type=checkbox]').check();
  await page.waitForFunction(() => !document.querySelector('.sync-status'));
  assert.equal(server.tasks.length, countBefore);
  await page
    .getByRole('button', { name: 'Close task details', exact: true })
    .click();
  await page
    .getByLabel('Add task', { exact: true })
    .fill('Call tomorrow at 8 pm');
  await page.getByLabel('Add task', { exact: true }).press('Enter');
  await page
    .getByRole('button', { name: 'Task: Call tomorrow at 8 pm', exact: true })
    .waitFor();
  await settled(() =>
    server.tasks.some((t) => t.title === 'Call tomorrow at 8 pm'),
  );
  assert(
    server.tasks.some(
      (t) => t.title === 'Call tomorrow at 8 pm' && t.plannedTime === null,
    ),
  );
  await page
    .getByRole('button', {
      name: 'Task options: Call tomorrow at 8 pm',
      exact: true,
    })
    .click();
  await screenshot({ path: 'docs/qa/1440-task-menu.png' });
  await page.getByRole('menuitem', { name: 'Schedule', exact: true }).click();
  await screenshot({ path: 'docs/qa/1440-date-picker.png' });
  assert.equal(await page.locator('[data-slot=calendar]').count(), 1);
  const selectedDay = page.locator('[data-selected-single=true]');
  await selectedDay.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  assert.equal(
    await page.getByLabel('Planned date', { exact: true }).inputValue(),
    addDays(current, 1),
  );
  await page.getByLabel('Planned date', { exact: true }).fill(current);
  await page.getByLabel('Planned time', { exact: true }).fill('14:17');
  await page.getByRole('button', { name: 'OK', exact: true }).click();
  await page.waitForFunction(() => !document.querySelector('.sync-status'));
  await settled(
    () =>
      server.tasks.find((t) => t.title === 'Call tomorrow at 8 pm')
        ?.plannedTime === '14:17',
  );
  assert.equal(
    server.tasks.find((t) => t.title === 'Call tomorrow at 8 pm').plannedTime,
    '14:17',
  );
  await page
    .getByRole('button', { name: 'Task: Call tomorrow at 8 pm', exact: true })
    .click({ modifiers: ['Control'] });
  await page
    .getByRole('button', { name: 'Task: Read a chapter', exact: true })
    .click({ modifiers: ['Control'] });
  await page.getByText('2 selected', { exact: true }).waitFor();
  await page
    .getByRole('button', { name: 'Clear selection', exact: true })
    .click();
  await page
    .getByRole('button', {
      name: 'Task options: Call tomorrow at 8 pm',
      exact: true,
    })
    .click();
  await page.getByRole('menuitem', { name: 'Delete', exact: true }).click();
  await page
    .locator('[data-sonner-toast]')
    .filter({ hasText: 'Task deleted' })
    .getByRole('button', { name: 'Undo', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Task: Call tomorrow at 8 pm', exact: true })
    .waitFor();
  // Organization dialogs and browser Back use the same accessible controls as the app.
  await page.getByRole('button', { name: 'Add list', exact: true }).click();
  await page
    .getByRole('textbox', { name: 'Name', exact: true })
    .fill('QA list');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await settled(() => server.lists.some((l) => l.name === 'QA list'));
  await page.getByRole('button', { name: 'QA list', exact: true }).click();
  await page.getByRole('button', { name: 'View options', exact: true }).click();
  await page
    .getByRole('menuitem', { name: 'New section', exact: true })
    .click();
  await page
    .getByRole('textbox', { name: 'Name', exact: true })
    .fill('QA section');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByText('QA section', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Tasks', exact: true }).click();
  const keyboardRow = page.getByRole('button', {
    name: 'Task: A few things for the weekend',
    exact: true,
  });
  const beforeKeyboard = server.tasks.find((t) => t.id === 'sample-1').position;
  await keyboardRow.focus();
  await keyboardRow.press('Space');
  await page.waitForTimeout(80);
  await keyboardRow.press('ArrowDown');
  await page.waitForTimeout(80);
  await keyboardRow.press('Space');
  await settled(
    () =>
      server.tasks.find((t) => t.id === 'sample-1').position !== beforeKeyboard,
  );
  const dragSource = await page
    .getByRole('button', { name: 'Task: Read a chapter', exact: true })
    .boundingBox();
  const dragTarget = await page
    .getByRole('button', { name: 'Task: Prepare the first draft', exact: true })
    .boundingBox();
  const beforeMouse = server.tasks.find((t) => t.id === 'sample-3').position;
  await page.mouse.move(dragSource.x + 70, dragSource.y + 20);
  await page.mouse.down();
  await page.mouse.move(dragTarget.x + 70, dragTarget.y + 10, { steps: 12 });
  await page.mouse.up();
  await settled(
    () =>
      server.tasks.find((t) => t.id === 'sample-3').position !== beforeMouse,
  );
  await page
    .getByRole('button', { name: 'Task: Prepare the first draft', exact: true })
    .click();
  await page.getByRole('button', { name: 'Task actions', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Schedule', exact: true }).click();
  await page.goBack();
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  await page.goBack();
  await page
    .getByLabel('Task details', { exact: true })
    .waitFor({ state: 'hidden' });
  // Same-origin tabs share durable edits through BroadcastChannel.
  const second = await context.newPage();
  await second.goto(process.env.TODO_TEST_URL ?? 'http://localhost:3000/');
  await second.getByRole('heading', { name: 'Today', exact: true }).waitFor();
  await page
    .getByLabel('Add task', { exact: true })
    .fill('Visible in both tabs');
  await page.getByLabel('Add task', { exact: true }).press('Enter');
  await second
    .getByRole('button', { name: 'Task: Visible in both tabs', exact: true })
    .waitFor();
  await second.close();
  expired = true;
  await syncNow();
  await page.getByRole('button', { name: 'Sign in', exact: true }).waitFor();
  await screenshot({ path: 'docs/qa/session-recovery.png' });
  expired = false;
  await syncNow();
  await page
    .getByRole('button', { name: 'Sign in', exact: true })
    .waitFor({ state: 'hidden' });
  // Touch movement cancels long-press activation, preserving ordinary scrolling.
  for (let i = 0; i < 18; i++)
    command({
      type: 'task.create',
      task: newTask(`Touch scrolling fixture ${i}`, {
        id: `touch-${i}`,
        plannedDate: current,
        position: 100000 + i,
      }),
    });
  await syncNow();
  await page
    .getByRole('button', {
      name: 'Task: Touch scrolling fixture 17',
      exact: true,
    })
    .waitFor();
  await page.locator('[data-sonner-toast]').last().waitFor({ state: 'hidden' });
  await page.setViewportSize({ width: 390, height: 844 });
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setTouchEmulationEnabled', {
    enabled: true,
    maxTouchPoints: 1,
  });
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: 190, y: 520 }],
  });
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x: 190, y: 450 }],
  });
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x: 190, y: 200 }],
  });
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
  await page.waitForFunction(
    () => document.querySelector('.task-scroll').scrollTop > 0,
  );
  await page.locator('.task-scroll').evaluate(
    (e) =>
      new Promise((resolve) => {
        let timer;
        const done = () => {
          e.removeEventListener('scroll', settle);
          resolve();
        };
        const settle = () => {
          clearTimeout(timer);
          timer = setTimeout(done, 250);
        };
        e.addEventListener('scroll', settle);
        settle();
      }),
  );
  await page.locator('.task-scroll').evaluate((e) => {
    e.scrollTop = 0;
  });
  await page.waitForFunction(
    () => document.querySelector('.task-scroll').scrollTop === 0,
  );
  const touchSource = await page
    .getByRole('button', {
      name: 'Task: A few things for the weekend',
      exact: true,
    })
    .boundingBox();
  const touchTarget = await page
    .getByRole('button', { name: 'Task: Read a chapter', exact: true })
    .boundingBox();
  const touchPosition = server.tasks.find((t) => t.id === 'sample-1').position;
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: touchSource.x + 75, y: touchSource.y + 20 }],
  });
  await new Promise((r) => setTimeout(r, 350));
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x: touchTarget.x + 75, y: touchTarget.y + 15 }],
  });
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
  await settled(
    () =>
      server.tasks.find((t) => t.id === 'sample-1').position !== touchPosition,
  );
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false });
  await cdp.detach();
  command({
    type: 'task.delete',
    ids: Array.from({ length: 18 }, (_, i) => `touch-${i}`),
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await syncNow();
  await page
    .getByRole('button', {
      name: 'Task: Touch scrolling fixture 17',
      exact: true,
    })
    .waitFor({ state: 'hidden' });
  assert.equal(await page.getByLabel(/drag handle/i).count(), 0);
  for (const width of [360, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await screenshot({ path: `docs/qa/${width}-tasks.png` });
    if (width < 1200) {
      await page
        .getByRole('button', { name: 'Open lists', exact: true })
        .click();
      await page.getByRole('dialog', { name: 'Lists', exact: true }).waitFor();
      await screenshot({ path: `docs/qa/${width}-navigation-sheet.png` });
      await page.goBack();
      await page
        .getByRole('dialog', { name: 'Lists', exact: true })
        .waitFor({ state: 'hidden' });
    }
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      `horizontal page overflow at ${width}`,
    );
    await page
      .getByRole('button', {
        name: 'Task: Prepare the first draft',
        exact: true,
      })
      .click();
    await screenshot({ path: `docs/qa/${width}-detail.png` });
    if (width < 768) {
      const drawer = page.getByRole('dialog', {
        name: 'Task details',
        exact: true,
      });
      await drawer.waitFor();
      await drawer
        .getByRole('button', { name: 'Task actions', exact: true })
        .click();
      await page
        .getByRole('menuitem', { name: 'Schedule', exact: true })
        .waitFor();
      await page.keyboard.press('Escape');
      await drawer.waitFor();
      const bounds = await drawer.boundingBox();
      assert(
        bounds.y > 0 && bounds.x >= 0 && bounds.x + bounds.width <= width + 1,
      );
      await page.keyboard.press('Escape');
      await drawer.waitFor({ state: 'hidden' });
      await page
        .getByRole('button', {
          name: 'Task: Prepare the first draft',
          exact: true,
        })
        .click();
      await drawer.waitFor();
    }
    assert.equal(
      await page.getByText('Images stay private', { exact: true }).count(),
      0,
    );
    assert.equal(
      await page.getByText('Saved on this device', { exact: true }).count(),
      0,
    );
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      'Details overflow at ' + width,
    );

    if (width === 360) {
      await page.locator('.detail-date').click();
      await page
        .getByRole('dialog', { name: 'Schedule', exact: true })
        .waitFor();
      await screenshot({ path: 'docs/qa/360-shadcn-date-picker.png' });
      await page
        .getByRole('button', { name: 'Close dialog', exact: true })
        .click();
    }
    await page
      .getByLabel('Task title', { exact: true })
      .fill(
        'A longer task title that wraps across several lines while keeping the details and controls usable on a narrow phone',
      );
    await page.getByLabel('Task title', { exact: true }).press('Tab');
    await screenshot({ path: `docs/qa/${width}-long-content.png` });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      'Long title overflow at ' + width,
    );
    const detailBounds = await page.locator('.detail-pane').boundingBox();
    assert(
      detailBounds.x >= 0 && detailBounds.x + detailBounds.width <= width + 1,
      'Detail panel must fit viewport',
    );

    await page
      .getByLabel('Task title', { exact: true })
      .fill('Prepare the first draft');
    await page.getByLabel('Task title', { exact: true }).press('Tab');
    await page
      .getByRole('button', { name: 'Close task details', exact: true })
      .click();
    if (width < 768)
      await page
        .getByRole('navigation', { name: 'Mobile navigation' })
        .getByRole('button', { name: 'Calendar', exact: true })
        .click();
    else
      await page
        .getByRole('button', { name: 'Calendar navigation', exact: true })
        .click();

    assert.equal(await page.locator('.week-strip-day').count(), 7);
    await page.getByRole('button', { name: 'Next week', exact: true }).click();
    assert.equal(
      await page
        .getByRole('button', {
          name: 'Show tasks for ' + addDays(current, 7),
          exact: true,
        })
        .getAttribute('aria-pressed'),
      'true',
    );
    await page
      .locator('.week-strip')
      .getByRole('button', { name: 'Today', exact: true })
      .click();
    assert.equal(await page.locator('.agenda-card').count(), 1);
    await page
      .getByRole('button', { name: 'Profile', exact: true })
      .filter({ visible: true })
      .first()
      .click();
    await page.getByRole('button', { name: 'Sign out', exact: true }).waitFor();
    assert.equal(
      await page.getByRole('button', { name: 'Trash', exact: true }).count(),
      0,
    );
    await screenshot({ path: `docs/qa/${width}-profile.png` });
    assert.equal(
      await page.getByRole('button', { name: 'Add a task', exact: true }).count(),
      0,
    );
    if (width < 768)
      await page
        .getByRole('navigation', { name: 'Mobile navigation' })
        .getByRole('button', { name: 'Calendar', exact: true })
        .click();
    else
      await page
        .getByRole('button', { name: 'Calendar navigation', exact: true })
        .click();
    await screenshot({ path: `docs/qa/${width}-calendar.png` });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      `calendar page overflow at ${width}`,
    );
    if (width < 768)
      await page
        .getByRole('navigation', { name: 'Mobile navigation' })
        .getByRole('button', { name: 'Tasks', exact: true })
        .click();
    else await page.getByRole('button', { name: 'Tasks', exact: true }).click();
  }
  // Drag scheduling must target both date-only lanes and quarter-hour slots.
  command({
    type: 'task.create',
    task: newTask('Calendar drag fixture', { id: 'calendar-drag' }),
  });
  await syncNow();
  await page
    .getByRole('button', { name: 'Calendar navigation', exact: true })
    .click();
  await page.getByRole('button', { name: 'Week', exact: true }).click();
  const dragCalendar = async (target) => {
    await target.scrollIntoViewIfNeeded();
    const source = await page
      .getByRole('button', { name: 'Task: Calendar drag fixture', exact: true })
      .boundingBox();
    const destination = await target.boundingBox();
    await page.mouse.move(
      source.x + source.width / 2,
      source.y + source.height / 2,
    );
    await page.mouse.down();
    await page.mouse.move(
      destination.x + destination.width / 2,
      destination.y + destination.height / 2,
      { steps: 16 },
    );
    await page.mouse.up();
  };
  const nextDate = addDays(current, 1);
  await dragCalendar(page.getByLabel(`${nextDate} date-only`, { exact: true }));
  await settled(
    () =>
      server.tasks.find((t) => t.id === 'calendar-drag').plannedDate ===
      nextDate,
  );
  await dragCalendar(page.getByLabel(`${nextDate} at 09:15`, { exact: true }));
  await settled(
    () =>
      server.tasks.find((t) => t.id === 'calendar-drag').plannedTime ===
      '09:15',
  );
  await screenshot({ path: 'docs/qa/calendar-drag.png' });
  await page.getByRole('button', { name: 'Tasks', exact: true }).click();
  await page
    .getByRole('checkbox', { name: 'Complete Read a chapter', exact: true })
    .click();
  await page.getByRole('button', { name: 'Completed', exact: true }).click();
  await page
    .getByRole('button', { name: 'Task: Read a chapter', exact: true })
    .waitFor();
  await screenshot({ path: 'docs/qa/1440-completed.png' });
  await page
    .getByRole('checkbox', { name: 'Reopen Read a chapter', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Task: Read a chapter', exact: true })
    .waitFor({ state: 'hidden' });
  await screenshot({ path: 'docs/qa/1440-empty.png' });
  await page.getByRole('button', { name: 'Tasks', exact: true }).click();
  await page
    .getByRole('button', {
      name: 'Task options: Prepare the first draft',
      exact: true,
    })
    .click();
  await page.getByRole('menuitem', { name: 'Repeat', exact: true }).click();
  await page.getByRole('dialog', { name: 'Repeat', exact: true }).waitFor();
  await screenshot({ path: 'docs/qa/1440-repeat.png' });
  await page.getByRole('button', { name: 'Close dialog', exact: true }).click();
  await page.setViewportSize({ width: 390, height: 540 });
  await page.getByLabel('Add task', { exact: true }).focus();
  await screenshot({ path: 'docs/qa/390-keyboard-viewport.png' });
  if (process.env.TODO_PWA) {
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    const versionedCaches = await page.evaluate(() => caches.keys());
    assert(versionedCaches.some((k) => k.startsWith('todo-v2-shell-')));
    assert(!versionedCaches.includes('todo-v2-shell-stale'));
    await context.setOffline(true);
    await page
      .getByLabel('Add task', { exact: true })
      .fill('Offline reload survives');
    await page.getByLabel('Add task', { exact: true }).press('Enter');
    await page
      .getByRole('button', {
        name: 'Task: Offline reload survives',
        exact: true,
      })
      .waitFor();
    await page
      .getByRole('button', {
        name: 'Task: Prepare the first draft',
        exact: true,
      })
      .click();
    await page.getByLabel('Attach images', { exact: true }).setInputFiles({
      name: 'qa-image.png',
      mimeType: 'image/png',
      buffer: await readFile('public/icon-192.png'),
    });
    await page
      .getByRole('button', { name: 'Open image qa-image.png', exact: true })
      .waitFor();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page
      .getByRole('button', { name: 'Open image qa-image.png', exact: true })
      .waitFor();
    await page
      .getByRole('button', { name: 'Open image qa-image.png', exact: true })
      .click();
    await page.getByRole('dialog', { name: 'Image', exact: true }).waitFor();
    await screenshot({ path: 'docs/qa/offline-image-viewer.png' });
    await page
      .getByRole('button', { name: 'Close dialog', exact: true })
      .click();
    await page
      .getByRole('button', { name: 'Close task details', exact: true })
      .click();
    await page
      .getByRole('button', {
        name: 'Task: Offline reload survives',
        exact: true,
      })
      .waitFor();
    await screenshot({ path: 'docs/qa/offline-reload.png' });
    await context.setOffline(false);
    await settled(() =>
      server.tasks.some((t) => t.title === 'Offline reload survives'),
    );
    await settled(() => imageUploads.size === 1);
  }
  assert.equal(errors.length, 0, errors.join('\n'));
  await writeFile(
    'docs/qa/browser-results.json',
    JSON.stringify(
      {
        passed: true,
        uiFoundation: 'shadcn/ui base-nova',
        productionPwa: !!process.env.TODO_PWA,
        dragInputs: ['mouse', 'keyboard', 'touch'],
        testedAt: new Date().toISOString(),
        widths: [360, 390, 768, 1024, 1440, 1920],
        errors,
        notes:
          'Synthetic fixture account and tasks. Reduced-height viewport approximates a visible software keyboard; actual OS keyboard not emulated.',
      },
      null,
      2,
    ),
  );
  console.log(
    'Browser: task/organization workflows, descriptions, bulk selection, calendar scheduling, mouse/touch/keyboard drag, tab sync, session recovery, responsive screenshots and requested PWA checks passed.',
  );
} catch (error) {
  console.log(
    await page.evaluate(() => ({
      width: innerWidth,
      scroll: document.documentElement.scrollWidth,
      body: document.body.getAttribute('style'),
      overflow: [...document.querySelectorAll('body *')]
        .map((el) => ({
          tag: el.tagName,
          cls: el.className,
          x: el.getBoundingClientRect().x,
          right: el.getBoundingClientRect().right,
        }))
        .filter((el) => el.right > innerWidth + 1 || el.x < -1)
        .slice(0, 30),
    })),
  );
  await screenshot({ path: 'docs/qa/failure.png' });
  await writeFile(
    'docs/qa/failure.txt',
    await page.locator('body').innerText(),
  );
  throw error;
} finally {
  await browser.close();
}
