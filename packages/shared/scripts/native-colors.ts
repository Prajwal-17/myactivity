import { readFileSync, writeFileSync } from 'node:fs';
type Palette = Record<string, string>;

const root = new URL('../src/design-tokens/', import.meta.url);
const css = readFileSync(new URL('styles/tokens.css', root), 'utf8');
const hex = (value: number): string =>
  Math.round(Math.max(0, Math.min(1, value)) * 255)
    .toString(16)
    .padStart(2, '0');
const gamma = (value: number): number =>
  value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055;
function color(value: string): string {
  if (value.startsWith('#')) return value;
  if (value.startsWith('hsl(')) {
    const [hue, saturation, lightness] = value
      .slice(4, -1)
      .split(/\s+/)
      .map(parseFloat);
    const light = lightness / 100;
    const chroma = (saturation / 100) * Math.min(light, 1 - light);
    const channel = (offset: number) => {
      const position = (offset + hue / 30) % 12;
      return (
        light - chroma * Math.max(-1, Math.min(position - 3, 9 - position, 1))
      );
    };
    return '#' + [0, 8, 4].map(channel).map(hex).join('');
  }
  if (!value.startsWith('oklch('))
    throw new Error('Unsupported native color: ' + value);
  const [l, c, hue, alpha] = value
    .slice(6, -1)
    .split(/[\s/]+/)
    .filter(Boolean)
    .map(Number);
  const a = c * Math.cos((hue * Math.PI) / 180);
  const b = c * Math.sin((hue * Math.PI) / 180);
  const ll = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const mm = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const ss = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return (
    '#' +
    [
      4.0767416621 * ll - 3.3077115913 * mm + 0.2309699292 * ss,
      -1.2684380046 * ll + 2.6097574011 * mm - 0.3413193965 * ss,
      -0.0041960863 * ll - 0.7034186147 * mm + 1.707614701 * ss,
    ]
      .map((v) => hex(gamma(v)))
      .join('') +
    (alpha === undefined ? '' : hex(alpha))
  );
}
function declarations(selector: string): Palette {
  const blocks = css.matchAll(new RegExp(selector + '\\s*\\{([^}]+)\\}', 'g'));
  return Object.fromEntries(
    Array.from(blocks).flatMap(([, block]) =>
      Array.from(
        block.matchAll(/--([\w-]+):\s*([^;]+);/g),
        ([, name, value]) => [name, value.trim()],
      ),
    ),
  );
}

const sameRoles = [
  'background',
  'foreground',
  'card',
  'popover',
  'primary',
  'primary-foreground',
  'primary-text',
  'primary-soft',
  'secondary',
  'secondary-foreground',
  'muted',
  'muted-foreground',
  'accent',
  'accent-foreground',
  'destructive',
  'destructive-foreground',
  'border',
  'input',
  'ring',
  'project-blue',
  'success',
  'completion',
  'completion-foreground',
  'overlay',
];
const webRoles = {
  ...Object.fromEntries(sameRoles.map((role) => [role, role])),
  'checkbox-border': 'ui-checkbox-edge',
  'selection-soft': 'ui-selected',
  'selection-foreground': 'ui-selected-ink',
  'list-inbox': 'task-list-inbox-icon',
  'list-today': 'task-list-today-icon',
  'list-upcoming': 'task-list-upcoming-icon',
  'list-anytime': 'task-list-anytime-icon',
  'list-someday': 'task-list-someday-icon',
  'list-all': 'task-list-all-tasks-icon',
  'logbook-completion': 'logbook-completion',
};

function nativePalette(values: Palette): Palette {
  function resolve(key: string, visited = new Set<string>()): string {
    const value = values[key];
    if (!value || visited.has(key))
      throw new Error('Invalid color reference: ' + key);
    visited.add(key);
    return value.startsWith('var(')
      ? resolve(value.slice(6, -1), visited)
      : color(value);
  }
  return Object.fromEntries(
    Object.entries(webRoles).map(([role, source]) => [role, resolve(source)]),
  );
}

const webLight = declarations(':root');
const light = nativePalette(webLight);
const dark = nativePalette({ ...webLight, ...declarations('\\.dark') });
const generated =
  '// Generated from styles/tokens.css. Run pnpm --filter @myactivity/shared generate.\n';
const declaration = (name: string, palette: Palette): string =>
  'export const ' +
  name +
  ' = {\n' +
  Object.entries(palette)
    .map(
      ([key, value]) =>
        '  ' +
        (/^[a-zA-Z]+$/.test(key) ? key : "'" + key + "'") +
        ": '" +
        value +
        "',",
    )
    .join('\n') +
  '\n} as const;\n';
const files = {
  'colors.generated.ts':
    generated + declaration('light', light) + declaration('dark', dark),
  'styles/native.css':
    '/* Generated from tokens.css; do not edit. */\n@layer theme {\n  :root {\n' +
    Object.entries({ light, dark })
      .map(
        ([theme, values]) =>
          '    @variant ' +
          theme +
          ' {\n' +
          Object.entries(values)
            .map(([key, value]) => '      --color-' + key + ': ' + value + ';')
            .join('\n') +
          '\n    }',
      )
      .join('\n') +
    '\n  }\n}\n@theme {\n  --font-sans: Inter_400Regular;\n  --font-medium: Inter_500Medium;\n  --font-semibold: Inter_600SemiBold;\n}\n',
};
for (const [name, value] of Object.entries(files)) {
  if (process.argv.includes('--check')) {
    if (readFileSync(new URL(name, root), 'utf8') !== value)
      throw new Error(name + ' is stale. Regenerate native colors.');
  } else writeFileSync(new URL(name, root), value);
}
