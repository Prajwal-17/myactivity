import { cn } from '@/src/lib/utils';
import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from 'radix-ui';
import * as React from 'react';

const badgeVariants = cva(
  'inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border border-transparent px-2 py-0.5 text-xs font-medium whitespace-nowrap transition-[color,box-shadow] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-(--ui-focus) aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3',
  {
    variants: {
      variant: {
        default:
          'bg-(--ui-selected) text-(--ui-selected-ink) [a&]:hover:bg-(--ui-hover)',
        secondary:
          'bg-(--ui-hover) text-(--ui-ink) [a&]:hover:bg-(--ui-pressed)',
        destructive:
          'bg-(--ui-danger) text-(--ui-danger-ink) [a&]:hover:bg-(--ui-danger-hover)',
        outline:
          'border-(--ui-edge) text-(--ui-ink) [a&]:hover:bg-(--ui-hover)',
        ghost: '[a&]:hover:bg-(--ui-hover) [a&]:hover:text-(--ui-ink)',
        link: 'text-(--ui-selected-ink) underline-offset-4 [a&]:hover:underline',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

function Badge({
  className,
  variant = 'default',
  asChild = false,
  ...props
}: React.ComponentProps<'span'> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : 'span';

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Badge };
