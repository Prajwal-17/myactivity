import { Command as CommandPrimitive } from 'cmdk';
import { MagnifyingGlass } from './icons';
import { cn } from '@/src/lib/utils';
import type { ComponentProps } from 'react';

function Command({
  className,
  ...props
}: ComponentProps<typeof CommandPrimitive>) {
  return (
    <CommandPrimitive
      filter={(value, search, keywords) => {
        const text = (keywords?.length ? keywords : [value])
          .join(' ')
          .toLowerCase();
        return search
          .trim()
          .toLowerCase()
          .split(/\s+/)
          .every((term) => text.includes(term))
          ? 1
          : 0;
      }}
      className={cn('flex min-h-0 w-full flex-col text-(--ui-ink)', className)}
      {...props}
    />
  );
}

function CommandInput({
  className,
  ...props
}: ComponentProps<typeof CommandPrimitive.Input>) {
  return (
    <div className="flex shrink-0 items-center gap-2.5 border-b border-(--ui-edge) px-3.5">
      <MagnifyingGlass
        className="size-4 shrink-0 text-(--ui-muted)"
        aria-hidden="true"
      />
      <CommandPrimitive.Input
        className={cn(
          'h-10 w-full min-w-0 bg-transparent text-sm caret-(--ui-selected-ink) outline-none selection:bg-(--ui-selected) selection:text-(--ui-selected-ink) placeholder:text-(--ui-muted) disabled:opacity-50 max-mobile:text-base',
          className,
        )}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        {...props}
      />
    </div>
  );
}

function CommandList({
  className,
  ...props
}: ComponentProps<typeof CommandPrimitive.List>) {
  return (
    <CommandPrimitive.List
      className={cn(
        'max-h-80 min-h-0 overflow-y-auto overscroll-contain p-(--ui-container-inset) scroll-p-(--ui-container-inset) [--ui-container-inset:0.25rem] [--ui-container-radius:var(--ui-radius-panel)]',
        className,
      )}
      {...props}
    />
  );
}

function CommandGroup({
  className,
  ...props
}: ComponentProps<typeof CommandPrimitive.Group>) {
  return (
    <CommandPrimitive.Group
      className={cn(
        '[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-(--ui-muted)',
        className,
      )}
      {...props}
    />
  );
}

function CommandItem({
  className,
  ...props
}: ComponentProps<typeof CommandPrimitive.Item>) {
  return (
    <CommandPrimitive.Item
      className={cn(
        'relative flex min-h-8 cursor-pointer items-center gap-2 rounded-inset px-2 py-1.5 text-sm outline-none data-[selected=true]:bg-(--ui-menu-hover) data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0 max-mobile:min-h-11',
        className,
      )}
      {...props}
    />
  );
}

function CommandEmpty({
  className,
  ...props
}: ComponentProps<typeof CommandPrimitive.Empty>) {
  return (
    <CommandPrimitive.Empty
      className={cn(
        'px-4 py-8 text-center text-xs text-(--ui-muted)',
        className,
      )}
      {...props}
    />
  );
}

export {
  Command,
  CommandInput,
  CommandList,
  CommandGroup,
  CommandItem,
  CommandEmpty,
};
