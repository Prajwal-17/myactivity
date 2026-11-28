import assert from 'node:assert/strict';
import type { BrowserContext, Locator, Page } from 'playwright';
import { waitForWorkspaceResult } from './workspace-browser.ts';

type Fixture = (
  width: number,
  height: number,
  options?: { notes?: string },
) => Promise<{
  page: Page;
  state: { tasks: Array<{ id: string; notes: string }>; writes: unknown[] };
  errors: string[];
  context: BrowserContext;
}>;

const example = [
  '- A list item',
  '- [ ] A todo',
  '- [x] A completed todo',
  '',
  '1. A numbered item',
  '',
  '[Website](https://example.com)',
].join('\n');
// Earlier rich-text pastes could be saved with literal brackets and an
// autolinked URL inside the Markdown link syntax.
const legacyExample = [
  '- A list item',
  '- \\[ \\] A todo',
  '- \\[x\\] A completed todo',
  '',
  '1. A numbered item',
  '',
  '\\[Website\\]([https://example.com](https://example.com))',
].join('\n');

async function expectExample(description: Locator) {
  assert.equal(await description.getByRole('checkbox').count(), 2);
  assert.equal(
    await description.getByRole('checkbox').nth(0).isChecked(),
    false,
  );
  assert.equal(
    await description.getByRole('checkbox').nth(1).isChecked(),
    true,
  );
  assert.equal(
    await description
      .getByRole('link', { name: 'Website', exact: true })
      .getAttribute('href'),
    'https://example.com',
  );
  assert.equal(
    await description.getByText('A list item', { exact: true }).count(),
    1,
  );
  assert.equal(
    await description.getByText('A numbered item', { exact: true }).count(),
    1,
  );
}

async function paste(description: Locator, text: string, html?: string) {
  await description.evaluate(
    (element, data) => {
      const clipboard = new DataTransfer();
      clipboard.setData('text/plain', data.text);
      if (data.html) clipboard.setData('text/html', data.html);
      element.dispatchEvent(
        new ClipboardEvent('paste', {
          bubbles: true,
          cancelable: true,
          clipboardData: clipboard,
        }),
      );
    },
    { text, html },
  );
}

