// Adapted from React Native Reusables (MIT); see NOTICE.md.
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/utils';
import * as CheckboxPrimitive from '@rn-primitives/checkbox';
import { Check } from 'lucide-react-native';
import { Platform, View } from 'react-native';

const DEFAULT_HIT_SLOP = 0;

function Checkbox({
  className,
  checkedClassName,
  indicatorClassName,
  uncheckedClassName,
  iconClassName,
  ...props
}: React.ComponentProps<typeof CheckboxPrimitive.Root> & {
  checkedClassName?: string;
  indicatorClassName?: string;
  uncheckedClassName?: string;
  iconClassName?: string;
}) {
  return (
    <CheckboxPrimitive.Root
      className={cn(
        'size-12 shrink-0 items-center justify-center',
        Platform.select({
          web: 'focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive peer cursor-default outline-none transition-shadow focus-visible:ring-[3px] disabled:cursor-not-allowed',
          native: 'overflow-hidden',
        }),
        props.checked && checkedClassName,
        props.disabled && 'opacity-50',
        className,
      )}
      hitSlop={DEFAULT_HIT_SLOP}
      {...props}
    >
      {!props.checked && (
        <View
          className={cn(
            'border-checkbox-border size-[18px] rounded-[4px] border',
            uncheckedClassName,
          )}
        />
      )}
      <CheckboxPrimitive.Indicator
        className={cn(
          'bg-completion size-[18px] rounded-[4px] items-center justify-center',
          indicatorClassName,
        )}
      >
        <Icon
          as={Check}
          size={12}
          strokeWidth={Platform.OS === 'web' ? 2.5 : 3.5}
          className={cn('text-completion-foreground', iconClassName)}
        />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}

export { Checkbox };
