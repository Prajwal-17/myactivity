import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const base = process.env.BROWSER_BASE_URL || 'http://127.0.0.1:3000';
assert(['localhost', '127.0.0.1'].includes(new URL(base).hostname));
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});
await mkdir('outputs/writing', { recursive: true });
try {
  for (const width of [1280, 960, 390]) {
    const desktop = width >= 1100;
    const variant = desktop ? 'desktop' : width > 760 ? 'tablet' : 'mobile';
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      isMobile: width < 760,
      hasTouch: width < 760,
      colorScheme: 'dark',
      locale: 'en-US',
    });
    const page = await context.newPage();
    page.setDefaultTimeout(45000);
    page.setDefaultNavigationTimeout(120000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('dialog', (dialog) => void dialog.accept());
    await page.goto(base + '/writing');
    await page
      .getByLabel('Local workspace email')
      .fill(`writing-${width}-${Date.now()}@example.test`);
    await page
      .getByRole('button', { name: 'Open local workspace', exact: true })
      .click();
    await page.waitForURL('**/writing');
    await page.getByRole('heading', { name: 'Writing', exact: true }).waitFor();
    if (desktop) {
      await page
        .getByRole('button', { name: 'Expand sidebar', exact: true })
        .click();
    }
    async function pickDate(label: string, date: string) {
      const [year, month, day] = date.split('-').map(Number);
      await page.getByRole('button', { name: label, exact: true }).click();
      const popup = page.getByRole('dialog', {
        name: 'Choose date',
        exact: true,
      });
      await popup.locator('[data-slot=calendar]').waitFor();
      assert.equal(
        await popup
          .getByRole('button', { name: /^(Today|Tmrw|Week|None)$/ })
          .count(),
        0,
      );
      await popup
        .getByRole('combobox', { name: 'Choose the Year', exact: true })
        .selectOption(String(year));
      await popup
        .getByRole('combobox', { name: 'Choose the Month', exact: true })
        .selectOption(String(month - 1));
      const dayLabel = new Intl.DateTimeFormat('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
      }).format(new Date(year, month - 1, day, 12));
      await popup.getByRole('button', { name: new RegExp(dayLabel) }).click();
      await popup.waitFor({ state: 'hidden' });
    }
    async function pickTime(hour: string, minute: string, period: 'AM' | 'PM') {
      await page.getByRole('button', { name: /^Thought time:/ }).click();
      const popup = page.getByRole('dialog', {
        name: 'Choose a 12-hour thought time',
        exact: true,
      });
      await popup.waitFor();
      for (const [label, value] of [
        ['Hour', hour],
        ['Minute', minute],
        ['AM or PM', period],
      ]) {
        await popup.getByRole('combobox', { name: label, exact: true }).click();
        await page.getByRole('option', { name: value, exact: true }).click();
      }
      assert.equal(
        await popup
          .getByRole('button', { name: 'Remove time', exact: true })
          .count(),
        0,
      );
      await page.keyboard.press('Escape');
      await popup.waitFor({ state: 'hidden' });
    }
    assert.equal(await page.locator('input[type=date]').count(), 0);
    const composer = page.getByRole('textbox', {
      name: 'New thought',
      exact: true,
    });
    async function openEditor() {
      assert.equal(await composer.count(), 0);
      await page
        .getByRole('button', { name: 'Write a thought', exact: true })
        .click();
      await composer.waitFor();
      assert.equal(
        await page
          .getByRole('dialog', { name: 'Write a thought', exact: true })
          .count(),
        1,
      );
    }
    await openEditor();
    assert.equal(
      await page
        .getByRole('button', { name: 'Save thought', exact: true })
        .isEnabled(),
      false,
    );
    await composer.fill('An unsaved thought');
    await pickDate('Thought date', '2026-09-30');
    await pickDate('Thought date', '2026-09-30');
    await pickTime('9', '40', 'PM');
    await page
      .getByRole('button', { name: 'Close', exact: true })
      .last()
      .click();
    await openEditor();
    assert.equal(await composer.inputValue(), 'An unsaved thought');
    await page
      .getByRole('button', { name: 'Thought time: 9:40 PM', exact: true })
      .waitFor();
    await page.goto(base + '/someday');
    await page.goto(base + '/writing');
    await openEditor();
    assert.equal(await composer.inputValue(), 'An unsaved thought');
    assert.match(
      (
        await page
          .getByRole('button', { name: 'Thought date', exact: true })
          .innerText()
      ).trim(),
      /30 Sep(?:t)? 2026/,
    );
    await composer.fill('A small observation\n\n**Writing helps me notice.**');
    await page.getByRole('tab', { name: 'Preview', exact: true }).click();
    await page
      .getByRole('strong')
      .filter({ hasText: 'Writing helps me notice.' })
      .waitFor();
    await page
      .getByRole('button', { name: 'Save thought', exact: true })
      .click();
    await page.getByRole('button', { name: /A small observation/ }).waitFor();
    assert.match(
      await page
        .getByRole('button', { name: /A small observation/ })
        .innerText(),
      /9:40 PM/,
    );
    await page
      .getByRole('heading', { name: 'September 2026', exact: true })
      .waitFor();
    await composer.waitFor({ state: 'hidden' });
    await page.getByRole('button', { name: /A small observation/ }).click();
    await page
      .getByRole('button', { name: 'Edit thought', exact: true })
      .click();
    await page
      .getByRole('textbox', { name: 'Edit thought', exact: true })
      .fill(
        'A small observation, revisited\n\nA quiet walk this morning made me notice how much I miss when I rush. The same street feels different when I leave my phone in my pocket.\n\n**Something to remember:** leave a little space between one thing and the next.\n\n- Take the longer way home.\n- Write down the small things before they disappear.',
      );
    await pickDate('Edit thought date', '2026-08-31');
    await pickTime('8', '15', 'AM');
    await page
      .getByRole('button', { name: 'Save changes', exact: true })
      .click();
    await page
      .getByRole('button', { name: /A small observation, revisited/ })
      .waitFor();
    await page
      .getByRole('heading', { name: 'August 2026', exact: true })
      .waitFor();
    await context.setOffline(true);
    await openEditor();
    await composer.fill('Captured without a connection');
    await page
      .getByRole('button', { name: 'Save thought', exact: true })
      .click();
    await page
      .getByRole('button', { name: /Captured without a connection/ })
      .waitFor();
    await context.setOffline(false);
    await page.waitForFunction(async () => {
      const response = await fetch('/api/writing');
      const result = (await response.json()) as {
        writing: { content: string }[];
      };
      return result.writing?.some(
        (entry: { content: string }) =>
          entry.content === 'Captured without a connection',
      );
    });
    await page.reload();
    await page
      .getByRole('button', { name: /A small observation, revisited/ })
      .waitFor();
    assert.equal(await composer.count(), 0);
    assert.equal(
      await page
        .getByRole('searchbox', { name: 'Search writing', exact: true })
        .count(),
      0,
    );
    await page
      .getByRole('button', { name: 'Search writing', exact: true })
      .waitFor();
    const row = page.getByRole('button', {
      name: /A small observation, revisited/,
    });
    assert.match(await row.innerText(), /8:15 AM/);
    const content = page.getByText('A small observation, revisited', {
      exact: true,
    });
    assert.equal(await row.getAttribute('aria-expanded'), 'false');
    assert.equal(await content.count(), 0);
    await row.click();
    await content.waitFor();
    assert.equal(await row.getAttribute('aria-expanded'), 'true');
    await page.screenshot({
      path: `outputs/writing/${variant}-expanded.png`,
      fullPage: true,
      animations: 'disabled',
    });
    await row.click();
    await content.waitFor({ state: 'hidden' });
    await page.screenshot({
      path: `outputs/writing/${variant}.png`,
      fullPage: true,
      animations: 'disabled',
    });
    await page.evaluate(() => {
      localStorage.setItem('myactivity-theme', 'light');
      window.dispatchEvent(new Event('myactivity-theme-change'));
    });
    await page.waitForFunction(
      () => !document.documentElement.classList.contains('dark'),
    );
    await page.screenshot({
      path: `outputs/writing/${variant}-light.png`,
      fullPage: true,
      animations: 'disabled',
    });
    if (desktop) {
      await page
        .getByRole('button', { name: 'Expand sidebar', exact: true })
        .click();
      await page.setViewportSize({ width: 1100, height: 700 });
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
      );
      await page.screenshot({
        path: 'outputs/writing/desktop-sidebar.png',
        fullPage: true,
        animations: 'disabled',
      });
      await page.setViewportSize({ width, height: 900 });
    }
    await openEditor();
    if (desktop) {
      await composer.fill('A draft across layouts');
      await page.setViewportSize({ width: 960, height: 900 });
      await page
        .getByRole('dialog', { name: 'Write a thought', exact: true })
        .waitFor();
      assert.equal(await composer.inputValue(), 'A draft across layouts');
      await page.setViewportSize({ width, height: 900 });
      await page
        .getByRole('dialog', { name: 'Write a thought', exact: true })
        .waitFor();
      assert.equal(await composer.inputValue(), 'A draft across layouts');
    }
    await page.screenshot({
      path: `outputs/writing/${variant}-editor.png`,
      fullPage: true,
      animations: 'disabled',
    });
    await page
      .getByRole('button', { name: 'Thought date', exact: true })
      .click();
    const datePopup = page.getByRole('dialog', {
      name: 'Choose date',
      exact: true,
    });
    await datePopup.waitFor();
    await page.screenshot({
      path: `outputs/writing/${variant}-calendar.png`,
      fullPage: true,
      animations: 'disabled',
    });
    const popupBounds = await datePopup.boundingBox();
    assert(
      popupBounds &&
        popupBounds.x >= 0 &&
        popupBounds.x + popupBounds.width <= width + 1,
    );
    await page.keyboard.press('Escape');
    await datePopup.waitFor({ state: 'hidden' });
    await page.getByRole('button', { name: /^Thought time:/ }).click();
    await page
      .getByRole('dialog', {
        name: 'Choose a 12-hour thought time',
        exact: true,
      })
      .waitFor();
    await page.screenshot({
      path: `outputs/writing/${variant}-time.png`,
      fullPage: true,
      animations: 'disabled',
    });
    await page.keyboard.press('Escape');
    assert.equal(await composer.isVisible(), true);
    await page
      .getByRole('button', { name: 'Close', exact: true })
      .last()
      .click();
    await composer.waitFor({ state: 'hidden' });
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
    );
    const searchRun = `${width}-${Date.now()}`;
    const searchNotes = [
      {
        id: `search-exact-${searchRun}`,
        content:
          'Finding courage\n\n**Overcoming fear** starts with one small action. I can **focus** on what is within reach.',
        date: '2024-01-01',
      },
      {
        id: `search-dispersed-${searchRun}`,
        content:
          'A longer reflection\n\nOvercoming ' +
          'small distractions and ordinary moments '.repeat(14) +
          'fear takes patience.',
        date: '2026-10-24',
      },
      {
        id: `search-typo-${searchRun}`,
        content:
          'A hurried thought\n\nOvercomng feer felt easier after taking the first step.',
        date: '2026-10-23',
      },
      {
        id: `search-unicode-${searchRun}`,
        content:
          'A morning at the café\n\nNaïve plans sometimes become wonderful memories.',
        date: '2026-10-22',
      },
      {
        id: `search-unrelated-${searchRun}`,
        content: 'I bought a notebook today.',
        date: '2026-10-21',
      },
    ];
    for (const note of searchNotes) {
      const response = await context.request.post(base + '/api/writing', {
        headers: { Origin: base },
        data: {
          ...note,
          time: '10:30',
          createdAt: note.date + 'T05:00:00.000Z',
        },
      });
      assert.equal(response.status(), 201);
    }
    await page.reload();
    await page.getByRole('button', { name: /Finding courage/ }).waitFor();
    const search = page.getByRole('searchbox', {
      name: 'Search writing',
      exact: true,
    });
    async function openSearch() {
      if (!(await search.isVisible())) {
        await page
          .getByRole('button', { name: 'Search writing', exact: true })
          .click();
        await page.waitForFunction(
          () =>
            document.activeElement instanceof HTMLInputElement &&
            document.activeElement.getAttribute('aria-label') ===
              'Search writing',
        );
      } else await search.focus();
      await search.waitFor();
      assert.equal(
        await search.evaluate((element) => !!element.closest('header')),
        true,
      );
      assert.equal(
        await page
          .getByRole('dialog', { name: 'Search writing', exact: true })
          .count(),
        0,
      );
      assert.equal(
        await search.evaluate((element) => element === document.activeElement),
        true,
      );
    }
    async function searchFor(query: string) {
      await openSearch();
      await search.fill(query);
      await search.press('Enter');
      assert.equal(await search.isVisible(), true);
    }
    const searchResults = page.getByRole('list', {
      name: 'Search results',
      exact: true,
    });
    await searchFor('overcoming fear');
    await searchResults.getByRole('listitem').nth(2).waitFor();
    assert.equal(await searchResults.getByRole('listitem').count(), 3);
    assert.match(
      (await searchResults
        .getByRole('button')
        .first()
        .getAttribute('aria-label')) ?? '',
      /Finding courage/,
    );
    assert(
      (await searchResults.locator('mark').allTextContents()).some(
        (text) => text.toLowerCase() === 'fear',
      ),
    );
    await page.screenshot({
      path: `outputs/writing/${variant}-search.png`,
      fullPage: true,
      animations: 'disabled',
    });
    await searchResults
      .getByRole('button', { name: /Finding courage/ })
      .click();
    const expandedSearch = searchResults
      .getByRole('listitem')
      .first()
      .locator('[data-slot="collapsible-content"]');
    await expandedSearch.waitFor();
    assert.equal(await expandedSearch.locator('strong mark').count(), 2);
    await page.screenshot({
      path: `outputs/writing/${variant}-search-expanded.png`,
      fullPage: true,
      animations: 'disabled',
    });
    await searchFor('foucs');
    await searchResults
      .locator('mark')
      .filter({ hasText: /^focus$/i })
      .first()
      .waitFor();
    assert.equal(await searchResults.getByRole('listitem').count(), 1);
    await searchFor('cafe');
    await searchResults
      .locator('mark')
      .filter({ hasText: /^café$/i })
      .waitFor();
    assert.equal(await searchResults.getByRole('listitem').count(), 1);
    await context.setOffline(true);
    await searchFor('naive');
    await searchResults
      .locator('mark')
      .filter({ hasText: /^naïve$/i })
      .waitFor();
    await context.setOffline(false);
    await searchFor('zzzzmissing');
    await page
      .getByText('No matching entries. Try a different word.', { exact: true })
      .waitFor();
    await openSearch();
    await search.fill('');
    assert.equal(await search.inputValue(), '');
    assert.equal(
      await search.evaluate((element) => element === document.activeElement),
      true,
    );
    await page
      .getByRole('heading', { name: 'January 2024', exact: true })
      .waitFor();
    await search.fill('fear');
    await searchResults.waitFor();
    await search.press('Escape');
    await search.waitFor({ state: 'hidden' });
    await page.waitForFunction(
      () =>
        document.activeElement?.getAttribute('aria-label') === 'Search writing',
    );
    await page
      .getByRole('heading', { name: 'January 2024', exact: true })
      .waitFor();
    await openSearch();
    await search.fill('fear');
    await page
      .getByRole('button', { name: 'Close search', exact: true })
      .click();
    await search.waitFor({ state: 'hidden' });
    await page
      .getByRole('heading', { name: 'January 2024', exact: true })
      .waitFor();
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
    );
    await page
      .getByRole('button', { name: /A small observation, revisited/ })
      .click();
    async function requestDelete() {
      await page
        .getByRole('button', { name: 'Delete thought', exact: true })
        .click();
    }
    await requestDelete();
    await page
      .getByRole('button', { name: 'Keep thought', exact: true })
      .click();
    await page
      .getByRole('button', { name: /A small observation, revisited/ })
      .waitFor();
    await requestDelete();
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Delete thought', exact: true })
      .click();
    await page
      .getByRole('button', { name: /A small observation, revisited/ })
      .waitFor({ state: 'hidden' });
    await page.waitForFunction(async () => {
      const result = (await (await fetch('/api/writing')).json()) as {
        writing: { content: string }[];
      };
      return !result.writing.some((entry: { content: string }) =>
        entry.content.startsWith('A small observation, revisited'),
      );
    });
    const anonymous = await browser.newContext();
    assert.equal(
      (await anonymous.request.get(base + '/api/writing')).status(),
      401,
    );
    const blocked = await context.request.post(base + '/api/writing', {
      headers: { Origin: 'https://another-site.example' },
      data: {
        id: 'foreign-origin',
        content: 'Invalid request',
        createdAt: new Date().toISOString(),
      },
    });
    assert.equal(blocked.status(), 403);
    assert.deepEqual(errors, []);
    await anonymous.close();
    await context.close();
    console.log(`Writing flow passed at ${width}px`);
  }
} finally {
  await browser.close();
}
