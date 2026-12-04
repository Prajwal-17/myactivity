import * as React from 'react';
import { Tabs as TabsPrimitive } from 'radix-ui';
import { cn } from '@/src/lib/utils';
import { buttonFocus, controlFocus } from './styles';

function Tabs({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      className={cn('flex flex-col gap-2', className)}
      {...props}
    />
  );
}
function TabsList({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn(
        'inline-flex w-fit items-stretch rounded-xl bg-(--ui-hover) p-(--ui-container-inset) text-(--ui-muted) [--ui-container-inset:0.25rem] [--ui-container-radius:var(--ui-radius-panel)] data-[orientation=vertical]:flex-col dark:bg-(--sidebar-accent) forced-colors:outline',
        className,
      )}
      {...props}
    />
  );
}
function TabsTrigger({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        'inline-flex min-h-6 min-w-6 flex-auto items-center justify-center gap-1.5 rounded-inset px-2 leading-5 text-sm font-medium whitespace-nowrap transition-colors duration-feedback pointer-coarse:min-h-11 pointer-coarse:min-w-11 motion-reduce:transition-none disabled:pointer-events-none disabled:opacity-50 hover:enabled:text-(--ui-ink) active:enabled:bg-(--ui-pressed) data-[state=active]:bg-(--ui-field) data-[state=active]:text-(--ui-ink) data-[state=active]:shadow-2xs data-[state=active]:active:enabled:bg-(--ui-pressed) dark:data-[state=active]:bg-background dark:data-[state=active]:shadow-none forced-colors:data-[state=active]:outline forced-colors:focus-visible:outline-2 [&_svg]:pointer-events-none [&_svg]:size-3.5 [&_svg]:shrink-0',
        buttonFocus,
        className,
      )}
      {...props}
    />
  );
}
function TabsContent({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn('flex-1', controlFocus, className)}
      {...props}
    />
  );
}
export { Tabs, TabsList, TabsTrigger, TabsContent };
