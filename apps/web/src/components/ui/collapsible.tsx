import { Collapsible as CollapsiblePrimitive } from 'radix-ui';
import { cn } from '@/src/lib/utils';
import { buttonFocus } from './styles';

function Collapsible({
  ...props
}: React.ComponentProps<typeof CollapsiblePrimitive.Root>) {
  return <CollapsiblePrimitive.Root data-slot="collapsible" {...props} />;
}

function CollapsibleTrigger({
  className,
  ...props
}: React.ComponentProps<typeof CollapsiblePrimitive.CollapsibleTrigger>) {
  return (
    <CollapsiblePrimitive.CollapsibleTrigger
      data-slot="collapsible-trigger"
      className={cn(
        'inline-flex min-h-8 items-center gap-1.5 rounded-md border-0 bg-transparent text-sm font-medium text-muted-foreground shadow-none transition-colors duration-feedback hover:text-foreground [&>svg:last-child]:size-3 [&>svg:last-child]:shrink-0 [&>svg:last-child]:transition-transform [&>svg:last-child]:duration-panel [&>svg:last-child]:ease-out data-[state=closed]:[&>svg:last-child]:-rotate-90',
        buttonFocus,
        'focus-visible:ring-inset focus-visible:ring-(--ui-focus)',
        className,
      )}
      {...props}
    />
  );
}

function CollapsibleContent({
  ...props
}: React.ComponentProps<typeof CollapsiblePrimitive.CollapsibleContent>) {
  return (
    <CollapsiblePrimitive.CollapsibleContent
      data-slot="collapsible-content"
      {...props}
    />
  );
}

export { Collapsible, CollapsibleContent, CollapsibleTrigger };
