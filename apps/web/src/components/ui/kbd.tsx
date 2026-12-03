import { cn } from '@/src/lib/utils';

function Kbd({ className, ...props }: React.ComponentProps<'kbd'>) {
  return (
    <kbd
      data-slot="kbd"
      className={cn(
        'pointer-events-none inline-flex h-5 w-fit min-w-5 items-center justify-center gap-1 rounded-compact bg-(--ui-hover) px-1.5 font-sans text-[11px] font-medium text-(--ui-muted) select-none',
        "[&_svg:not([class*='size-'])]:size-3",
        '[[data-slot=tooltip-content]_&]:bg-(--ui-tooltip-key) [[data-slot=tooltip-content]_&]:text-(--ui-tooltip-ink)',
        className,
      )}
      {...props}
    />
  );
}

export { Kbd };
