import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

const twMerge = extendTailwindMerge({
  extend: { theme: { radius: ['compact', 'inset'] } },
});

export function cn(...values: ClassValue[]) {
  return twMerge(clsx(values));
}
