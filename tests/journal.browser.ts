// Run against an isolated pnpm dev server. Every API request is intercepted;
// the real journal repository writes only to this test's disposable D1 fixture.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';
import { chromium, type Page } from 'playwright';
import type { createJournalFixture } from './journal.fixture.ts';

await mkdir('outputs/journal-browser', { recursive: true });
// Compile local TS/alias imports for Node, while retaining real SQLite/Drizzle.
await build({
  configFile: false,
  logLevel: 'error',
  resolve: { alias: { '@': process.cwd() } },
  build: {
    outDir: 'outputs/journal-browser/fixture',
    emptyOutDir: true,
    lib: {
      entry: resolve('tests/journal.fixture.ts'),
      formats: ['es'],
      fileName: 'fixture',
    },
    rolldownOptions: {
      external: (id) =>
        !id.startsWith('.') && !id.startsWith('/') && !id.startsWith('@/'),
    },
  },
});
const fixtureModule = (await import(
  pathToFileURL(resolve('outputs/journal-browser/fixture/fixture.js')).href
)) as { createJournalFixture: typeof createJournalFixture };
const base = process.env.BROWSER_BASE_URL || 'http://127.0.0.1:3000';
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});
const stamp = '2026-10-07T09:00:00Z';
const start = '2026-10-05';
const weekUrl = '/calendar?week=' + start + '&view=week';
const reviewUrl = '/calendar?period=week&start=' + start + '&view=review';

