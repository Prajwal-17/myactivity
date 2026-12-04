// All API responses and image bytes are fixtures. No real files are read or changed.
import { mockWorkspace } from './workspace-browser.ts';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, type Page, type Locator } from 'playwright';

const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});
const baseURL = process.env.BROWSER_BASE_URL || 'http://localhost:5173';
const stamp = '2026-10-10T10:00:00Z';
const attachment = {
  id: 'diagram',
  taskId: 'review',
  fileName: 'Release diagram.png',
  contentType: 'image/png',
  size: 40000,
  createdAt: stamp,
};
const svg =
  '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1600"><rect width="1200" height="1600" fill="#24313c"/><path d="M0 0L1200 1600M1200 0L0 1600" stroke="#afd358" stroke-width="12"/><rect x="250" y="500" width="700" height="500" fill="#e6e8ea"/><text x="420" y="770" font-size="48" fill="#17222d">Release diagram</text></svg>';

async function transform(page: Page) {
  return page
    .getByRole('dialog', { name: 'Viewing Release diagram.png', exact: true })
    .getByRole('img', { name: 'Release diagram.png', exact: true })
    .evaluate((node) => {
      const matrix = new DOMMatrix(getComputedStyle(node).transform);
      return { scale: matrix.a, x: matrix.e, y: matrix.f };
    });
}
async function settle(page: Page) {
  await page.waitForTimeout(180);
}

async function paintedColor(
  locator: Locator,
  property: 'color' | 'backgroundColor',
) {
  return locator.evaluate((element, property) => {
    // Normalize equivalent RGB and color-mix/OKLab computed serializations.
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const context = canvas.getContext('2d')!;
    context.fillStyle = getComputedStyle(element)[property];
    context.fillRect(0, 0, 1, 1);
    return Array.from(context.getImageData(0, 0, 1, 1).data);
  }, property);
}

