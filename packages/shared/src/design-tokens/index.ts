import { darkPalettes } from './colors.generated';

export { light, dark, darkPalettes } from './colors.generated';
export type DarkPalette = keyof typeof darkPalettes;
export const defaultDarkPalette: DarkPalette = 'graphite';
export const darkPaletteOptions = [
  { id: 'graphite', label: 'Blue' },
  { id: 'lagoon', label: 'Cyan' },
  { id: 'orchid', label: 'Purple' },
  { id: 'copper', label: 'Orange' },
  { id: 'jade', label: 'Green' },
] as const satisfies readonly {
  id: DarkPalette;
  label: string;
}[];

export function readDarkPalette(value: string | null): DarkPalette {
  return (
    darkPaletteOptions.find(({ id }) => id === value)?.id ?? defaultDarkPalette
  );
}
export const spacing = {
  tight: 4,
  compact: 8,
  row: 16,
  panel: 24,
  editor: 28,
  page: 40,
} as const;
export const radius = {
  control: 10,
  panel: 12,
  dialog: 16,
  drawer: 18,
} as const;
export const motion = {
  feedback: 140,
  panel: 200,
  easeOut: [0.23, 1, 0.32, 1],
} as const;
