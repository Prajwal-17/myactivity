// Exercises the actual Expo web app. API interception is confined to this
// isolated browser context; the shipped app has no fixture/auth bypass.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';
import { startUiApi } from './fixtures/ui-api.mjs';

const root = path.resolve(import.meta.dirname, '..');
const output =
  process.env.EXPO_WEB_TEST_OUTPUT ?? path.join(root, 'outputs/layout-tests');
const url = process.env.EXPO_WEB_TEST_URL ?? 'http://localhost:8081';
await mkdir(output, { recursive: true });
const metro = process.env.EXPO_WEB_TEST_URL
  ? null
  : spawn(
      path.join(root, 'node_modules/.bin/expo'),
      ['start', '--web', '--localhost', '--port', '8081', '--max-workers', '2'],
      {
        cwd: root,
        env: { ...process.env, EXPO_OFFLINE: '1', CI: '1' },
        stdio: 'pipe',
      },
    );
let metroLog = '';
metro?.stdout.on('data', (data) => {
  metroLog += data;
});
metro?.stderr.on('data', (data) => {
  metroLog += data;
});
const deadline = Date.now() + 180_000;
while (true) {
  try {
    if ((await fetch(url)).ok) break;
  } catch {}
  if (Date.now() > deadline) throw new Error('Expo did not start: ' + metroLog);
  await new Promise((resolve) => setTimeout(resolve, 500));
}
const api = await startUiApi();
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
  headless: true,
  args: ['--no-sandbox'],
});
const checks = [];
const errors = [];
let page;
const check = (condition, name) => {
  assert.ok(condition, name);
  checks.push(name);
};
const visible = (locator) => locator.filter({ visible: true });
async function capture(name) {
  // Let Router transitions and press feedback settle before evidence.
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(output, name + '.png') });
}
async function fits(locator, width) {
  const box = await locator.boundingBox();
  check(
    box && box.x >= 0 && box.x + box.width <= width + 1,
    'Control stays within viewport',
  );
  return box;
}

