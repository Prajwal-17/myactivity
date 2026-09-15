'use client';
import { Checkbox as CheckboxPrimitive } from '@base-ui/react/checkbox';
import { CheckIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

// The interactive checkbox and drag preview use exactly the same fixed geometry.
const checkboxVisual =
  'inline-flex box-border size-[18px] min-h-[18px] min-w-[18px] max-h-[18px] max-w-[18px] shrink-0 items-center justify-center rounded-[2px] border border-checkbox-border bg-transparent text-[#202022] data-checked:border-[#c8c8cc] data-checked:bg-[#c8c8cc]';
function Tick() {
  return (
    <CheckIcon
      size={12}
      strokeWidth={2.2}
      className="size-3 shrink-0"
      aria-hidden="true"
    />
  );
}
function Checkbox({ className, ...props }: CheckboxPrimitive.Root.Props) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        checkboxVisual,
        'peer relative cursor-pointer outline-none transition-colors duration-100 hover:border-[#b0b0b5] after:absolute after:-inset-1.5 focus-visible:outline focus-visible:outline-1 focus-visible:outline-ring focus-visible:outline-offset-3 disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        data-slot="checkbox-indicator"
        className="grid place-items-center"
      >
        <Tick />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}
function CheckboxMark({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden="true"
      data-checked={checked ? '' : undefined}
      className={cn(checkboxVisual, 'check-preview')}
    >
      {checked && <Tick />}
    </span>
  );
}
export { Checkbox, CheckboxMark };
