import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { login, base } from './auth.mjs';

// Run against the production Worker preview; dev mode deliberately has no service worker.
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
  args: ['--no-sandbox'],
});
await mkdir('outputs/offline-tests', { recursive: true });
const read = (page) =>
  page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const request = indexedDB.open('arc-offline-v1');
        request.onsuccess = () => {
          const query = request.result
            .transaction('state')
            .objectStore('state')
            .get('planner');
          query.onsuccess = () => resolve(query.result);
          query.onerror = () => reject(query.error);
        };
      }),
  );
try {
  for (const mobile of [false, true]) {
    const label = mobile ? 'mobile' : 'desktop';
    const cookie = await login();
    const context = await browser.newContext({
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1280, height: 900 },
      isMobile: mobile,
      hasTouch: mobile,
    });
    const sessionCookie = {
      name: 'better-auth.session_token',
      value: cookie.split('=').slice(1).join('='),
      url: base,
    };
    await context.addCookies([sessionCookie]);
    const title = `${label} offline ${crypto.randomUUID().slice(0, 8)}`,
      otherTitle = title + ' second tab';
    const page = await context.newPage(),
      errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    try {
      await page.goto(base);
      await page
        .getByRole('button', { name: 'Account', exact: true })
        .waitFor();
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.waitForFunction(() => !!navigator.serviceWorker.controller);
      await page.getByPlaceholder('Write a task…').waitFor();
      assert.equal((await read(page)).hydrated, true);
      const other = await context.newPage();
      await other.goto(base);
      await other.getByPlaceholder('Write a task…').waitFor();
      await context.setOffline(true);
      await page.getByPlaceholder('Write a task…').fill(title);
      await page.getByPlaceholder('Write a task…').press('Enter');
      await page.getByText(title, { exact: true }).click();
      await page.getByPlaceholder('Add a subtask…').fill('Nested offline item');
      await page.getByPlaceholder('Add a subtask…').press('Enter');
      await page
        .getByRole('textbox', { name: 'Task notes' })
        .fill('Offline notes survive reopening');
      await page.getByRole('textbox', { name: 'Edit task title' }).click();
      await page
        .getByLabel('Upload images', { exact: true })
        .setInputFiles('public/icon-192.png');
      await page.getByRole('button', { name: 'View icon-192.png' }).waitFor();
      await page.waitForFunction(
        () =>
          document.querySelector('img[alt="icon-192.png"]')?.naturalWidth > 0,
      );
      await page.getByRole('button', { name: 'View icon-192.png' }).click();
      await page.getByRole('dialog', { name: 'icon-192.png' }).waitFor();
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
      );
      await page.screenshot({
        path: `outputs/offline-tests/${label}-image.png`,
      });
      await page
        .getByRole('button', { name: 'Close image viewer' })
        .click({ position: { x: 10, y: 10 } });
      await page.getByRole('button', { name: 'Close task details' }).click();
      await page.reload();
      await page.getByText(title, { exact: true }).waitFor();
      await page.getByText(title, { exact: true }).click();
      await page.waitForFunction(
        () =>
          document.querySelector('img[alt="icon-192.png"]')?.naturalWidth > 0,
      );
      await page.screenshot({
        path: `outputs/offline-tests/${label}-editor.png`,
      });
      await page.getByRole('button', { name: 'Close task details' }).click();
      await other.getByPlaceholder('Write a task…').fill(otherTitle);
      await other.getByPlaceholder('Write a task…').press('Enter');
      await other.waitForTimeout(200);
      assert((await read(other)).jobs.length >= 4);
      await context.setOffline(false);
      await page.evaluate(() => window.dispatchEvent(new Event('online')));
      await other.evaluate(() => window.dispatchEvent(new Event('online')));
      for (let i = 0; i < 100 && (await read(page)).jobs.length; i++)
        await page.waitForTimeout(250);
      const state = await read(page);
      assert.equal(state.jobs.length, 0, state.error);
      const all = await (
        await context.request.get(base + '/api/tasks?all=1')
      ).json();
      const root = all.tasks.find((task) => task.title === title);
      assert(root);
      assert.equal(root.notes, 'Offline notes survive reopening');
      assert(
        all.tasks.some(
          (task) =>
            task.title === 'Nested offline item' && task.parentId === root.id,
        ),
      );
      assert(all.tasks.some((task) => task.title === otherTitle));
      const images = await (
        await context.request.get(base + `/api/tasks/${root.id}/images`)
      ).json();
      assert.equal(images.images.length, 1);
      assert.equal(
        (
          await context.request.get(
            base + `/api/tasks/${root.id}/images/${images.images[0].id}`,
          )
        ).status(),
        200,
      );
      // Cookie expiration must never throw away the downloaded planner or its outbox.
      await context.clearCookies();
      await page.reload();
      await page
        .getByRole('button', { name: 'Account', exact: true })
        .waitFor();
      await page
        .getByRole('button', { name: 'Sign in', exact: true })
        .waitFor();
      assert((await read(page)).authRequired);
      assert.deepEqual(errors, []);
      console.log(
        `PASS ${label}: offline shell/reload, task/subtask/notes/image persistence, private image sync, concurrent tabs, viewport, and expired-session recovery.`,
      );
    } finally {
      await context.setOffline(false);
      await context.addCookies([sessionCookie]);
      const response = await context.request.get(base + '/api/tasks?all=1');
      if (response.ok()) {
        const { tasks } = await response.json();
        for (const task of tasks.filter((task) =>
          [title, otherTitle].includes(task.title),
        ))
          await context.request.delete(
            base + `/api/tasks/${task.id}?revision=${task.revision}`,
          );
      }
      await context.close();
    }
  }
} finally {
  await browser.close();
}
