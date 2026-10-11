// Browser traffic uses the actual planning handlers against isolated SQLite/D1
// fixtures. No real account or remote database is touched.
import { mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { chromium, type Locator, type Page } from 'playwright';
import { expect, it, vi } from 'vitest';
import { fixture } from './helpers/planning-db';
import * as planning from '../src/app/api/_lib/planning';

const runtime = vi.hoisted(() => ({
  DB: null as D1Database | null,
  OWNER_EMAILS: 'alice@example.com',
}));
vi.mock('cloudflare:workers', () => ({ env: runtime }));
vi.mock('../src/app/api/_lib/auth', () => ({
  getAuth: () => ({
    api: {
      getSession: async () => ({
        user: { id: 'alice', email: 'alice@example.com', emailVerified: true },
      }),
    },
  }),
}));
const { GET, POST, PATCH } =
  await import('../src/app/api/planning/[...path]/route');
const base = process.env.BROWSER_BASE_URL ?? 'http://127.0.0.1:3000';
const stamp = '2026-10-10T09:00:00Z';

async function settle(page: Page) {
  await page.waitForFunction(
    () =>
      !Array.from(document.querySelectorAll('output')).some((o) =>
        o.textContent?.includes('Saving'),
      ),
  );
}
async function drag(page: Page, from: Locator, to: Locator) {
  await from.scrollIntoViewIfNeeded();
  await to.scrollIntoViewIfNeeded();
  const a = (await from.boundingBox())!,
    b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
  await page.mouse.up();
}
it('persists planning, reviews and curiosity at desktop, tablet and phone widths', async () => {
  const browser = await chromium.launch({
    executablePath:
      process.env.BROWSER_EXECUTABLE_PATH ??
      (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
    args: ['--no-sandbox'],
  });
  await mkdir('outputs/planning-browser', { recursive: true });
  try {
    for (const width of [1440, 768, 390]) {
      const { database, db } = fixture();
      runtime.DB = db;
      const context = await browser.newContext({
        viewport: { width, height: 1000 },
        hasTouch: width <= 760,
        serviceWorkers: 'block',
        reducedMotion: width === 390 ? 'reduce' : 'no-preference',
      });
      const page = await context.newPage(),
        errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.clock.setFixedTime(new Date(stamp));
      let failCreate = false,
        failMove = false,
        failLoad = false;
      try {
        const long = await planning.createPlan(db, 'alice', {
          operationId: 'long',
          title:
            'Explore a range that starts earlier and continues into next month',
          notes: 'One semantic item across calendar rows.',
          kind: 'work',
          anchorKind: 'dates',
          start: '2026-09-01',
          end: '2026-11-05',
        });
        for (let i = 0; i < 4; i++)
          await planning.createPlan(db, 'alice', {
            operationId: 'overlap-' + i,
            title: 'Overlapping plan ' + i,
            kind: 'work',
            anchorKind: 'dates',
            start: '2026-10-06',
            end: '2026-10-08',
          });
        await page.route('**/api/**', async (route) => {
          const request = route.request(),
            url = new URL(request.url());
          if (url.pathname.startsWith('/api/planning/')) {
            if (
              failLoad &&
              request.method() === 'GET' &&
              url.pathname.endsWith('/month')
            ) {
              failLoad = false;
              return route.fulfill({
                status: 500,
                json: { error: 'Fixture load failed' },
              });
            }
            if (
              failCreate &&
              request.method() === 'POST' &&
              url.pathname.endsWith('/items')
            ) {
              failCreate = false;
              return route.fulfill({
                status: 500,
                json: { error: 'Fixture title save failed' },
              });
            }
            if (
              failMove &&
              request.method() === 'POST' &&
              url.pathname.endsWith('/move')
            ) {
              failMove = false;
              return route.fulfill({
                status: 500,
                json: { error: 'Fixture range save failed' },
              });
            }
            const handler =
              request.method() === 'GET'
                ? GET
                : request.method() === 'PATCH'
                  ? PATCH
                  : POST;
            const response = await handler(
              new Request(request.url(), {
                method: request.method(),
                headers: request.headers(),
                ...(request.postData() ? { body: request.postData()! } : {}),
              }),
            );
            return route.fulfill({
              status: response.status,
              contentType: 'application/json',
              body: await response.text(),
            });
          }
          if (url.pathname === '/api/me')
            return route.fulfill({
              json: { user: { id: 'alice', email: 'alice@example.com' } },
            });
          if (url.pathname === '/api/projects')
            return route.fulfill({ json: { projects: [] } });
          if (url.pathname === '/api/tasks')
            return route.fulfill({ json: { tasks: [], hasAttachments: {} } });
          if (url.pathname.startsWith('/api/weeks/'))
            return route.fulfill({
              json: {
                weekStart: '2026-10-05',
                plan: '',
                review: '',
                updatedAt: null,
              },
            });
          return route.fulfill({ json: {} });
        });
        failLoad = true;
        await page.goto(base + '/calendar?month=2026-10');
        await page.getByText('Fixture load failed', { exact: true }).waitFor();
        await page
          .getByRole('button', { name: 'Reload latest', exact: true })
          .click();
        await page
          .getByRole('button', { name: 'Add plan', exact: true })
          .waitFor();
        await page.locator(`[data-plan-id="${long.id}"]`).first().waitFor();
        expect(
          await page.locator(`[data-plan-id="${long.id}"]`).count(),
        ).toBeGreaterThan(1);
        await page
          .getByRole('button', { name: '+2 more', exact: true })
          .first()
          .click();
        await page.getByRole('dialog').waitFor();
        await page.getByRole('button', { name: 'Close', exact: true }).click();

        await page
          .getByRole('button', { name: 'Edit focus', exact: true })
          .click();
        await page
          .getByRole('textbox', { name: 'Monthly focus', exact: true })
          .fill('Make the first demo useful');
        await page
          .getByRole('button', { name: 'Save focus', exact: true })
          .click();
        await page
          .getByRole('button', { name: 'Edit focus', exact: true })
          .waitFor();
        expect(
          (await planning.findMonth(db, 'alice', '2026-10')).originalFocus,
        ).toBe('Make the first demo useful');

        await page
          .getByRole('button', { name: '2026-10-26', exact: true })
          .focus();
        await page.keyboard.press('Enter');
        await page
          .getByRole('textbox', { name: 'Plan title', exact: true })
          .fill('One-day intention');
        await page
          .getByRole('textbox', { name: 'Plan title', exact: true })
          .press('Enter');
        await page
          .getByRole('textbox', { name: 'Plan title', exact: true })
          .waitFor({ state: 'hidden' });
        const single = (
          await planning.listPlans(db, 'alice', '2026-10-26', '2026-10-26')
        ).find((i) => i.title === 'One-day intention')!;
        expect([single.intendedStart, single.intendedEnd]).toEqual([
          '2026-10-26',
          '2026-10-26',
        ]);
        await page
          .locator(`[data-plan-id="${single.id}"] button`)
          .filter({ hasText: 'One-day intention' })
          .first()
          .click();
        const longTitle =
          'A long intention: ' + 'make the demo useful '.repeat(10);
        await page
          .getByRole('textbox', { name: 'Plan title', exact: true })
          .fill(longTitle);
        if (width <= 760)
          await page.screenshot({
            path: `outputs/planning-browser/editor-${width}.png`,
            animations: 'disabled',
            fullPage: true,
          });
        await page
          .getByRole('button', { name: 'Save changes', exact: true })
          .click();
        await page.getByRole('dialog').waitFor({ state: 'hidden' });
        expect(
          (await planning.findPlan(db, 'alice', single.id)).originalTitle,
        ).toBe('One-day intention');
        await page
          .locator(`[data-plan-id="${single.id}"] button`)
          .filter({ hasText: longTitle.trim() })
          .first()
          .click();
        await page.getByRole('button', { name: 'Drop', exact: true }).click();
        await page.getByRole('dialog').waitFor({ state: 'hidden' });
        await page.getByRole('button', { name: 'Undo', exact: true }).click();
        await expect
          .poll(
            async () =>
              (await planning.findPlan(db, 'alice', single.id)).disposition,
          )
          .toBe('open');
        await settle(page);

        if (width > 760) {
          const day = (date: string) =>
            page.getByRole('button', { name: date, exact: true });
          const count = () =>
            Number(
              database
                .prepare('SELECT COUNT(*) AS n FROM planning_items')
                .get()!.n,
            );
          const before = count();
          await day('2026-10-22').click();
          await page
            .getByRole('textbox', { name: 'Plan title', exact: true })
            .waitFor();
          await page.keyboard.press('Escape');
          expect(count()).toBe(before);
          await day('2026-10-22').dispatchEvent('pointerdown', {
            pointerId: 12,
            pointerType: 'mouse',
            button: 0,
          });
          await page.dispatchEvent('body', 'pointercancel', { pointerId: 12 });
          expect(count()).toBe(before);
          await drag(page, day('2026-10-22'), day('2026-10-20'));
          await page
            .getByRole('textbox', { name: 'Plan title', exact: true })
            .fill('Pointer range');
          await page.getByRole('button', { name: 'Add', exact: true }).click();
          await page
            .getByRole('textbox', { name: 'Plan title', exact: true })
            .waitFor({ state: 'hidden' });
          const pointer = (
            await planning.listPlans(db, 'alice', '2026-10-19', '2026-10-25')
          ).find((i) => i.title === 'Pointer range')!;
          expect([pointer.intendedStart, pointer.intendedEnd]).toEqual([
            '2026-10-20',
            '2026-10-22',
          ]);
          await drag(
            page,
            page.getByRole('button', {
              name: 'Move Pointer range',
              exact: true,
            }),
            day('2026-10-21'),
          );
          await expect
            .poll(
              async () =>
                (await planning.findPlan(db, 'alice', pointer.id))
                  .intendedStart,
            )
            .toBe('2026-10-21');
          await settle(page);
          await drag(
            page,
            page.getByRole('button', {
              name: 'Resize end of Pointer range',
              exact: true,
            }),
            day('2026-10-24'),
          );
          await expect
            .poll(
              async () =>
                (await planning.findPlan(db, 'alice', pointer.id)).intendedEnd,
            )
            .toBe('2026-10-24');
          await settle(page);
          await drag(
            page,
            page.getByRole('button', {
              name: 'Resize start of Pointer range',
              exact: true,
            }),
            day('2026-10-19'),
          );
          await expect
            .poll(
              async () =>
                (await planning.findPlan(db, 'alice', pointer.id))
                  .intendedStart,
            )
            .toBe('2026-10-19');
          expect(
            (await planning.findPlan(db, 'alice', pointer.id)).originalStart,
          ).toBe('2026-10-20');
          await settle(page);
          await drag(
            page,
            page.getByRole('button', {
              name: 'Move ' + long.title,
              exact: true,
            }),
            day('2026-09-29'),
          );
          await expect
            .poll(
              async () =>
                (await planning.findPlan(db, 'alice', long.id)).intendedStart,
            )
            .toBe('2026-09-02');
          await settle(page);
          await drag(
            page,
            page.getByRole('button', {
              name: 'Select week of 2026-10-12',
              exact: true,
            }),
            page.getByRole('button', {
              name: 'Select week of 2026-10-26',
              exact: true,
            }),
          );
          await page
            .getByRole('textbox', { name: 'Plan title', exact: true })
            .fill('A several-week outcome');
          await page.getByRole('button', { name: 'Add', exact: true }).click();
          await page
            .getByRole('textbox', { name: 'Plan title', exact: true })
            .waitFor({ state: 'hidden' });
          const multi = (
            await planning.listPlans(db, 'alice', '2026-10-01', '2026-11-01')
          ).find((i) => i.title === 'A several-week outcome')!;
          expect([multi.intendedStart, multi.intendedEnd]).toEqual([
            '2026-10-12',
            '2026-11-01',
          ]);
        }

        if (width > 760) {
          await page
            .getByRole('button', { name: '2026-10-06', exact: true })
            .focus();
          await page.keyboard.press('Shift+ArrowRight');
          await page.keyboard.press('Shift+ArrowRight');
          await page.keyboard.press('Enter');
        } else {
          await page
            .getByRole('button', { name: 'Select dates', exact: true })
            .click();
          await page
            .getByRole('button', { name: '2026-10-08', exact: true })
            .tap();
          await page
            .getByRole('button', { name: '2026-10-06', exact: true })
            .tap();
        }
        failCreate = true;
        await page
          .getByRole('textbox', { name: 'Plan title', exact: true })
          .fill('A saved three-day intention');
        await page.getByRole('button', { name: 'Add', exact: true }).click();
        await page
          .getByText('Fixture title save failed', { exact: true })
          .waitFor();
        expect(
          await page
            .getByRole('textbox', { name: 'Plan title', exact: true })
            .inputValue(),
        ).toBe('A saved three-day intention');
        await page
          .getByRole('button', { name: 'Retry save', exact: true })
          .click();
        await page
          .getByRole('textbox', { name: 'Plan title', exact: true })
          .waitFor({ state: 'hidden' });
        const saved = (
          await planning.listPlans(db, 'alice', '2026-10-01', '2026-10-31')
        ).find((i) => i.title === 'A saved three-day intention')!;
        expect([saved.intendedStart, saved.intendedEnd]).toEqual([
          '2026-10-06',
          '2026-10-08',
        ]);
        await page.reload();
        await page
          .locator('[data-week-row="2026-10-05"]')
          .getByRole('button', { name: /^\+\d+ more$/ })
          .click();
        await page.locator(`[data-plan-id="${saved.id}"]`).first().waitFor();
        await page
          .locator(`[data-plan-id="${saved.id}"] button`)
          .filter({ hasText: 'A saved three-day intention' })
          .first()
          .click();
        await page
          .getByLabel('Range start', { exact: true })
          .fill('2026-10-13');
        await planning.patchPlan(db, 'alice', saved.id, {
          operationId: 'another-tab',
          expectedRevision: saved.revision,
          position: 1,
        });
        await page
          .getByRole('button', { name: 'Save changes', exact: true })
          .click();
        await page
          .getByText(
            'This plan changed in another tab. Reload and try again.',
            { exact: true },
          )
          .waitFor();
        expect(
          await page.getByLabel('Range start', { exact: true }).inputValue(),
        ).toBe('2026-10-13');
        const refreshed = page.waitForResponse(
          (response) =>
            new URL(response.url()).pathname === '/api/planning/month' &&
            response.status() === 200,
        );
        await page
          .getByRole('button', { name: 'Reload latest', exact: true })
          .click();
        await refreshed;
        await page.evaluate(
          () =>
            new Promise<void>((resolve) =>
              requestAnimationFrame(() =>
                requestAnimationFrame(() => resolve()),
              ),
            ),
        );
        failMove = true;
        await page
          .getByRole('button', { name: 'Retry save', exact: true })
          .click();
        await page
          .getByText('Fixture range save failed', { exact: true })
          .waitFor();
        expect(
          (await planning.findPlan(db, 'alice', saved.id)).intendedStart,
        ).toBe('2026-10-06');
        await page
          .getByRole('button', { name: 'Retry save', exact: true })
          .click();
        await page.getByRole('dialog').waitFor({ state: 'hidden' });
        const source = await planning.findPlan(db, 'alice', saved.id),
          successor = await planning.findPlan(db, 'alice', source.carriedToId!);
        expect(source.originalStart).toBe('2026-10-06');
        expect(successor.intendedEnd).toBe('2026-10-15');
        await page
          .locator(`[data-plan-id="${successor.id}"] button`)
          .filter({ hasText: 'A saved three-day intention' })
          .first()
          .click();
        await page
          .getByLabel('Actual completion date', { exact: true })
          .fill('2026-10-17');
        await page
          .getByRole('button', { name: 'Mark done', exact: true })
          .click();
        await page.getByRole('dialog').waitFor({ state: 'hidden' });
        await page.getByRole('button', { name: 'Done', exact: true }).click();
        const done = await planning.findPlan(db, 'alice', successor.id);
        expect(done.completedOn).toBe('2026-10-17');
        expect(done.intendedStart).toBe('2026-10-13');
        expect(
          await page.locator(`[data-plan-id="${successor.id}"]`).count(),
        ).toBe(1);
        await page.getByRole('button', { name: 'Plan', exact: true }).click();
        await page
          .getByRole('button', {
            name: 'Select week of 2026-10-05',
            exact: true,
          })
          .click();
        if (width <= 760)
          await page
            .getByRole('button', {
              name: 'Select week of 2026-10-05',
              exact: true,
            })
            .press('Enter');
        await page
          .getByRole('textbox', { name: 'Plan title', exact: true })
          .fill('Achieve a useful demo');
        await page.getByRole('button', { name: 'Add', exact: true }).click();
        await page
          .getByRole('textbox', { name: 'Plan title', exact: true })
          .waitFor({ state: 'hidden' });
        const outcome = (
          await planning.listPlans(db, 'alice', '2026-10-05', '2026-10-11')
        ).find((i) => i.title === 'Achieve a useful demo')!;
        expect(outcome.intendedAnchorKind).toBe('weeks');
        expect(outcome.kind).toBe('outcome');
        await page
          .getByRole('button', { name: 'Open week of 2026-10-05', exact: true })
          .click();
        await page
          .getByRole('heading', { name: 'Outcomes this week', exact: true })
          .waitFor();
        await page.screenshot({
          path: `outputs/planning-browser/week-${width}.png`,
          fullPage: true,
        });
        await page
          .getByRole('button', { name: 'Review this week', exact: true })
          .click();
        await page
          .getByRole('button', { name: 'Open successor', exact: true })
          .click();
        await page.getByRole('dialog').waitFor();
        expect(
          await page.getByLabel('Range start', { exact: true }).inputValue(),
        ).toBe('2026-10-13');
        await page.getByRole('button', { name: 'Cancel', exact: true }).click();
        await page
          .getByRole('button', { name: 'Add accomplishment', exact: true })
          .click();
        await page
          .getByRole('textbox', { name: 'Accomplishment', exact: true })
          .fill('Unexpected useful work');
        await page
          .getByLabel('Accomplishment actual date', { exact: true })
          .fill('2026-10-10');
        await page
          .locator('form')
          .getByRole('button', { name: 'Add accomplishment', exact: true })
          .click();
        await page
          .getByText('✓ Unexpected useful work', { exact: true })
          .waitFor();
        database
          .prepare(
            "INSERT INTO tasks (id,user_id,title,completed_at,created_at,updated_at) VALUES ('browser-task','alice','A deliberately included task','2026-10-09T09:00:00Z','2026-10-09T09:00:00Z','2026-10-09T09:00:00Z')",
          )
          .run();
        await page
          .getByRole('button', { name: 'Include completed tasks', exact: true })
          .click();
        await page
          .getByRole('checkbox', {
            name: 'A deliberately included task',
            exact: true,
          })
          .check();
        await page
          .getByRole('button', { name: 'Include selected tasks', exact: true })
          .click();
        await expect
          .poll(
            () =>
              database
                .prepare(
                  "SELECT COUNT(*) AS n FROM planning_items WHERE source_task_id = 'browser-task'",
                )
                .get()!.n,
          )
          .toBe(1);
        await settle(page);
        await page
          .getByRole('checkbox', {
            name: 'A deliberately included task',
            exact: true,
          })
          .check();
        await page
          .getByRole('button', { name: 'Include selected tasks', exact: true })
          .click();
        await settle(page);
        expect(
          database
            .prepare(
              "SELECT COUNT(*) AS n FROM planning_items WHERE source_task_id = 'browser-task'",
            )
            .get()!.n,
        ).toBe(1);
        await page
          .getByRole('textbox', { name: 'What progressed?', exact: true })
          .fill('Learned something useful.');
        await page
          .getByRole('button', { name: 'Save draft', exact: true })
          .click();
        await page
          .getByRole('button', { name: 'Edit review', exact: true })
          .waitFor();
        const reviews = await planning.listReviews(
          db,
          'alice',
          'week',
          '2026-10-05',
        );
        expect(
          reviews[0].snapshot.items.find((i) => i.id === saved.id)!
            .originalStart,
        ).toBe('2026-10-06');
        await planning.patchPlan(db, 'alice', outcome.id, {
          operationId: 'new-changes',
          expectedRevision: outcome.revision,
          title: 'New outcome text',
        });
        await page.reload();
        await page
          .getByText('New changes since review.', { exact: false })
          .waitFor();
        expect(
          await page
            .getByText('Achieve a useful demo', { exact: true })
            .count(),
        ).toBe(1);
        await page.screenshot({
          path: `outputs/planning-browser/review-${width}.png`,
          fullPage: true,
        });
        await page.goto(
          base + '/calendar?view=review&period=month&start=2026-10-01',
        );
        await page
          .getByRole('button', { name: 'Save review', exact: true })
          .click();
        await page
          .getByRole('button', { name: 'Edit review', exact: true })
          .waitFor();
        expect(
          (
            await planning.listReviews(db, 'alice', 'month', '2026-10-01')
          )[0].snapshot.items.some((i) => i.completedOn === '2026-10-17'),
        ).toBe(true);

        await page.goto(base + '/curiosity');
        await page
          .getByRole('textbox', { name: 'New curiosity question', exact: true })
          .fill('How do local models work?');
        await page
          .getByRole('button', { name: 'Capture question', exact: true })
          .click();
        await page
          .getByText('How do local models work?', { exact: true })
          .waitFor();
        const question = (await planning.listCuriosity(db, 'alice'))[0];
        expect(
          database
            .prepare(
              'SELECT COUNT(*) AS n FROM planning_items WHERE source_curiosity_id = ?',
            )
            .get(question.id)!.n,
        ).toBe(0);
        await page
          .getByRole('button', { name: 'Explore this week', exact: true })
          .click();
        await page
          .getByRole('button', { name: 'Create week outcome', exact: true })
          .click();
        await page.getByText('Last explored', { exact: false }).waitFor();
        expect(
          database
            .prepare(
              'SELECT COUNT(*) AS n FROM planning_items WHERE source_curiosity_id = ?',
            )
            .get(question.id)!.n,
        ).toBe(1);
        await page
          .getByRole('button', { name: 'Explore again', exact: true })
          .click();
        await page
          .getByRole('button', { name: 'Create week outcome', exact: true })
          .click();
        await expect
          .poll(
            () =>
              database
                .prepare(
                  'SELECT COUNT(*) AS n FROM planning_items WHERE source_curiosity_id = ?',
                )
                .get(question.id)!.n,
          )
          .toBe(2);
        await page
          .getByRole('button', { name: 'Archive', exact: true })
          .click();
        await page
          .getByRole('button', { name: 'Archived', exact: true })
          .click();
        await page
          .getByRole('button', { name: 'Restore', exact: true })
          .waitFor();
        await page.screenshot({
          path: `outputs/planning-browser/curiosity-${width}.png`,
          fullPage: true,
        });
        await page.goto(base + '/calendar?month=2026-10');
        await page
          .getByRole('button', { name: 'Add plan', exact: true })
          .waitFor();
        await settle(page);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth,
          ),
        ).toBe(true);
        await page.screenshot({
          path: `outputs/planning-browser/month-dark-${width}.png`,
          fullPage: true,
        });
        const themeToggle = page.getByRole('button', {
          name: 'Switch to light theme',
          exact: true,
        });
        if (await themeToggle.count()) await themeToggle.click();
        await page.screenshot({
          path: `outputs/planning-browser/month-light-${width}.png`,
          fullPage: true,
        });
        expect(errors).toEqual([]);
      } catch (error) {
        await page
          .screenshot({
            path: `outputs/planning-browser/failure-${width}.png`,
            fullPage: true,
          })
          .catch(() => {});
        console.error('Browser errors', errors);
        throw error;
      } finally {
        await context.close();
        database.close();
      }
    }
  } finally {
    await browser.close();
  }
}, 180000);