async function waitFor(page: Page, predicate: () => Promise<boolean>) {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (await predicate()) return;
    await page.waitForTimeout(50);
  }
  assert.fail('Expected journal state did not appear');
}
async function saveDialog(page: Page, button = 'Save') {
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: button, exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
}
async function choose(page: Page, label: string, option: string) {
  await page.getByRole('combobox', { name: label, exact: true }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
}

try {
  for (const width of [1440, 768, 390])
    for (const theme of ['light', 'dark']) {
      const fixture = await fixtureModule.createJournalFixture();
      const repo = fixture.repo();
      await repo.saveIntentions(start, {
        operationId: 'seed-intentions',
        expectedRevision: 0,
        setIntentions: false,
        outcomes: [
          'Make a useful demo',
          'Understand sync',
          'Explore local models',
        ].map((title, index) => ({
          id: 'intention-' + index,
          title,
          note: '',
          position: index,
          expectedRevision: 0,
        })),
      });
      await repo.createDayNote({
        operationId: 'seed-note',
        id: 'independent-note',
        weekStart: start,
        date: '2026-10-07',
        title: 'Read independently',
      });
      const context = await browser.newContext({
        viewport: { width, height: 900 },
        hasTouch: width === 390,
        reducedMotion: 'reduce',
        serviceWorkers: 'block',
      });
      const page = await context.newPage();
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.clock.setFixedTime(new Date(stamp));
      await page.addInitScript(
        (savedTheme) => localStorage.setItem('todo-theme', savedTheme),
        theme,
      );
      await page.route('**/api/**', async (route) => {
        const request = route.request();
        const result = await fixture.request(
          request.method(),
          request.url(),
          request.postData()
            ? (request.postDataJSON() as Record<string, unknown>)
            : {},
        );
        await route.fulfill(result);
      });
      try {
        fixture.failNext('/api/journal/weeks/' + start, false, 'GET');
        await page.goto(base + weekUrl, { waitUntil: 'networkidle' });
        await page.getByRole('button', { name: 'Retry loading' }).click();
        await page
          .getByRole('heading', { name: 'Make a useful demo', exact: true })
          .waitFor();
        assert.equal(
          await page.getByText('Draft intention', { exact: true }).count(),
          3,
        );
        await page.reload({ waitUntil: 'networkidle' });
        await page
          .getByRole('heading', { name: 'Explore local models', exact: true })
          .waitFor();

        // Explicit commitment, conflict recovery, retained editor drafts, and long writing.
        await page
          .getByRole('button', { name: 'Set intentions', exact: true })
          .click();
        await waitFor(
          page,
          async () => !!(await repo.getWeek(start)).week.intentionsSetAt,
        );
        const demo = page
          .getByRole('heading', { name: 'Make a useful demo', exact: true })
          .locator('xpath=ancestor::section[1]');
        await demo.getByRole('button', { name: 'Edit', exact: true }).click();
        const dialog = page.getByRole('dialog');
        await dialog
          .getByLabel('Title', { exact: true })
          .fill('Make the demo useful');
        await dialog
          .getByLabel('Notes (optional)', { exact: true })
          .fill('A long supporting note with detail.\n'.repeat(160));
        const current = await repo.getWeek(start);
        await repo.saveIntentions(start, {
          operationId: 'concurrent-edit',
          expectedRevision: current.week.revision,
          setIntentions: false,
          outcomes: [
            {
              id: 'intention-0',
              title: 'Concurrent title',
              note: '',
              position: 0,
              expectedRevision: current.outcomes[0].revision,
            },
          ],
        });
        await dialog.getByRole('button', { name: 'Save', exact: true }).click();
        await dialog.getByRole('alert').waitFor();
        assert.equal(
          await dialog.getByLabel('Title', { exact: true }).inputValue(),
          'Make the demo useful',
        );
        await page.screenshot({
          path: `outputs/journal-browser/${width}-${theme}-long-editor.png`,
        });
        const saveBox = await dialog
          .getByRole('button', { name: 'Retry save' })
          .boundingBox();
        assert(
          saveBox && saveBox.y >= 0 && saveBox.y + saveBox.height <= 900,
          'Long-editor save stays reachable',
        );
        await page.keyboard.press('Escape');
        await page
          .getByRole('heading', { name: 'Concurrent title', exact: true })
          .locator('xpath=ancestor::section[1]')
          .getByRole('button', { name: 'Edit', exact: true })
          .click();
        assert.equal(
          await page
            .getByRole('dialog')
            .getByLabel('Title', { exact: true })
            .inputValue(),
          'Make the demo useful',
        );
        await saveDialog(page, 'Retry save');
        assert.equal(
          (await repo.getWeek(start)).week.originals['intention-0'].title,
          'Make a useful demo',
        );

        // Actual progress does not achieve the outcome. Accomplishment fulfills only a note.
        const intention = () =>
          page
            .getByRole('heading', { name: 'Make the demo useful', exact: true })
            .locator('xpath=ancestor::section[1]');
        await intention()
          .getByRole('button', { name: 'Record', exact: true })
          .click();
        await page
          .getByRole('dialog')
          .getByLabel('What happened?')
          .fill('Investigated the demo');
        await choose(page, 'Record as', 'Progress');
        await saveDialog(page);
        assert.equal((await repo.getWeek(start)).outcomes[0].state, 'intended');
        const writingDay = () =>
          page.getByRole('region', { name: 'Writing for 2026-10-07' });
        await writingDay()
          .getByRole('button', { name: 'Record', exact: true })
          .click();
        await page
          .getByRole('dialog')
          .getByLabel('What happened?')
          .fill('Finished the reading');
        await saveDialog(page);
        assert.equal(
          (await repo.getWeek(start)).dayNotes[0].state,
          'fulfilled',
        );
        assert.equal((await repo.getWeek(start)).outcomes[0].state, 'intended');
        await intention()
          .getByRole('button', { name: 'Mark achieved', exact: true })
          .click();
        await page
          .getByRole('dialog')
          .getByLabel('What happened?')
          .fill('Shipped a useful demo');
        fixture.failNext('/api/journal/outcomes/intention-0/achieve');
        await page
          .getByRole('dialog')
          .getByRole('button', { name: 'Save', exact: true })
          .click();
        await page.getByRole('dialog').getByRole('alert').waitFor();
        assert.equal((await repo.getWeek(start)).outcomes[0].state, 'intended');
        await saveDialog(page, 'Retry save');
        await intention()
          .getByRole('button', { name: 'Undo achievement' })
          .click();
        await waitFor(
          page,
          async () =>
            (await repo.getWeek(start)).outcomes[0].state === 'intended',
        );

        // Copy selected task completions twice; no implicit task import or duplicate.
        for (let repeat = 0; repeat < 2; repeat++) {
          await page
            .getByRole('button', {
              name: 'Include completed tasks',
              exact: true,
            })
            .click();
          await page
            .getByRole('checkbox', {
              name: 'Include Shipped the existing task',
              exact: true,
            })
            .check();
          await page
            .getByRole('dialog')
            .getByRole('button', { name: /Include selected/ })
            .click();
          await page.getByRole('dialog').waitFor({ state: 'hidden' });
        }
        assert.equal(
          (await repo.getWeek(start)).records.filter(
            (row) => row.sourceKey === 'task:completed-demo',
          ).length,
          1,
        );

        // Lost carry response retries the exact operation, creating one successor.
        await intention()
          .getByRole('button', { name: 'Carry / Let go' })
          .click();
        await page
          .getByRole('dialog')
          .getByLabel('Target week (Monday)')
          .fill('2026-10-12');
        fixture.failNext('/api/journal/outcomes/intention-0/resolve', true);
        await page
          .getByRole('dialog')
          .getByRole('button', { name: 'Save decision', exact: true })
          .click();
        await page.getByRole('dialog').getByRole('alert').waitFor();
        await saveDialog(page, 'Retry save');
        assert.equal((await repo.getWeek('2026-10-12')).outcomes.length, 1);
        await page.screenshot({
          path: `outputs/journal-browser/${width}-${theme}-week.png`,
          fullPage: true,
        });

        // Frozen review, explicit unfinished decisions, and a new saved revision.
        await page.goto(base + reviewUrl, { waitUntil: 'networkidle' });
        await page
          .getByLabel('What progressed?')
          .fill('Reading and the demo progressed.');
        await page
          .getByRole('button', { name: 'Save draft', exact: true })
          .click();
        await page
          .getByText('Saved draft · Version 1.', { exact: false })
          .waitFor();
        await page
          .getByRole('button', { name: 'Continue draft', exact: true })
          .click();
        await page
          .getByRole('button', { name: 'Save review', exact: true })
          .click();
        await page.getByRole('alert').waitFor();
        for (const id of ['intention-1', 'intention-2']) {
          const current = (await repo.getWeek(start)).outcomes.find(
            (row) => row.id === id,
          )!;
          await repo.resolveOutcome(id, {
            operationId: 'let-go-' + id,
            expectedRevision: current.revision,
            action: 'drop',
          });
        }
        await page.reload({ waitUntil: 'networkidle' });
        await page
          .getByRole('button', { name: 'New changes since review · Revise' })
          .click();
        await page.getByLabel('What did not?').fill('Sync needs more time.');
        await page
          .getByLabel('What will I change?')
          .fill('Make the next step smaller.');
        await page
          .getByRole('button', { name: 'Save review', exact: true })
          .click();
        await page
          .getByText('Saved closed · Version 2.', { exact: false })
          .waitFor();
        const reviews = await repo.getReviews('week', start);
        assert.equal(reviews.revisions.length, 2);
        assert.equal(
          reviews.revisions[1].progressed,
          'Reading and the demo progressed.',
        );
        await page.screenshot({
          path: `outputs/journal-browser/${width}-${theme}-review.png`,
          fullPage: true,
        });

        // Complete month, original-date notes, selected actual date, keyboard, and URL history.
        await page.goto(base + '/calendar?month=2026-10', {
          waitUntil: 'networkidle',
        });
        await page.getByRole('grid', { name: '2026-10 calendar' }).waitFor();
        assert.equal(await page.locator('[data-date]').count(), 35);
        const selectedDay = page.locator('[data-date="2026-10-07"]');
        await selectedDay.focus();
        await selectedDay.press('ArrowRight');
        assert.equal(
          await page
            .locator('[data-date="2026-10-08"]')
            .evaluate((element) => document.activeElement === element),
          true,
        );
        await page
          .getByRole('region', { name: 'Writing for 2026-10-08' })
          .getByRole('button', { name: 'Record work' })
          .click();
        assert.equal(
          await page.getByRole('dialog').getByLabel('Actual date').inputValue(),
          '2026-10-08',
        );
        await page
          .getByRole('dialog')
          .getByLabel('What happened?')
          .fill('Unexpected work');
        await saveDialog(page);
        await page.getByRole('button', { name: 'Edit focus' }).click();
        await page
          .getByRole('dialog')
          .getByLabel('Focus', { exact: true })
          .fill('A useful direction');
        await saveDialog(page);
        await page.screenshot({
          path: `outputs/journal-browser/${width}-${theme}-month.png`,
          fullPage: true,
        });
        assert.equal(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          true,
          'Month fits the viewport',
        );
        await page
          .getByRole('button', { name: 'Next month', exact: true })
          .click();
        await page
          .getByRole('heading', { name: 'November 2026', exact: true })
          .waitFor();
        await page.goBack({ waitUntil: 'networkidle' });
        await page
          .getByRole('heading', { name: 'October 2026', exact: true })
          .waitFor();

        // Curiosity is unscheduled; deliberate reuse preserves the source question.
        await page
          .getByRole('link', { name: 'Curiosity', exact: true })
          .click();
        await page
          .getByLabel('Capture a question')
          .fill('How do local models work?');
        await page
          .getByRole('button', { name: 'Capture question', exact: true })
          .click();
        await page
          .getByRole('heading', {
            name: 'How do local models work?',
            exact: true,
          })
          .waitFor();
        await page
          .getByRole('button', { name: 'Use as intention', exact: true })
          .click();
        await page
          .getByRole('dialog')
          .getByLabel('Target week (Monday)')
          .fill('2026-10-19');
        await saveDialog(page);
        assert.equal(
          (await repo.getWeek('2026-10-19')).outcomes[0].title,
          'How do local models work?',
        );
        await page
          .getByRole('button', { name: 'Archive', exact: true })
          .click();
        await page
          .getByRole('button', { name: 'Archived questions', exact: true })
          .click();
        await page
          .getByRole('button', { name: 'Restore', exact: true })
          .click();

        // Legacy editor remains compatible; the other owner sees no journal rows.
        await page.goto(base + weekUrl, { waitUntil: 'networkidle' });
        await page
          .getByRole('button', { name: 'Weekly plan', exact: true })
          .click();
        await page
          .getByRole('dialog')
          .getByLabel('Weekly plan text')
          .fill('Earlier Markdown remains editable.');
        await page
          .getByRole('button', { name: 'Save plan', exact: true })
          .click();
        await page.getByRole('dialog').waitFor({ state: 'hidden' });
        assert.equal(
          (await repo.getWeek(start)).earlierNotes.plan,
          'Earlier Markdown remains editable.',
        );
        fixture.setOwner('other-owner');
        await page.reload({ waitUntil: 'networkidle' });
        await page
          .getByText('A few meaningful outcomes. Dates are optional.', {
            exact: true,
          })
          .waitFor();
        assert.equal(
          await page
            .getByRole('heading', { name: 'Make the demo useful', exact: true })
            .count(),
          0,
        );
        fixture.setOwner(null);
        await page.reload({ waitUntil: 'networkidle' });
        await page.getByRole('button', { name: /Google/ }).waitFor();
        assert.deepEqual(errors, [], 'No browser runtime errors');
        console.log(`Journal browser passed: ${width}px ${theme}`);
      } finally {
        await context.close();
        fixture.database.close();
      }
    }
} finally {
  await browser.close();
}
