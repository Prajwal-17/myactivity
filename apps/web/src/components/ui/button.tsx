import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/src/lib/utils';
import { Slot } from 'radix-ui';
import { buttonFocus } from './styles';

const buttonVariants = cva(
  [
    "inline-flex shrink-0 items-center justify-center gap-2 rounded-md border border-transparent text-sm font-medium whitespace-nowrap transition-[background-color,border-color,color,box-shadow] duration-feedback disabled:pointer-events-none disabled:opacity-50 disabled:shadow-none aria-disabled:pointer-events-none aria-disabled:opacity-50 aria-disabled:shadow-none aria-invalid:border-(--ui-invalid-edge) aria-invalid:focus-visible:ring-(--ui-danger-focus) [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
    buttonFocus,
  ],
  {
    variants: {
      variant: {
        default:
          'bg-(--ui-action) text-(--ui-action-ink) hover:bg-(--ui-action-hover) active:bg-(--ui-action-pressed) focus-visible:ring-0 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ui-ink) aria-invalid:focus-visible:outline-(--ui-danger-focus)',
        destructive:
          'bg-(--ui-danger) text-(--ui-danger-ink) hover:bg-(--ui-danger-hover) active:bg-(--ui-danger-pressed)',
        outline:
          'border-(--ui-control-edge) bg-(--ui-outline) text-(--ui-ink) contrast-more:border-(--ui-muted) hover:border-(--ui-control-edge-hover) hover:bg-(--ui-hover) active:bg-(--ui-pressed) aria-expanded:bg-(--ui-hover)',
        secondary:
          'bg-(--ui-hover) text-(--ui-ink) hover:bg-(--ui-pressed) active:bg-(--ui-pressed)',
        ghost:
          'text-(--ui-ink) hover:bg-(--ui-hover) active:bg-(--ui-pressed) aria-expanded:bg-(--ui-hover) aria-pressed:bg-(--ui-hover) aria-pressed:hover:bg-(--ui-pressed)',
        plain: 'text-(--ui-ink)',
        link: 'text-(--ui-ink) underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-9 gap-1.5 px-2.5',
        xs: "h-6 gap-1 rounded-md px-2 text-xs has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: 'h-8 gap-1 rounded-md px-2.5',
        lg: 'h-10 rounded-md px-6 has-[>svg]:px-4',
        icon: 'size-9',
        'icon-xs': "size-6 rounded-md [&_svg:not([class*='size-'])]:size-3",
        'icon-sm': 'size-8',
        'icon-lg': 'size-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

function Button({
  className,
  variant = 'default',
  size = 'default',
  asChild = false,
  ...props
}: React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot.Root : 'button';

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
