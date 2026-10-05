import assert from 'node:assert/strict';

export async function checkPalette(page) {
  const ratios = await page.evaluate(() => {
    const style = getComputedStyle(document.documentElement);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const paint = canvas.getContext('2d', { willReadFrequently: true });
    const luminance = (value) => {
      paint.fillStyle = value;
      paint.fillRect(0, 0, 1, 1);
      const rgb = [...paint.getImageData(0, 0, 1, 1).data]
        .slice(0, 3)
        .map((channel) => {
          const s = channel / 255;
          return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        });
      return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
    };
    const token = (name) => style.getPropertyValue('--' + name).trim();
    const contrast = (foreground, background) => {
      const a = luminance(token(foreground)),
        b = luminance(token(background));
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    };
    const destructive = luminance('oklch(0.99 0 0)');
    for (const name of ['input', 'control-border', 'ring']) {
      const ratio = contrast(name, 'popover');
      if (ratio < 3)
        throw new Error(`${name} contrast ${ratio.toFixed(2)}:1 is below 3:1`);
    }
    return {
      body: contrast('foreground', 'background'),
      secondary: contrast('muted-foreground', 'popover'),
      metadata: contrast('subtle-foreground', 'popover'),
      primary: contrast('primary-foreground', 'primary'),
      selection: contrast('primary-text', 'primary-soft'),
      destructiveText: contrast('destructive-foreground', 'popover'),
      destructive:
        (destructive + 0.05) / (luminance(token('destructive')) + 0.05),
      ...Object.fromEntries(
        ['stone', 'slate', 'olive', 'ochre', 'clay'].map((name) => [
          'project-' + name,
          contrast('project-' + name, 'popover'),
        ]),
      ),
    };
  });
  for (const [name, ratio] of Object.entries(ratios))
    assert(
      ratio >= 4.5,
      `${name} contrast ${ratio.toFixed(2)}:1 is below 4.5:1`,
    );
  return ratios;
}

export async function checkAppearance(page, screenshot) {
  const choose = async (label) => {
    await page.getByRole('button', { name: 'Appearance', exact: true }).click();
    await page.getByRole('menuitemradio', { name: label, exact: true }).click();
  };
  const isDark = () =>
    page.evaluate(() => document.documentElement.classList.contains('dark'));
  const width = page.viewportSize().width;
  for (const label of ['Light', 'Dark']) {
    await choose(label);
    await page.waitForFunction(
      (dark) => document.documentElement.classList.contains('dark') === dark,
      label === 'Dark',
    );
    const ratios = await checkPalette(page);
    console.log(
      'PASS ' + label.toLowerCase() + ' palette: ' + JSON.stringify(ratios),
    );
    assert.equal(
      await page.evaluate(() => localStorage.getItem('todo-theme')),
      label.toLowerCase(),
    );
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
    );
    await screenshot(
      (width > 760 ? 'desktop' : 'mobile') + '-' + label.toLowerCase(),
    );
    await page.reload();
    await page.locator('.app-shell').waitFor();
    assert.equal(
      await isDark(),
      label === 'Dark',
      'Saved appearance must survive reload',
    );
  }
  // A saved choice overrides device changes; system mode responds live.
  await page.emulateMedia({ colorScheme: 'light' });
  assert.equal(await isDark(), true);
  await choose('Use device setting');
  await page.waitForFunction(
    () => !document.documentElement.classList.contains('dark'),
  );
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.waitForFunction(() =>
    document.documentElement.classList.contains('dark'),
  );
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.waitForFunction(
    () => !document.documentElement.classList.contains('dark'),
  );
  await page.getByRole('button', { name: 'Appearance', exact: true }).click();
  assert.equal(
    await page
      .getByRole('menuitemradio', { name: 'Use device setting', exact: true })
      .getAttribute('aria-checked'),
    'true',
  );
  const duration = await page
    .locator('[data-slot="dropdown-menu-content"]')
    .evaluate((element) =>
      parseFloat(getComputedStyle(element).animationDuration),
    );
  assert(duration < 0.001, 'Reduced motion must suppress panel movement');
  await page.keyboard.press('Escape');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const otherTab = await page.context().newPage();
  try {
    await otherTab.route('**/api/**', (route) =>
      route.fulfill({ status: 401, json: { error: 'Unauthorized' } }),
    );
    await otherTab.goto(page.url(), { waitUntil: 'networkidle' });
    await otherTab
      .getByRole('button', { name: 'Appearance', exact: true })
      .click();
    await otherTab
      .getByRole('menuitemradio', { name: 'Dark', exact: true })
      .click();
    await page.waitForFunction(() =>
      document.documentElement.classList.contains('dark'),
    );
    await otherTab.reload({ waitUntil: 'networkidle' });
    await otherTab
      .getByRole('button', { name: 'Continue with Google', exact: true })
      .waitFor();
    assert.equal(
      await otherTab.evaluate(() =>
        document.documentElement.classList.contains('dark'),
      ),
      true,
    );
    await otherTab
      .getByRole('button', { name: 'Appearance', exact: true })
      .click();
    await otherTab
      .getByRole('menuitemradio', { name: 'Light', exact: true })
      .click();
    await page.waitForFunction(
      () => !document.documentElement.classList.contains('dark'),
    );
  } finally {
    await otherTab.close();
  }
}