export async function checkDescription({
  fixture,
  openEditor,
}: {
  fixture: Fixture;
  openEditor: (page: Page, title?: string) => Promise<void>;
}) {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ]) {
    const { page, state, errors, context } = await fixture(width, height, {
      notes: width === 390 ? legacyExample : example,
    });
    await openEditor(page);
    const description = page.getByRole('textbox', {
      name: 'Notes',
      exact: true,
    });
    await expectExample(description);
    assert.equal(
      state.writes.length,
      0,
      'Opening a description must not write',
    );

    if (width === 390) {
      const title = page.getByLabel('Task name', { exact: true });
      await title.fill('Renamed task');
      const renamed = waitForWorkspaceResult(
        page,
        (call) =>
          call.operation === 'taskUpdate' &&
          call.body?.title === 'Renamed task',
      );
      await title.press('Control+Enter');
      await renamed;
      assert.equal(
        state.tasks.find((task) => task.id === 'review')?.notes,
        legacyExample,
        'Editing another field must not rewrite the saved description',
      );
      await page.reload();
      await openEditor(page, 'Renamed task');
      await expectExample(description);
    }

    await description.getByRole('checkbox').first().click();
    const saved = waitForWorkspaceResult(
      page,
      (call) => call.operation === 'taskUpdate' && call.params.id === 'review',
    );
    await page.getByLabel('Task name', { exact: true }).press('Control+Enter');
    await saved;
    await page.reload();
    await openEditor(page, width === 390 ? 'Renamed task' : undefined);
    assert.equal(
      await description.getByRole('checkbox').first().isChecked(),
      true,
    );
    assert.equal(
      await description
        .getByRole('link', { name: 'Website', exact: true })
        .getAttribute('href'),
      'https://example.com',
    );

    await description.fill('');
    await description.focus();
    await paste(
      description,
      'A list item\nA todo\nA completed todo\nWebsite',
      '<ul><li>A list item</li><li><input type="checkbox" disabled> A todo</li>' +
        '<li><input type="checkbox" checked disabled> A completed todo</li></ul>' +
        '<p><a href="https://example.com">Website</a></p>',
    );
    assert.equal(await description.getByRole('checkbox').count(), 2);
    assert.equal(
      await description.getByRole('checkbox').first().isChecked(),
      false,
    );
    assert.equal(
      await description.getByRole('checkbox').last().isChecked(),
      true,
    );
    assert.equal(
      await description
        .getByRole('link', { name: 'Website', exact: true })
        .getAttribute('href'),
      'https://example.com',
    );

    await description.fill('');
    await description.focus();
    await paste(
      description,
      example,
      `<div>${example.replaceAll('\n', '<br>')}</div>`,
    );
    await expectExample(description);

    await description.fill('');
    await description.focus();
    await paste(
      description,
      example,
      `<div>${example.replaceAll('\n', '<br>').replace('https://example.com', '<a href="https://example.com">https://example.com</a>')}</div>`,
    );
    await expectExample(description);

    await description.fill('');
    await description.focus();
    await paste(description, example);
    await expectExample(description);

    // Exercise Chromium's clipboard as well as a synthetic paste event.
    await description.fill('');
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.evaluate(async (text) => {
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/plain': new Blob([text], { type: 'text/plain' }),
          'text/html': new Blob(
            [`<div>${text.replaceAll('\n', '<br>')}</div>`],
            {
              type: 'text/html',
            },
          ),
        }),
      ]);
    }, example);
    await description.focus();
    await page.keyboard.press('Control+V');
    await expectExample(description);
    const pastedSaved = waitForWorkspaceResult(
      page,
      (call) => call.operation === 'taskUpdate' && call.params.id === 'review',
    );
    await page.getByLabel('Task name', { exact: true }).press('Control+Enter');
    await pastedSaved;
    await page.reload();
    await openEditor(page, width === 390 ? 'Renamed task' : undefined);
    assert.equal(
      await description.getByRole('checkbox').first().isChecked(),
      false,
    );
    assert.equal(
      await description.getByRole('checkbox').last().isChecked(),
      true,
    );
    assert.equal(
      await description
        .getByRole('link', { name: 'Website', exact: true })
        .getAttribute('href'),
      'https://example.com',
    );

    await description.fill('');
    await description.focus();
    await paste(
      description,
      example,
      '<ul><li>A list item <strong>with emphasis</strong></li><li>[ ] A todo</li><li>[x] A completed todo</li></ul>' +
        '<ol><li>A numbered item</li></ol><p>[Website](<a href="https://example.com">https://example.com</a>)</p>',
    );
    assert.equal(
      await description.locator('strong').innerText(),
      'with emphasis',
    );
    assert.equal(await description.getByRole('checkbox').count(), 2);
    assert.equal(
      await description.getByRole('checkbox').first().isChecked(),
      false,
    );
    assert.equal(
      await description.getByRole('checkbox').last().isChecked(),
      true,
    );
    assert.equal(
      await description
        .getByRole('link', { name: 'Website', exact: true })
        .getAttribute('href'),
      'https://example.com',
    );

    await description.fill('');
    await description.focus();
    await paste(
      description,
      '```md\n- [ ] Example\n[Website](https://example.com)\n```',
    );
    assert.equal(await description.locator('pre code').count(), 1);
    assert.equal(await description.getByRole('checkbox').count(), 0);
    assert.equal(await description.getByRole('link').count(), 0);

    await description.fill('');
    await description.focus();
    await page.keyboard.type('- A list item');
    await page.keyboard.press('Enter');
    await page.keyboard.type('[ ] A todo');
    assert.equal(
      await description.getByRole('checkbox').count(),
      1,
      'Typing a todo inside a list should create a checkbox',
    );
    assert.equal(
      await description.getByText('A list item', { exact: true }).count(),
      1,
    );

    await description.fill('');
    await description.focus();
    await paste(description, '- First\n- Second\n- Third');
    const second = description.locator('li p').nth(1);
    await second.click();
    await page.keyboard.press('Home');
    await page.keyboard.press('Shift+End');
    await page.keyboard.type('[ ] Second');
    assert.equal(await description.getByRole('checkbox').count(), 1);
    assert.equal(
      await description.locator('ul:not([data-type]) > li').count(),
      2,
    );
    assert.equal(
      await description.getByText('First', { exact: true }).count(),
      1,
    );
    assert.equal(
      await description.getByText('Third', { exact: true }).count(),
      1,
    );

    await description.fill('');
    await description.focus();
    await paste(description, '- Parent\n  - Child\n  - Sibling\n- Next');
    const child = description.getByText('Child', { exact: true });
    await child.click();
    await page.keyboard.press('Home');
    await page.keyboard.press('Shift+End');
    await page.keyboard.type('[x] Child');
    assert.equal(await description.getByRole('checkbox').count(), 1);
    assert.equal(await description.getByRole('checkbox').isChecked(), true);
    assert.equal(
      await description.getByText('Parent', { exact: true }).count(),
      1,
    );
    assert.equal(
      await description.getByText('Sibling', { exact: true }).count(),
      1,
    );
    assert.equal(
      await description.getByText('Next', { exact: true }).count(),
      1,
    );
    await description.fill('');
    await description.focus();
    await page.keyboard.type('[Website](https://example.com)');
    assert.equal(
      await description
        .getByRole('link', { name: 'Website', exact: true })
        .getAttribute('href'),
      'https://example.com',
    );
    assert.deepEqual(errors, []);
    await context.close();
    console.log(
      `PASS description ${width}px: mixed lists, checkboxes, links, paste, save and reload`,
    );
  }
}