try {
  for (const [theme, width] of [
    ['dark', 393],
    ['light', 360],
  ]) {
    const context = await browser.newContext({
      viewport: { width, height: 852 },
      isMobile: true,
      hasTouch: true,
      colorScheme: theme,
    });
    await context.route('http://localhost:3000/api/**', async (route) => {
      const headers = {
        'access-control-allow-origin': new URL(url).origin,
        'access-control-allow-credentials': 'true',
        'access-control-allow-headers': 'content-type,authorization',
        'access-control-allow-methods': 'GET,POST,PATCH,DELETE,OPTIONS',
      };
      if (route.request().method() === 'OPTIONS')
        return route.fulfill({ status: 204, headers });
      const response = await route.fetch({
        url: route.request().url().replace('http://localhost:3000', api.url),
      });
      await route.fulfill({
        response,
        headers: { ...response.headers(), ...headers },
      });
    });
    page = await context.newPage();
    page.setDefaultTimeout(15_000);
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      // A deliberately rejected write is a tested recovery path below.
      if (
        ['error', 'warning'].includes(message.type()) &&
        !message.text().includes('503 (Service Unavailable)')
      )
        errors.push(message.text());
    });
    await page.goto(url, { timeout: 180_000 });
    await page
      .getByRole('button', {
        name: 'Edit Review the web app’s design patterns',
        exact: true,
      })
      .waitFor({ timeout: 180_000 });
    const heading = await visible(
      page.getByRole('heading', { name: /^Week \d+$/ }),
    ).boundingBox();
    check(
      heading.y < 25 && heading.y + heading.height < 60,
      'Week title sits in the first app bar',
    );
    const tabs = visible(
      page.getByRole('tab', { name: /^(Someday|Week \d+|Projects|Profile)$/ }),
    );
    check((await tabs.count()) === 4, 'All four destination tabs render');
    for (const tab of await tabs.all()) {
      const box = await fits(tab, width);
      check(
        box.y >= 780 && box.y > heading.y + heading.height,
        'Bottom tabs do not cover header',
      );
    }
    await capture('week-' + theme);
    const days = await page.getByRole('tab', { name: /day, / }).all();
    const dayBoxes = await Promise.all(days.map((day) => day.boundingBox()));
    check(
      dayBoxes.length === 7 &&
        dayBoxes.every(
          (box, index) =>
            !index ||
            box.x >= dayBoxes[index - 1].x + dayBoxes[index - 1].width - 1,
        ),
      'Dated day targets do not overlap',
    );
    await page.getByRole('tab', { name: 'Someday', exact: true }).click();
    const parent = page.getByRole('button', {
      name: 'Edit Explore a small weekend project',
      exact: true,
    });
    const normal = page.getByRole('button', {
      name: 'Edit Collect reference material for a longer task that wraps across several lines on a narrow phone',
      exact: true,
    });
    await parent.waitFor();
    check(
      (await parent.boundingBox()).x === (await normal.boundingBox()).x,
      'Parent and plain task titles align',
    );
    await fits(normal, width);
    check(
      (await parent.evaluate((node) => getComputedStyle(node).userSelect)) ===
        'none',
      'Task touch target avoids accidental text selection',
    );
    await page
      .getByRole('button', {
        name: 'Expand subtasks for Explore a small weekend project',
      })
      .click();
    await page
      .getByRole('button', { name: 'Edit Sketch the first idea', exact: true })
      .waitFor();
    await capture('someday-' + theme);
    const add = await fits(
      visible(page.getByRole('button', { name: 'Add task', exact: true })),
      width,
    );
    check(
      add.height >= 56 && add.y + add.height < 784,
      'Someday capture action is reachable above tabs',
    );
    await page
      .getByRole('checkbox', {
        name: 'Complete Explore a small weekend project',
        exact: true,
      })
      .click();
    await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().endsWith('/api/tasks/someday') &&
          response.request().method() === 'PATCH' &&
          response.request().postDataJSON().completedAt === null,
      ),
      page.getByRole('button', { name: 'Undo', exact: true }).click(),
    ]);
    check(
      api.tasks.find((task) => task.id === 'someday').completedAt === null,
      'Completion and Undo persist',
    );
    const menu = page.getByRole('button', {
      name: 'More page options',
      exact: true,
    });
    await menu.click();
    await page.getByRole('menuitem', { name: 'Board', exact: true }).click();
    await visible(
      page.getByRole('heading', { name: 'To do', exact: true }),
    ).waitFor();
    await menu.click();
    await page.getByRole('menuitem', { name: 'List', exact: true }).click();
    await menu.focus();
    await page.keyboard.press('Enter');
    await page.getByRole('menu').waitFor();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Escape');
    check(
      !(await page.getByRole('menu').isVisible()),
      'Menu supports keyboard dismissal',
    );
    check(
      await menu.evaluate((node) => node === document.activeElement),
      'Dismissed menu returns focus to trigger',
    );
    await page.getByRole('tab', { name: 'Profile', exact: true }).click();
    const group = page.getByRole('radiogroup', { name: 'Appearance' });
    await group.waitFor();
    await fits(group, width);
    for (const radio of await group.getByRole('radio').all()) {
      const box = await fits(radio, width);
      check(box.height >= 48, 'Appearance targets are at least 48 px high');
    }
    await page
      .getByRole('radio', {
        name: theme === 'dark' ? 'Light' : 'Dark',
        exact: true,
      })
      .click();
    await page
      .getByRole('radio', {
        name: theme === 'dark' ? 'Dark' : 'Light',
        exact: true,
      })
      .click();
    await page.reload();
    await page.getByRole('tab', { name: 'Profile', exact: true }).click();
    await page
      .getByRole('radio', {
        name: theme === 'dark' ? 'Dark' : 'Light',
        checked: true,
      })
      .waitFor();
    check(
      (await page.evaluate(() => localStorage.getItem('todo.theme'))) === theme,
      'Saved theme preference matches the choice',
    );

    checks.push('Appearance selection persists after reload');
    await capture('profile-' + theme);
    await page.getByRole('tab', { name: /^Week \d+$/ }).click();
    await page
      .getByRole('button', { name: 'Weekly review', exact: true })
      .click();
    const save = page.getByRole('button', { name: 'Save', exact: true });
    await save.waitFor();
    check(await save.isDisabled(), 'Unchanged weekly note cannot save');
    check(
      (await save.evaluate((node) => getComputedStyle(node).opacity)) === '1',
      'Disabled Save retains readable opacity',
    );
    await page.getByRole('button', { name: 'Edit note', exact: true }).click();
    const draft = page.getByRole('textbox', {
      name: 'Weekly review',
      exact: true,
    });
    await draft.fill(
      '## Weekly review\nThe new layout is easier to scan.\n\nNext: verify the remaining screens. ' +
        theme,
    );
    api.state.failWrites = true;
    await save.click();
    await page
      .getByText('Could not save. Please retry.', { exact: true })
      .waitFor();
    check(
      (await draft.inputValue()).includes('easier to scan'),
      'Failed save preserves note draft',
    );
    api.state.failWrites = false;
    await page.getByRole('button', { name: 'Retry', exact: true }).click();
    await page.getByText('Saved', { exact: true }).waitFor();
    await page
      .getByRole('button', { name: 'Preview note', exact: true })
      .click();
    await capture('review-' + theme);
    await page.setViewportSize({ width, height: 480 });
    const footer = await fits(save, width);
    check(
      footer.y + footer.height <= 480,
      'Editor footer remains reachable at short viewport height',
    );
    await page.setViewportSize({ width, height: 852 });
    await page.getByRole('button', { name: 'Go back', exact: true }).click();
    await page.getByRole('tab', { name: 'Projects', exact: true }).click();
    await page
      .getByRole('button', {
        name: 'Open project Mobile redesign',
        exact: true,
      })
      .waitFor();
    await capture('projects-' + theme);
    await page
      .getByRole('button', { name: 'Archived projects', exact: true })
      .click();
    await page.getByText('No archived projects', { exact: true }).waitFor();
    await capture('archived-empty-' + theme);
    await page
      .getByRole('button', { name: 'Back to active projects', exact: true })
      .click();
    const savedProjects = api.projects.splice(0);
    await page.reload();
    await page.getByRole('tab', { name: 'Projects', exact: true }).click();
    await page
      .getByText('Create your first project', { exact: true })
      .waitFor();
    await capture('projects-empty-' + theme);
    await page
      .getByRole('button', { name: 'Add project', exact: true })
      .last()
      .click();
    await page
      .getByRole('textbox', { name: 'Project name', exact: true })
      .fill('Reading ' + theme);
    await page
      .getByRole('button', { name: 'Create project', exact: true })
      .click();
    await page.getByRole('tab', { name: 'Someday', exact: true }).waitFor();
    check(
      api.projects.some((project) => project.name === 'Reading ' + theme),
      'Project creation persists through API',
    );
    api.projects.splice(0, api.projects.length, ...savedProjects);
    await page.getByRole('tab', { name: 'Someday', exact: true }).click();
    await parent.click();
    await page
      .getByRole('textbox', { name: 'Task title', exact: true })
      .waitFor();
    await capture('task-editor-' + theme);
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await context.close();
  }
  check(
    errors.length === 0,
    'No browser errors or warnings: ' + errors.join('\n'),
  );
  await writeFile(
    path.join(output, 'results.json'),
    JSON.stringify({ checks, errors }, null, 2),
  );
  console.log(
    `${checks.length} Expo web checks passed; screenshots: ${output}`,
  );
} catch (error) {
  await page
    ?.screenshot({ path: path.join(output, 'failure.png') })
    .catch(() => {});
  await writeFile(
    path.join(output, 'failure.json'),
    JSON.stringify(
      {
        error: String(error),
        checks,
        errors,
        text: await page
          ?.locator('body')
          .innerText()
          .catch(() => ''),
      },
      null,
      2,
    ),
  );
  throw error;
} finally {
  await browser.close();
  await api.close();
  metro?.kill('SIGTERM');
  await writeFile(path.join(output, 'metro.log'), metroLog);
}
