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
function readDeclarations(block: string): Palette {
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, key, value]) => [
      key,
      value.trim(),
    ]),
  );
}
function readPalette(selector: RegExp): Palette {
  const block = css.match(selector)?.[1];
  if (!block) throw new Error('Missing palette: ' + selector);
  return readDeclarations(block);
}
function resolveColors(values: Palette): Palette {
  function resolve(key: string, visited = new Set<string>()): string {
    if (!values[key] || visited.has(key))
      throw new Error('Invalid color reference: ' + key);
    visited.add(key);
    return values[key].startsWith('var(')
      ? resolve(values[key].slice(6, -1), visited)
      : color(values[key]);
  }
  return Object.fromEntries(
    Object.keys(values)
      .filter((key) => /^(#|oklch\(|var\()/.test(values[key]))
      .map((key) => [key, resolve(key)]),
  );
}
// Only color declarations, not shadows (which also start with OKLCH), belong in
// the native palette. Shadows begin with a length in the shared source.
const lightTokens = readPalette(/:root\s*\{([^}]+)\}/);
const darkTokens = { ...lightTokens, ...readPalette(/\.dark\s*\{([^}]+)\}/) };
const light = resolveColors(lightTokens);
const dark = resolveColors(darkTokens);
const alternatives = [
  ...css.matchAll(/\.dark\[data-palette='([a-z-]+)'\]\s*\{([^}]+)\}/g),
].map(
  ([, name, block]) =>
    [
      name,
      resolveColors({ ...darkTokens, ...readDeclarations(block) }),
    ] as const,
);
const generated =
  '// Generated from styles/tokens.css. Run pnpm --filter @myactivity/shared generate.\n';
const declaration = (name: string, palette: Palette): string =>
  'const ' +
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
    generated +
    'export ' +
    declaration('light', light) +
    'export ' +
    declaration('dark', dark) +
    alternatives.map(([name, palette]) => declaration(name, palette)).join('') +
    'export const darkPalettes = {\n  graphite: dark,\n' +
    alternatives.map(([name]) => '  ' + name + ',\n').join('') +
    '} as const;\n',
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
    '\n  }\n}\n@theme {\n  --font-sans: Geist_400Regular;\n  --font-medium: Geist_500Medium;\n  --font-semibold: Geist_600SemiBold;\n}\n',
};
for (const [name, value] of Object.entries(files)) {
  if (process.argv.includes('--check')) {
    if (readFileSync(new URL(name, root), 'utf8') !== value)
      throw new Error(name + ' is stale. Regenerate native colors.');
  } else writeFileSync(new URL(name, root), value);
}
