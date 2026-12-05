import assert from 'node:assert/strict';
import type { Page } from 'playwright';

export async function checkPalette(
  page: Page,
): Promise<Record<string, number>> {
  const ratios = await page.evaluate(() => {
    const style = getComputedStyle(document.documentElement);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const paint = canvas.getContext('2d', { willReadFrequently: true })!;
    const channels = (value: string): number[] => {
      paint.fillStyle = value;
      paint.fillRect(0, 0, 1, 1);
      return [...paint.getImageData(0, 0, 1, 1).data].slice(0, 3);
    };
    const luminance = (value: string): number => {
      const rgb = channels(value).map((channel) => {
        const s = channel / 255;
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
    };
    const token = (name: string): string =>
      style.getPropertyValue('--' + name).trim();
    const contrast = (foreground: string, background: string): number => {
      const a = luminance(token(foreground));
      const b = luminance(token(background));
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    };
    for (const name of ['primary', 'primary-text', 'ui-focus']) {
      const rgb = channels(token(name));
      if (Math.max(...rgb) - Math.min(...rgb) > 16)
        throw new Error(`The web ${name} token must use a neutral tone`);
    }
    for (const name of ['input', 'control-border', 'ring', 'completion']) {
      const ratio = contrast(name, 'popover');
      if (ratio < 3)
        throw new Error(`${name} contrast ${ratio.toFixed(2)}:1 is below 3:1`);
    }
    return {
      body: contrast('foreground', 'background'),
      secondary: contrast('muted-foreground', 'popover'),
      metadata: contrast('subtle-foreground', 'popover'),
      primary: contrast('primary-foreground', 'primary'),
      completion: contrast('completion-foreground', 'completion'),
      selection: contrast('primary-text', 'primary-soft'),
      destructiveText: contrast('destructive-foreground', 'popover'),
      destructive: contrast('ui-danger-ink', 'ui-danger'),
      destructiveHover: contrast('ui-danger-ink', 'ui-danger-hover'),
      destructivePressed: contrast('ui-danger-ink', 'ui-danger-pressed'),
      projectBlue: contrast('project-blue', 'popover'),
    } as Record<string, number>;
  });
  for (const [name, ratio] of Object.entries(ratios))
    assert(
      ratio >= 4.5,
      `${name} contrast ${ratio.toFixed(2)}:1 is below 4.5:1`,
    );
  return ratios;
}

export async function chooseAppearance(
  page: Page,
  theme: string,
): Promise<void> {
  const dark = theme === 'Dark';
  if (
    (await page.evaluate(() =>
      document.documentElement.classList.contains('dark'),
    )) === dark
  )
    return;
  const mobile = (page.viewportSize()?.width ?? 1280) <= 760;
  if (mobile) {
    await page
      .getByRole('navigation', { name: 'Mobile navigation' })
      .getByRole('button', { name: 'Profile', exact: true })
      .click();
    await page
      .getByRole('navigation', { name: 'Settings' })
      .getByRole('link', { name: 'Appearance', exact: true })
      .click();
    await setSettingsTheme(page, theme);
    await page.goBack();
    await page.goBack();
    await page.locator('.app-shell').waitFor();
    return;
  }

  if (
    (await page.locator('#desktop-sidebar').getAttribute('aria-hidden')) ===
    'true'
  )
    await page.keyboard.press('Control+b');
  await page
    .getByRole('button', {
      name: dark ? 'Switch to dark theme' : 'Switch to light theme',
      exact: true,
    })
    .click();
}

async function setSettingsTheme(page: Page, theme: string) {
  await page.getByRole('combobox', { name: 'Theme', exact: true }).click();
  await page.getByRole('option', { name: theme, exact: true }).click();
}

export async function checkAppearance(
  page: Page,
  screenshot: (name: string) => Promise<unknown>,
  installMock: (page: Page) => Promise<void>,
): Promise<void> {
  const isDark = (): Promise<boolean> =>
    page.evaluate(() => document.documentElement.classList.contains('dark'));
  const choose = (theme: string) => chooseAppearance(page, theme);
  const width = page.viewportSize()?.width ?? 1280;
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
      await page.evaluate(() => localStorage.getItem('myactivity-theme')),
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
  // A saved choice is explicit and does not change with the device theme.
  await page.emulateMedia({ colorScheme: 'light' });
  assert.equal(await isDark(), true);
  await page.emulateMedia({ colorScheme: 'dark' });
  assert.equal(await isDark(), true);
  assert.equal(await page.getByText('Use device setting').count(), 0);
  const otherTab = await page.context().newPage();
  try {
    await installMock(otherTab);
    await otherTab.goto(
      new URL('/account?section=appearance', page.url()).toString(),
      {
        waitUntil: 'domcontentloaded',
      },
    );
    await setSettingsTheme(otherTab, 'Light');
    await page.waitForFunction(
      () => !document.documentElement.classList.contains('dark'),
    );
    await otherTab.reload({ waitUntil: 'domcontentloaded' });
    const theme = otherTab.getByRole('combobox', {
      name: 'Theme',
      exact: true,
    });
    assert.equal(await theme.innerText(), 'Light');
    assert.equal(
      await otherTab.evaluate(() =>
        document.documentElement.classList.contains('dark'),
      ),
      false,
    );
    await setSettingsTheme(otherTab, 'Dark');
    await page.waitForFunction(() =>
      document.documentElement.classList.contains('dark'),
    );
  } finally {
    await otherTab.close();
  }
}
