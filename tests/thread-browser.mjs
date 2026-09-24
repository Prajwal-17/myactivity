import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.THREAD_TEST_URL || 'http://localhost:3000';
const browser = await chromium.launch({ headless: true });
try {
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    const page = await browser.newPage({
      viewport,
      isMobile: viewport.width < 500,
    });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const response = await page.goto(base, { waitUntil: 'networkidle' });
    assert.equal(response?.status(), 200);
    await page.getByRole('button', { name: 'Continue with Google' }).waitFor();
    assert.equal(await page.locator('input[type="password"]').count(), 0);
    assert.equal(
      await page.getByRole('button', { name: /Explore the demo/ }).count(),
      0,
    );
    assert.equal(await page.locator('.demo-button').count(), 0);
    assert.equal(await page.locator('.inline-add-trigger').count(), 0);
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log('Thread browser: desktop/mobile Google-only sign-in passed.');
} finally {
  await browser.close();
}
