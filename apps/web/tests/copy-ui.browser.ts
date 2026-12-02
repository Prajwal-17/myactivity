import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
const base = process.env.BROWSER_BASE_URL || 'http://127.0.0.1:3000';
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});
await mkdir('outputs/copy-ui', { recursive: true });
try {
  for (const width of [1280, 390]) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      hasTouch: width <= 760,
      permissions: ['clipboard-read', 'clipboard-write'],
    });
    const page = await context.newPage();
    await page.goto(base + '/sign-in');
    await page
      .getByLabel('Local workspace email')
      .fill(`copy-${Date.now()}@example.test`);
    await page
      .getByRole('button', { name: 'Open local workspace', exact: true })
      .click();
    await page.waitForURL('**/today');
    await page
      .getByRole('button', { name: 'More page options', exact: true })
      .waitFor();
    if (width > 760) await page.keyboard.press('Alt+n');
    else
      await page.getByRole('button', { name: 'Add task', exact: true }).click();
    await page.getByPlaceholder('What needs to be done?').fill('Clipboard QA');
    await page.getByLabel('New subtask').fill('First step');
    await page
      .getByRole('button', { name: 'Create task', exact: true })
      .click();
    await page
      .getByRole('button', { name: 'Task: Clipboard QA', exact: true })
      .waitFor();
    await page.locator('[data-sonner-toaster]').waitFor({ state: 'attached' });
    assert.equal(
      await page
        .locator('[data-sonner-toaster]')
        .evaluate((node) => getComputedStyle(node).display === 'none'),
      width <= 760,
    );
    await page
      .getByRole('button', { name: 'More page options', exact: true })
      .click();
    await page
      .getByRole('menuitem', { name: 'Copy full tasks', exact: true })
      .click();
    await page.getByText('Copied to clipboard', { exact: true }).waitFor();
    assert.match(
      await page.evaluate(() => navigator.clipboard.readText()),
      /Clipboard QA\n  - \[ \] First step/,
    );
    await page.screenshot({ path: `outputs/copy-ui/${width}-page.png` });
    await page.keyboard.press('Escape');
    await page
      .getByRole('button', { name: 'Task: Clipboard QA', exact: true })
      .click();
    await page
      .getByRole('button', { name: 'Duplicate task', exact: true })
      .waitFor();
    await page.getByPlaceholder('What needs to be done?').fill('Unsaved draft');
    await page.getByRole('button', { name: 'Copy task', exact: true }).click();
    await page
      .getByRole('button', { name: 'Copy task', exact: true })
      .getByRole('status')
      .filter({ hasText: 'Copied' })
      .waitFor({ state: 'attached' });
    assert.match(
      await page.evaluate(() => navigator.clipboard.readText()),
      /Unsaved draft/,
    );
    assert.equal(
      await page
        .getByRole('menuitem', { name: 'Copy full tasks', exact: true })
        .count(),
      0,
    );
    const subtaskCopy = page.getByRole('button', {
      name: 'Copy subtask: First step',
      exact: true,
    });
    if (width > 760) {
      assert.equal(
        await subtaskCopy.evaluate((node) => getComputedStyle(node).opacity),
        '0',
      );
      await page.getByLabel('Subtask name', { exact: true }).hover();
    }
    assert.equal(
      await subtaskCopy.evaluate((node) => getComputedStyle(node).opacity),
      '1',
    );
    await subtaskCopy.click();
    await subtaskCopy
      .getByRole('status')
      .filter({ hasText: 'Copied' })
      .waitFor({ state: 'attached' });
    assert.equal(
      await page.evaluate(() => navigator.clipboard.readText()),
      'First step',
    );
    await page.screenshot({ path: `outputs/copy-ui/${width}-dialog.png` });
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
    );
    await context.close();
    console.log(
      `${width}: copy menus, draft export, toast visibility and overflow passed`,
    );
  }
} finally {
  await browser.close();
}
