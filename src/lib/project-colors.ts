export const projectText = {
  violet: 'text-[var(--project-stone)]',
  blue: 'text-[var(--project-slate)]',
  green: 'text-[var(--project-olive)]',
  orange: 'text-[var(--project-ochre)]',
  rose: 'text-[var(--project-clay)]',
} as const;
export const projectFill = {
  violet: 'bg-[var(--project-stone)]',
  blue: 'bg-[var(--project-slate)]',
  green: 'bg-[var(--project-olive)]',
  orange: 'bg-[var(--project-ochre)]',
  rose: 'bg-[var(--project-clay)]',
} as const;

// Keep stored IDs compatible with existing projects; only their presentation changes.
export const projectColorNames = {
  violet: 'Stone',
  blue: 'Slate',
  green: 'Olive',
  orange: 'Ochre',
  rose: 'Clay',
} as const;