await mkdir('outputs/attachments', { recursive: true });
try {
  for (const [width, theme] of [1280, 390, 320].flatMap((width) =>
    ['dark', 'light'].map((theme) => [width, theme] as const),
  )) {
    const capture = theme === 'dark' ? String(width) : `${width}-light`;
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      hasTouch: width <= 760,
      isMobile: width <= 760,
      serviceWorkers: 'block',
      reducedMotion: theme === 'light' ? 'reduce' : 'no-preference',
    });
    const page = await context.newPage();
    await page.addInitScript(
      (value) => localStorage.setItem('myactivity-theme', value),
      theme,
    );
    const activate = (button: Locator) =>
      width <= 760 ? button.tap() : button.click();
    page.setDefaultTimeout(15000);
    page.setDefaultNavigationTimeout(60000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    let outcome: 'error' | 'success' | 'empty' = 'error';
    let calls = 0;
    let release: (() => void) | undefined;
    await mockWorkspace(page, async (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path === '/api/me')
        return route.fulfill({
          json: { user: { id: 'demo', email: 'review@example.test' } },
        });
      if (path === '/api/projects')
        return route.fulfill({ json: { projects: [] } });
      if (path === '/api/tasks')
        return route.fulfill({
          json: {
            hasAttachments: { review: true },
            tasks: [
              {
                id: 'review',
                title: 'Review attachments',
                notes: '',
                parentId: null,
                projectId: null,
                date: null,
                undatedList: 'someday',
                time: null,
                completedAt: null,
                position: 0,
                createdAt: stamp,
                updatedAt: stamp,
              },
            ],
          },
        });
      if (path === '/api/tasks/review/attachments') {
        calls++;
        if (calls === 2)
          await new Promise<void>((resolve) => {
            release = resolve;
          });
        return outcome === 'error'
          ? route.fulfill({
              status: calls === 1 ? 500 : 403,
              json: {
                error:
                  calls === 1
                    ? 'Files are temporarily unavailable. Try again.'
                    : 'Could not access these files. Please retry.',
              },
            })
          : route.fulfill({
              json: {
                attachments:
                  outcome === 'empty'
                    ? []
                    : [
                        attachment,
                        {
                          ...attachment,
                          id: 'notes',
                          fileName: 'Release notes.pdf',
                          contentType: 'application/pdf',
                        },
                      ],
              },
            });
      }
      if (path.endsWith('/download'))
        return route.fulfill({ contentType: 'image/svg+xml', body: svg });
      assert.fail(
        `Unexpected API request: ${route.request().method()} ${path}`,
      );
    });
    await page.goto(baseURL + '/someday', { waitUntil: 'domcontentloaded' });
    const task = page
      .locator('[data-task-id="review"]')
      .locator('[data-task-main]');
    assert.match(
      (await task.getAttribute('aria-description'))!,
      /Has attachments/,
    );
    await task.press('Enter');
    const form = page.locator('.task-editor-form');
    const panel = form.locator(
      'section[aria-labelledby="task-attachments-title"]',
    );
    await panel.scrollIntoViewIfNeeded();
    await panel.getByRole('alert').waitFor();
    assert.match(await panel.innerText(), /Couldn’t load attachments/);
    await panel.screenshot({
      path: `outputs/attachments/error-${capture}.png`,
    });
    assert.equal(
      await panel.getByText('No files attached yet.', { exact: true }).count(),
      0,
    );
    await panel.getByRole('button', { name: 'Retry', exact: true }).click();
    const skeleton = panel.getByRole('status', {
      name: 'Loading attachments',
      exact: true,
    });
    await skeleton.waitFor();
    assert.equal(await skeleton.innerText(), '');
    await skeleton.screenshot({
      path: `outputs/attachments/loading-${capture}.png`,
    });
    assert.equal(
      await panel
        .getByRole('button', { name: 'Add files', exact: true })
        .count(),
      0,
    );
    assert.equal(await panel.getByRole('alert').count(), 0);
    await page.waitForFunction(
      () =>
        document
          .querySelector('[aria-labelledby="task-attachments-title"]')
          ?.getAttribute('aria-busy') === 'true',
    );
    assert(release);
    release();
    await panel.getByRole('alert').waitFor();
    assert.match(await panel.innerText(), /Could not access these files/);
    outcome = 'success';
    await panel.getByRole('button', { name: 'Retry', exact: true }).click();
    const thumbnail = panel.getByRole('button', {
      name: 'View Release diagram.png',
      exact: true,
    });
    await thumbnail.waitFor();
    const fileTextSizes = await thumbnail
      .locator('span.block')
      .evaluateAll((nodes) =>
        nodes.map((node) => getComputedStyle(node).fontSize),
      );
    assert.deepEqual(fileTextSizes, ['12px', '12px']);
    await skeleton.waitFor({ state: 'hidden' });
    assert.equal(calls, 3);
    assert.equal(await panel.getByRole('alert').count(), 0);
    assert.equal(
      await panel
        .getByRole('link', { name: 'Download Release notes.pdf', exact: true })
        .count(),
      1,
    );
    await thumbnail.click();
    const viewer = page.getByRole('dialog', {
      name: 'Viewing Release diagram.png',
      exact: true,
    });
    await viewer
      .getByRole('img', { name: 'Release diagram.png', exact: true })
      .waitFor();
    await page.waitForFunction(
      () =>
        (
          document.querySelector(
            'img[alt="Release diagram.png"][draggable="false"]',
          ) as HTMLImageElement | null
        )?.naturalWidth === 1200,
    );
    assert.deepEqual(
      await paintedColor(viewer, 'backgroundColor'),
      [0, 0, 0, 255],
      'The image backdrop stays black in both themes',
    );
    assert.deepEqual(
      await paintedColor(
        viewer.locator('[data-image-toolbar]'),
        'backgroundColor',
      ),
      [0, 0, 0, 179],
    );
    assert.deepEqual(
      await paintedColor(
        viewer.getByRole('button', { name: 'Close image', exact: true }),
        'color',
      ),
      [255, 255, 255, 191],
    );
    const zoomIn = viewer.getByRole('button', { name: 'Zoom in', exact: true });
    const zoomOut = viewer.getByRole('button', {
      name: 'Zoom out',
      exact: true,
    });
    const reset = viewer.getByRole('button', {
      name: 'Reset image',
      exact: true,
    });
    const level = viewer.getByRole('status', {
      name: 'Zoom level',
      exact: true,
    });
    assert.equal(await level.innerText(), '100%');
    assert.equal(await zoomOut.isDisabled(), true);
    assert.equal(
      await viewer
        .getByRole('button', { name: 'Pan left', exact: true })
        .isDisabled(),
      true,
    );
    // Single taps/clicks provide every gesture operation.
    for (let i = 0; i < 4; i++) await activate(zoomIn);
    await settle(page);
    assert.equal(await level.innerText(), '300%');
    for (const [name, axis] of [
      ['Pan left', 'x'],
      ['Pan up', 'y'],
    ] as const) {
      await activate(viewer.getByRole('button', { name, exact: true }));
      await settle(page);
      assert((await transform(page))[axis] < 0);
    }
    for (const name of ['Pan right', 'Pan down'])
      await activate(viewer.getByRole('button', { name, exact: true }));
    await settle(page);
    assert.deepEqual(await transform(page), { scale: 3, x: 0, y: 0 });
    await activate(reset);
    await settle(page);
    assert.deepEqual(await transform(page), { scale: 1, x: 0, y: 0 });
    // Shortcuts work while any viewer control has focus, including the top bar.
    await viewer
      .getByRole('button', { name: 'Close image', exact: true })
      .focus();
    for (let i = 0; i < 4; i++) await page.keyboard.press('+');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowUp');
    await settle(page);
    assert.deepEqual(await transform(page), { scale: 3, x: -80, y: -80 });
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('-');
    await settle(page);
    assert.equal(await level.innerText(), '250%');
    assert.equal(await level.getAttribute('aria-live'), 'polite');
    await page.keyboard.press('Home');
    await settle(page);
    assert.deepEqual(await transform(page), { scale: 1, x: 0, y: 0 });
    for (let i = 0; i < 12; i++) await page.keyboard.press('+');
    await settle(page);
    assert.equal(await level.innerText(), '500%');
    assert.equal(await zoomIn.isDisabled(), true);
    for (let i = 0; i < 20; i++) await page.keyboard.press('Shift+ArrowLeft');
    await settle(page);
    const atEdge = await transform(page);
    await page.keyboard.press('ArrowLeft');
    await settle(page);
    assert.deepEqual(
      await transform(page),
      atEdge,
      'Panning remains within image bounds',
    );
    await page.keyboard.press('0');
    await settle(page);
    if (width > 760) {
      await viewer
        .getByRole('img', { name: 'Release diagram.png', exact: true })
        .hover();
      await page.mouse.wheel(0, -500);
      await settle(page);
      assert((await transform(page)).scale > 1);
      const bounds = (await viewer
        .getByRole('img', { name: 'Release diagram.png', exact: true })
        .boundingBox())!;
      await page.mouse.move(
        bounds.x + bounds.width / 2,
        bounds.y + bounds.height / 2,
      );
      await page.mouse.down();
      await page.mouse.move(width / 2 + 80, 530, { steps: 8 });
      await page.mouse.up();
      await settle(page);
      assert.notEqual((await transform(page)).y, 0, 'Mouse drag still pans');
    } else {
      const session = await context.newCDPSession(page);
      const centerX = width / 2;
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [
          { x: centerX - 30, y: 440, id: 1 },
          { x: centerX + 30, y: 440, id: 2 },
        ],
      });
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [
          { x: centerX - 90, y: 440, id: 1 },
          { x: centerX + 90, y: 440, id: 2 },
        ],
      });
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      });
      await settle(page);
      assert(
        (await transform(page)).scale > 1,
        'Native Chromium touch pinch still zooms',
      );
      await session.detach();
    }
    await mkdir('outputs/attachments', { recursive: true });
    await page.screenshot({
      path: `outputs/attachments/viewer-${capture}.png`,
    });
    for (const button of await viewer
      .getByRole('group', { name: 'Image controls', exact: true })
      .getByRole('button')
      .all()) {
      const bounds = (await button.boundingBox())!;
      assert(bounds.width >= 40 && bounds.height >= 40);
      assert(bounds.x >= 0 && bounds.x + bounds.width <= width);
    }
    await page.keyboard.press('Escape');
    await viewer.waitFor({ state: 'hidden' });
    assert(
      await thumbnail.evaluate((node) => node === document.activeElement),
      'Closing restores focus to the image thumbnail',
    );
    const deleteFile = panel.getByRole('button', {
      name: 'Delete Release diagram.png',
      exact: true,
    });
    await deleteFile.click();
    const confirmation = page.getByRole('alertdialog', {
      name: 'Delete this attachment?',
      exact: true,
    });
    await confirmation.waitFor();
    const keepFile = confirmation.getByRole('button', { name: 'Keep file' });
    await keepFile.and(page.locator(':focus')).waitFor();
    await page.keyboard.press('Shift+Tab');
    assert(
      await confirmation.evaluate((element) =>
        element.contains(document.activeElement),
      ),
    );
    await keepFile.click();
    await confirmation.waitFor({ state: 'hidden' });
    await form.getByLabel('Task name', { exact: true }).focus();
    await form.getByLabel('Task name', { exact: true }).press('Escape');
    await form.waitFor({ state: 'hidden' });
    outcome = 'empty';
    await task.press('Enter');
    await panel.getByText('No files attached yet.', { exact: true }).waitFor();
    assert.equal(await panel.getByRole('alert').count(), 0);
    assert.equal(await panel.getByRole('list').count(), 0);
    assert.deepEqual(errors, []);
    console.log(
      `PASS attachments ${width}px ${theme}: failed/loading/empty/retry, buttons, keyboard, bounds, wheel/drag or touch pinch, focus`,
    );
    await context.close();
  }
} finally {
  await browser.close();
}
