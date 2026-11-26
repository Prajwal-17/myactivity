'use client';

import { cn } from '@/src/lib/utils';
import { CheckIcon } from '@/src/components/ui/icons';
import { Checkbox as CheckboxPrimitive } from 'radix-ui';
import * as React from 'react';

function Checkbox({
  className,
  ...props
}: React.ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        'peer size-[18px] shrink-0 rounded-[4px] border border-completion shadow-xs transition-shadow outline-none focus-visible:border-completion focus-visible:ring-[3px] focus-visible:ring-completion/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 data-[state=checked]:border-completion data-[state=checked]:bg-completion data-[state=checked]:text-completion-foreground bg-transparent dark:bg-transparent dark:aria-invalid:ring-destructive/40 dark:data-[state=checked]:bg-completion',
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        data-slot="checkbox-indicator"
        className="grid place-content-center text-current transition-none"
      >
        <CheckIcon className="size-3.5" strokeWidth={2.5} />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}

export { Checkbox };
