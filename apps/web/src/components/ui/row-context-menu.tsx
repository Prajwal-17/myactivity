import { ContextMenu } from 'radix-ui';
import { useEffect, useRef, useState, type ReactElement } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/src/lib/utils';
import { Kbd } from './kbd';
import {
  menuDangerState,
  menuDivider,
  menuItemState,
  menuRow,
  menuSurface,
} from './styles';

type RowAction = {
  label: string;
  icon: LucideIcon;
  run: (anchor: HTMLElement) => void;
  shortcut?: 'Delete';
  disabled?: boolean;
  destructive?: boolean;
  opensPanel?: boolean;
};

export function RowContextMenu({
  label,
  children,
  actions,
  disabled,
  nested,
}: {
  label: string;
  children: ReactElement;
  actions: RowAction[][];
  disabled?: boolean;
  nested?: boolean;
}) {
  const trigger = useRef<HTMLElement | null>(null);
  const keyboardInvoker = useRef<HTMLElement | null>(null);
  const nextAction = useRef<RowAction | null>(null);
  const outside = useRef(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const row = trigger.current;
    if (!open || !row) return;
    // Keep the synthesized tap from activating the row when a long press ends.
    const suppressRelease = (event: TouchEvent) => event.preventDefault();
    row.addEventListener('touchend', suppressRelease, {
      passive: false,
      once: true,
    });
    return () => row.removeEventListener('touchend', suppressRelease);
  }, [open]);

  function origin() {
    const row = trigger.current;
    return row?.matches('button')
      ? row
      : row?.querySelector<HTMLElement>(
          '[data-task-main], [data-subtask-main]',
        );
  }

  function selectAction(action: RowAction) {
    if (action.opensPanel) {
      nextAction.current = action;
      return;
    }
    const anchor = origin();
    if (anchor) action.run(anchor);
  }

  return (
    <ContextMenu.Root modal={false} open={open} onOpenChange={setOpen}>
      <ContextMenu.Trigger
        asChild
        ref={(node) => {
          trigger.current = node;
        }}
        data-row-context-trigger
        disabled={disabled}
        onContextMenu={(event) => {
          if (nested) event.stopPropagation();
        }}
        onPointerDown={(event) => {
          if (nested && event.pointerType !== 'mouse') event.stopPropagation();
        }}
        onClickCapture={(event) => {
          // Releasing a long press can also dispatch a click on the underlying row.
          if (
            !open ||
            !(event.target instanceof Node) ||
            !event.currentTarget.contains(event.target)
          )
            return;
          event.preventDefault();
          event.stopPropagation();
        }}
        onKeyDown={(event) => {
          if (
            event.defaultPrevented ||
            disabled ||
            (event.key !== 'ContextMenu' &&
              !(event.shiftKey && event.key === 'F10'))
          )
            return;
          // Anchor keyboard invocation to the focused control.
          if (
            !(event.target instanceof HTMLElement) ||
            !event.currentTarget.contains(event.target)
          )
            return;
          event.preventDefault();
          keyboardInvoker.current = event.target;
          const anchor = event.target.getBoundingClientRect();
          event.target.dispatchEvent(
            new MouseEvent('contextmenu', {
              bubbles: true,
              cancelable: true,
              clientX: anchor.left + Math.min(anchor.width / 2, 24),
              clientY: anchor.bottom,
            }),
          );
        }}
      >
        {children}
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Content
          data-slot="context-menu-content"
          aria-label={label}
          collisionPadding={8}
          onKeyDown={(event) => {
            if (
              event.key !== 'Delete' ||
              event.repeat ||
              event.altKey ||
              event.ctrlKey ||
              event.metaKey ||
              event.shiftKey
            )
              return;
            const action = actions
              .flat()
              .find((item) => item.shortcut === event.key && !item.disabled);
            if (!action) return;
            event.preventDefault();
            event.stopPropagation();
            selectAction(action);
            setOpen(false);
          }}
          onInteractOutside={() => {
            outside.current = true;
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (trigger.current?.dataset.state === 'open') return;
            const anchor = origin();
            const action = nextAction.current;
            const invoker = keyboardInvoker.current;
            nextAction.current = null;
            keyboardInvoker.current = null;
            const restoreFocus = !outside.current;
            outside.current = false;
            if (!anchor?.isConnected) return;
            if (restoreFocus)
              (invoker?.isConnected ? invoker : anchor).focus({
                preventScroll: true,
              });
            action?.run(anchor);
          }}
          className={cn(
            menuSurface,
            'max-h-(--radix-context-menu-content-available-height) w-52 max-w-[calc(100vw-1rem)] origin-(--radix-context-menu-content-transform-origin) rounded-lg',
          )}
        >
          {actions
            .filter((group) => group.length > 0)
            .map((group, index) => (
              <ContextMenu.Group key={group[0].label}>
                {index > 0 && (
                  <ContextMenu.Separator
                    className={cn(menuDivider, 'my-0.5')}
                  />
                )}
                {group.map((action) => (
                  <ContextMenu.Item
                    key={action.label}
                    data-slot="context-menu-item"
                    data-variant={
                      action.destructive ? 'destructive' : 'default'
                    }
                    disabled={action.disabled}
                    aria-keyshortcuts={action.shortcut}
                    onSelect={() => selectAction(action)}
                    className={cn(
                      menuRow,
                      menuItemState,
                      menuDangerState,
                      'min-h-7',
                    )}
                  >
                    <action.icon aria-hidden="true" className="size-4" />
                    <span className="min-w-0 flex-1 wrap-anywhere">
                      {action.label}
                    </span>
                    {action.shortcut && (
                      <Kbd
                        aria-hidden="true"
                        className="shrink-0 rounded-md border border-(--ui-edge) bg-transparent px-1 max-[760px]:hidden"
                      >
                        Del
                      </Kbd>
                    )}
                  </ContextMenu.Item>
                ))}
              </ContextMenu.Group>
            ))}
        </ContextMenu.Content>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  );
}
