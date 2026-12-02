// Real local D1/R2 integration through browser UI; no API fixtures or real users.
import assert from 'node:assert/strict';
import { chromium, type Page } from 'playwright';
import { mkdir } from 'node:fs/promises';
const base = process.env.BROWSER_BASE_URL || 'http://localhost:5173';
assert(['127.0.0.1', 'localhost'].includes(new URL(base).hostname));
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});
await mkdir('outputs/local-dev', { recursive: true });
const run = Date.now();
async function signIn(page: Page, email: string) {
  await page.goto(base + '/sign-in', { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Local workspace email').fill(email);
  await page
    .getByRole('button', { name: 'Open local workspace', exact: true })
    .click();
  await page.waitForURL('**/week');
  await page
    .getByRole('button', { name: 'More page options', exact: true })
    .waitFor();
}
async function signOut(page: Page) {
  await page.goto(base + '/account');
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await page.getByLabel('Local workspace email').waitFor();
}
try {
  for (const width of [1280, 390]) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      isMobile: width < 760,
      hasTouch: width < 760,
    });
    const page = await context.newPage();
    page.setDefaultTimeout(30000);
    page.setDefaultNavigationTimeout(120000);
    const email = `qa-${run}-${width}@example.test`;
    const title = `Isolated task ${run}-${width}`;
    await signIn(page, email);
    const originalCookie = (await context.cookies()).find(
      (c) => c.name === 'myactivity-local-session',
    );
    assert(originalCookie?.httpOnly && originalCookie.sameSite === 'Strict');
    // Cancel a fresh editor before creating; repeat opening via keyboard/FAB.
    if (width > 760) await page.keyboard.press('Alt+n');
    else
      await page.getByRole('button', { name: 'Add task', exact: true }).click();
    await page
      .getByPlaceholder('What needs to be done?')
      .fill('Canceled draft');
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await page
      .getByPlaceholder('What needs to be done?')
      .waitFor({ state: 'hidden' });
    if (width > 760) await page.keyboard.press('Alt+n');
    else
      await page.getByRole('button', { name: 'Add task', exact: true }).click();
    await page.getByPlaceholder('What needs to be done?').fill(title);
    await page
      .getByLabel('Notes', { exact: true })
      .fill('Synthetic local-only task.');
    await page
      .getByRole('button', { name: 'Create task', exact: true })
      .click();
    await page
      .getByRole('button', { name: `Task: ${title}`, exact: true })
      .waitFor();
    await page
      .getByRole('checkbox', { name: `Complete task: ${title}`, exact: true })
      .click();
    await page
      .getByRole('checkbox', { name: `Reopen task: ${title}`, exact: true })
      .waitFor();
    await page.keyboard.press('h');
    await page
      .getByRole('checkbox', { name: `Reopen task: ${title}`, exact: true })
      .waitFor({ state: 'hidden' });
    await page.keyboard.press('h');
    await page
      .getByRole('checkbox', { name: `Reopen task: ${title}`, exact: true })
      .waitFor();
    await page.reload();
    await page
      .getByRole('checkbox', { name: `Reopen task: ${title}`, exact: true })
      .click();
    await page
      .getByRole('checkbox', { name: `Complete task: ${title}`, exact: true })
      .waitFor();
    await page.screenshot({
      path: `outputs/local-dev/${width}-workspace.png`,
      fullPage: true,
    });
    await signOut(page);
    const revoked = await context.request.get(base + '/api/me', {
      headers: { Cookie: `myactivity-local-session=${originalCookie.value}` },
    });
    assert.equal(revoked.status(), 401);
    await signIn(page, `  ${email.toUpperCase()}  `);
    await page
      .getByRole('button', { name: `Task: ${title}`, exact: true })
      .waitFor();
    const tasks = (await (
      await context.request.get(base + '/api/tasks')
    ).json()) as { tasks: { id: string; title: string }[] };
    assert.equal(tasks.tasks.filter((t) => t.title === title).length, 1);
    assert(!tasks.tasks.some((t) => t.title === 'Canceled draft'));
    const taskId = tasks.tasks.find((t) => t.title === title)!.id;
    await signOut(page);
    await signIn(page, `other-${email}`);
    assert.equal(
      await page
        .getByRole('button', { name: `Task: ${title}`, exact: true })
        .count(),
      0,
    );
    const other = (await (
      await context.request.get(base + '/api/tasks')
    ).json()) as { tasks: unknown[] };
    assert.equal(other.tasks.length, 0);
    const crossAccount = await context.request.patch(
      base + '/api/tasks/' + taskId,
      {
        headers: { Origin: base },
        data: { title: 'Must not change' },
      },
    );
    assert.equal(crossAccount.status(), 404);
    const malformed = await context.request.post(base + '/api/auth/local', {
      headers: { Origin: base },
      data: { email: 'invalid' },
    });
    assert.equal(malformed.status(), 400);
    const crossOrigin = await context.request.post(base + '/api/auth/local', {
      headers: { Origin: 'http://untrusted.test' },
      data: { email },
    });
    assert.equal(crossOrigin.status(), 403);
    await signOut(page);
    console.log(
      `PASS local ${width}px: email sign-in, cancel/repeat/create/complete/reopen/reload, same-email workspace, sign-out revocation, separate-email isolation and rejected cross-account writes`,
    );
    await context.close();
  }
} finally {
  await browser.close();
}
