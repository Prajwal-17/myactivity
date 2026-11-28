export { light, dark } from './colors.generated';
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
