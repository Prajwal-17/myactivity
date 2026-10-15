import { expect, it } from 'vitest';
import { light, dark } from '@todo/design-tokens';

const luminance = (hex: string) => {
  const rgb = [1, 3, 5].map((offset) => {
    const value = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
};
const contrast = (foreground: string, background: string) => {
  const a = luminance(foreground),
    b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};
for (const [name, palette] of Object.entries({ light, dark })) {
  it(
    name +
      ': normal text, placeholders, project labels and filled action labels stay readable',
    () => {
      for (const role of [
        'foreground',
        'muted-foreground',
        'subtle-foreground',
        'primary-text',
        'project-violet',
        'project-blue',
        'project-green',
        'project-orange',
        'project-rose',
      ] as const) {
        expect(
          contrast(palette[role], palette.background),
          role,
        ).toBeGreaterThanOrEqual(4.5);
      }
      expect(
        contrast(palette['primary-foreground'], palette.primary),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrast(palette['completion-foreground'], palette.completion),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrast(palette['control-border'], palette.popover),
      ).toBeGreaterThanOrEqual(3);
    },
  );
}
