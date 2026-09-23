import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.THREAD_TEST_URL || 'http://localhost:3000';
const browser = await chromium.launch({ headless: true });
try {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const page = await browser.newPage({ viewport, isMobile: viewport.width < 500 });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const response = await page.goto(base, { waitUntil: 'networkidle' });
    assert.equal(response?.status(), 200);
    await page.getByRole('button', { name: 'Continue with Google' }).waitFor();
    assert.equal(await page.locator('input[type="password"]').count(), 0);
    await page.getByRole('button', { name: /Explore the demo/ }).click();
    await page.getByText('Look into SQLite for the next project').waitFor();
    assert.ok((await page.locator('body').innerText()).includes('Upcoming'));
    await page.locator('.inline-add-trigger').click();
    const dialog = page.getByRole('dialog');
    await dialog.getByText('Add a task').waitFor();
    await dialog.getByPlaceholder('What’s on your mind?').waitFor();
    await dialog.getByPlaceholder('Add a description or a few notes…').waitFor();
    await dialog.getByText('Subtasks').waitFor();
    assert.equal(await page.locator('.quick-add').count(), 0);
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await dialog.waitFor({ state: 'hidden' });
    if (viewport.width > 500) {
      await page.locator('.sidebar [title="Add task"]').click();
      await page.getByRole('dialog').getByText('Add a task').waitFor();
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log('Thread browser: desktop/mobile auth and demo workspace passed.');
} finally {
  await browser.close();
}
