// Motion's JavaScript API expects seconds and a numeric Bezier tuple. Read the
// web tokens from the actual composer so CSS and JavaScript share their values.
export function composerMotion(element: HTMLElement) {
  const tokens = getComputedStyle(element);
  const duration = (name: string) =>
    Number.parseFloat(tokens.getPropertyValue(name)) / 1000;
  const [x1, y1, x2, y2] = tokens
    .getPropertyValue('--motion-ease-composer-expand')
    .trim()
    .slice('cubic-bezier('.length, -1)
    .split(',')
    .map(Number);

  return {
    expand: {
      duration: duration('--motion-duration-composer-expand'),
      ease: [x1, y1, x2, y2] as [number, number, number, number],
    },
    reveal: {
      duration: duration('--motion-duration-composer-reveal'),
      ease: 'easeOut' as const,
    },
  };
}
