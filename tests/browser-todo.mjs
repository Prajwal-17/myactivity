import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { login, base } from './auth.mjs';
import { monday, parseDate, dateKey } from '../lib/tasks.ts';
const cookie = await login();
const browser = await chromium.launch({
  channel: 'chromium',
  args: ['--no-sandbox'],
});
const week = monday();
const wednesday = parseDate(week);
wednesday.setDate(wednesday.getDate() + 2);
const contexts = [];
const id = crypto.randomUUID();
const errors = [];
async function viewport(width, day = wednesday) {
  const context = await browser.newContext({
    viewport: { width, height: 900 },
  });
  context.setDefaultTimeout(15000);
  contexts.push(context);
  await context.addCookies([
    {
      name: 'better-auth.session_token',
      value: cookie.split('=').slice(1).join('='),
      url: base,
    },
  ]);
  await context.route('https://example.com/**', (route) =>
    route.fulfill({ body: 'Link opened', contentType: 'text/html' }),
  );
  const page = await context.newPage();
  await page.clock.setFixedTime(day);
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(base);
  await page.locator('.task-section.is-today').waitFor();
  return { page, context };
}
try {
  const response = await fetch(base + '/api/tasks', {
    method: 'POST',
    headers: {
      Cookie: cookie,
      Origin: base,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      id,
      week,
      assignedDate: dateKey(wednesday),
      title: 'Read https://example.com/guide.',
      notes: 'Reference https://example.com/notes',
      position: 1024,
    }),
  });
  assert(response.ok, await response.text());
  const { page: desktop, context } = await viewport(1440);
  assert.equal(await desktop.title(), 'ToDo');
  assert.equal(
    await desktop.evaluate(() => scrollY),
    0,
    'desktop does not scroll',
  );
  const task = desktop.locator(`[data-task-id="${id}"]`);
  const link = task.locator('a.task-link');
  assert.equal(
    await link.evaluate((el) => getComputedStyle(el).textDecorationStyle),
    'dotted',
  );
  for (const modifier of ['Control', 'Meta']) {
    const opened = context.waitForEvent('page');
    await link.click({ modifiers: [modifier] });
    const tab = await opened;
    await tab.bringToFront();
    await tab.waitForURL('https://example.com/guide', {
      waitUntil: 'domcontentloaded',
      timeout: 15000,
    });
    await tab.close();
    assert.equal(
      await desktop.getByRole('dialog').count(),
      0,
      'link click does not edit/select task',
    );
  }
  await link.focus();
  const keyboardTab = context.waitForEvent('page');
  await desktop.keyboard.press('Enter');
  const opened = await keyboardTab;
  await opened.waitForURL('https://example.com/guide');
  await opened.close();
  await link.click();
  const dialog = desktop.getByRole('dialog', {
    name: 'Edit task',
    exact: true,
  });
  await dialog.waitFor();
  const noteLink = dialog.locator('a[href="https://example.com/notes"]');
  const notesTab = context.waitForEvent('page');
  await noteLink.click({ modifiers: ['Control'] });
  const openedNotes = await notesTab;
  await openedNotes.waitForURL('https://example.com/notes');
  await openedNotes.close();
  await noteLink.click();
  const notes = dialog.locator('textarea.notes-input');
  await notes.fill('Updated https://example.com/new');
  await notes.blur();
  await dialog.locator('a[href="https://example.com/new"]').waitFor();
  await desktop.getByRole('button', { name: 'Close task details' }).click();
  for (const width of [390, 800]) {
    const { page } = await viewport(width);
    await page.waitForFunction(
      () =>
        Math.abs(
          document.querySelector('.is-today').getBoundingClientRect().top -
            parseFloat(
              getComputedStyle(document.querySelector('.is-today'))
                .scrollMarginTop,
            ),
        ) < 3,
    );
    assert.equal(
      await page
        .locator('.week-grid')
        .evaluate((el) => getComputedStyle(el).display),
      'flex',
    );
    const header = page.locator('.week-header');
    const pinned = await header.boundingBox();
    const glass = await header.evaluate((el) => {
      const style = getComputedStyle(el, '::before');
      return {
        background: style.backgroundColor,
        blur: style.backdropFilter,
        pointerEvents: style.pointerEvents,
      };
    });
    assert.deepEqual(glass, {
      background: 'rgba(0, 0, 0, 0.68)',
      blur: 'blur(12px)',
      pointerEvents: 'none',
    });
    assert(
      pinned.y >= 16 && pinned.y < 18,
      'toolbar stays pinned after automatic scroll',
    );
    if (width === 390)
      await page.screenshot({ path: '/tmp/todo-frosted-header.png' });
    const today = await page.locator('.is-today').boundingBox();
    assert(
      today.y >= pinned.y + pinned.height + 12,
      'today heading clears toolbar',
    );
    await page.evaluate(() => scrollBy(0, 180));
    assert(
      Math.abs((await header.boundingBox()).y - pinned.y) < 1,
      'toolbar stays pinned after manual scroll',
    );
    await page.getByRole('button', { name: 'Account', exact: true }).click();
    await page.getByRole('button', { name: 'Sign out', exact: true }).waitFor();
    await page.keyboard.press('Escape');
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForTimeout(400);
    assert.equal(
      await page.evaluate(() => scrollY),
      0,
      'manual scroll is respected',
    );
    await page
      .getByRole('button', { name: 'Previous week', exact: true })
      .click();
    await page.waitForFunction(() => !document.querySelector('.is-today'));
    assert.equal(
      await page.evaluate(() => scrollY),
      0,
      'other weeks stay at the top',
    );
    await page.getByRole('button', { name: /Back to current week/ }).click();
    await page.waitForFunction(() => {
      const day = document.querySelector('.is-today');
      return (
        day &&
        Math.abs(
          day.getBoundingClientRect().top -
            parseFloat(getComputedStyle(day).scrollMarginTop),
        ) < 3
      );
    });
  }
  const sunday = parseDate(week);
  sunday.setDate(sunday.getDate() + 6);
  const { page: weekend } = await viewport(800, sunday);
  await weekend.waitForFunction(() => {
    const heading = document.querySelector('.is-today').getBoundingClientRect();
    const atBottom =
      Math.abs(scrollY + innerHeight - document.documentElement.scrollHeight) <
      3;
    return (
      heading.top >= 0 &&
      heading.top < innerHeight &&
      (Math.abs(
        heading.top -
          parseFloat(
            getComputedStyle(document.querySelector('.is-today'))
              .scrollMarginTop,
          ),
      ) < 3 ||
        atBottom)
    );
  });
  assert.deepEqual(errors, []);
  console.log(
    'PASS: ToDo branding, phone/tablet today positioning, Sunday, week navigation, desktop stability, Ctrl/Cmd-click and keyboard links, linked notes editing.',
  );
} finally {
  const data = await (
    await fetch(base + '/api/tasks?all=1', { headers: { Cookie: cookie } })
  ).json();
  const task = data.tasks.find((t) => t.id === id);
  if (task)
    await fetch(`${base}/api/tasks/${id}?revision=${task.revision}`, {
      method: 'DELETE',
      headers: { Cookie: cookie, Origin: base },
    });
  await browser.close();
}
