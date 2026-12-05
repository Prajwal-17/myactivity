import { cn } from '@/src/lib/utils';
import { CheckIcon } from '@/src/components/ui/icons';
import { Checkbox as CheckboxPrimitive } from 'radix-ui';
import * as React from 'react';
import { controlFocus } from './styles';

function Checkbox({
  className,
  ...props
}: React.ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        'peer grid size-[18px] shrink-0 place-items-center rounded-(--ui-radius-checkbox) border border-(--ui-checkbox-edge) bg-transparent transition-[background-color,border-color,box-shadow] duration-feedback hover:enabled:bg-(--ui-hover) active:enabled:bg-(--ui-pressed) disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-(--ui-invalid-edge) aria-invalid:focus-visible:ring-(--ui-danger-focus) data-[state=checked]:border-completion data-[state=checked]:bg-completion data-[state=checked]:text-completion-foreground data-[state=checked]:hover:enabled:bg-completion/90 data-[state=checked]:active:enabled:bg-completion/80 data-[state=indeterminate]:border-(--ui-focus) data-[state=indeterminate]:bg-(--ui-selected) data-[state=indeterminate]:text-(--ui-selected-ink)',
        controlFocus,
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        forceMount
        aria-hidden="true"
        data-slot="checkbox-indicator"
        className="grid place-content-center text-current data-[state=unchecked]:opacity-0"
      >
        <CheckIcon
          className="size-3 in-[[data-state=indeterminate]]:hidden"
          strokeWidth={2.75}
        />
        <span
          aria-hidden="true"
          className="hidden h-0.5 w-2 rounded-full bg-current in-[[data-state=indeterminate]]:block"
        />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}

export { Checkbox };
