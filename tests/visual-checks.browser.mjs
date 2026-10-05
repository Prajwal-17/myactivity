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
    return {
      body: contrast('foreground', 'background'),
      secondary: contrast('muted-foreground', 'popover'),
      primary: contrast('primary-foreground', 'primary'),
      selection: contrast('primary-text', 'primary-soft'),
      destructiveText: contrast('destructive-foreground', 'popover'),
      destructive:
        (destructive + 0.05) / (luminance(token('destructive')) + 0.05),
    };
  });
  for (const [name, ratio] of Object.entries(ratios))
    assert(
      ratio >= 4.5,
      `${name} contrast ${ratio.toFixed(2)}:1 is below 4.5:1`,
    );
  return ratios;
}
