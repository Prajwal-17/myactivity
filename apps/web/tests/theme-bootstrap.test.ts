import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { dark, light } from '@myactivity/shared/design-tokens';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const tokens = readFileSync(
  new URL(
    '../../../packages/shared/src/design-tokens/styles/tokens.css',
    import.meta.url,
  ),
  'utf8',
);
const plannerCanvases = [
  ...tokens.matchAll(/--planner-canvas:\s*(#[0-9a-f]{6})/g),
].map((match) => match[1]);
const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
if (!script) throw new Error('Missing prepaint script');

function bootstrap(
  values: Record<string, string>,
  systemDark: boolean,
  denied = false,
  pathname = '/calendar',
) {
  let appliedDark = false;
  let color = '';
  const root = {
    classList: {
      toggle: (_name: string, value: boolean) => {
        appliedDark = value;
      },
    },
    style: { colorScheme: '' },
    toggleAttribute: () => {},
  };
  runInNewContext(script!, {
    localStorage: {
      getItem: (key: string) => {
        if (denied) throw new Error('denied');
        return values[key] ?? null;
      },
    },
    window: {
      matchMedia: () => ({ matches: systemDark }),
      location: { pathname },
    },
    document: {
      documentElement: root,
      querySelector: () => ({
        setAttribute: (_key: string, value: string) => {
          color = value;
        },
      }),
    },
  });
  return { appliedDark, scheme: root.style.colorScheme, color };
}

describe('theme prepaint', () => {
  it('defaults to the system and uses the current Calendar canvas', () => {
    expect(bootstrap({}, true)).toEqual({
      appliedDark: true,
      scheme: 'dark',
      color: dark.background,
    });
    expect(bootstrap({}, false)).toEqual({
      appliedDark: false,
      scheme: 'light',
      color: light.background,
    });
  });
  it('uses the planner canvas for planner routes', () => {
    expect(plannerCanvases).toHaveLength(2);
    expect(bootstrap({}, false, false, '/today').color).toBe(
      plannerCanvases[0],
    );
    expect(bootstrap({}, true, false, '/projects/work').color).toBe(
      plannerCanvases[1],
    );
    expect(bootstrap({}, true, false, '/calendar').color).toBe(dark.background);
  });
  it('honors explicit and legacy preferences and survives denied storage', () => {
    expect(bootstrap({ 'todo-theme': 'light' }, true).scheme).toBe('light');
    expect(
      bootstrap({ 'myactivity-theme': 'dark', 'todo-theme': 'light' }, false)
        .scheme,
    ).toBe('dark');
    expect(bootstrap({ 'myactivity-theme': 'system' }, false).scheme).toBe(
      'light',
    );
    expect(bootstrap({}, true, true).scheme).toBe('dark');
  });
});
