import { Button } from '@/src/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/src/components/ui/dialog';
import { X } from '@/src/components/ui/icons';
import { Kbd } from '@/src/components/ui/kbd';
import { controlFocus } from '@/src/components/ui/styles';
import { keyboardModifiers } from '@/src/lib/keyboard-modifiers';
import { Dialog as DialogPrimitive } from 'radix-ui';

type Shortcut = {
  action: string;
  keys: string[];
  alternatives?: boolean;
};

const spokenKeys: Partial<Record<string, string>> = {
  Cmd: 'Command',
  Ctrl: 'Control',
  Esc: 'Escape',
  '/': 'Slash',
  '?': 'Question mark',
  '↑': 'Up arrow',
  '↓': 'Down arrow',
};

export function ShortcutsDialog({
  open,
  onOpenChange,
  onRestoreFocus,
  mobile,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRestoreFocus: () => void;
  mobile: boolean;
}) {
  const { alt, command } = keyboardModifiers();
  const sections: { title: string; shortcuts: Shortcut[] }[] = [
    {
      title: 'Workspace',
      shortcuts: [
        ...(mobile
          ? []
          : [
              { action: 'Open Quick Find', keys: [command, 'K'] },
              { action: 'Toggle sidebar', keys: ['Ctrl', 'B'] },
            ]),
        { action: 'Show or hide completed tasks', keys: ['H'] },
        { action: 'Open shortcut guide', keys: ['?'] },
      ],
    },
    {
      title: 'Tasks',
      shortcuts: [
        { action: 'Add a task', keys: [alt, 'N'] },
        { action: 'Move task focus', keys: ['↑', '↓'], alternatives: true },
        { action: 'Open focused task', keys: ['Enter'] },
        { action: 'Open task menu', keys: ['Shift', 'F10'] },
        { action: 'Delete selected task or subtask', keys: ['Delete'] },
        { action: 'Delete permanently', keys: ['Shift', 'Delete'] },
      ],
    },
    {
      title: 'Editing',
      shortcuts: [
        { action: 'Save task changes', keys: [command, 'Enter'] },
        { action: 'Close editor or dialog', keys: ['Esc'] },
      ],
    },
    {
      title: 'Reordering tasks',
      shortcuts: [
        { action: 'Pick up focused task', keys: ['Space'] },
        { action: 'Move task', keys: ['↑', '↓'], alternatives: true },
        { action: 'Drop task', keys: ['Space', 'Enter'], alternatives: true },
        { action: 'Cancel reorder', keys: ['Esc'] },
      ],
    },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        overlayClassName="motion-reduce:animate-none"
        className="flex w-[min(27rem,calc(100%-2rem))] max-w-none flex-col gap-0 overflow-hidden rounded-xl p-0 sm:max-w-none desktop:w-[min(40rem,calc(100%-2rem))] motion-reduce:animate-none"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onRestoreFocus();
        }}
      >
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-(--ui-edge) py-2 pe-2 ps-4 desktop:py-3 desktop:pe-4 desktop:ps-6">
          <DialogTitle className="pr-0 text-xl leading-7 tracking-[-0.02em]">
            Keyboard shortcuts
          </DialogTitle>
          <DialogPrimitive.Close asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Close"
              className="text-muted-foreground max-mobile:size-11"
            >
              <X aria-hidden="true" />
            </Button>
          </DialogPrimitive.Close>
        </header>
        <section
          aria-label="Available shortcuts"
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- The reference can overflow and must be keyboard-scrollable.
          tabIndex={0}
          className={`${controlFocus} min-h-0 overflow-y-auto overscroll-contain px-4 pt-4 pb-5 focus-visible:ring-inset desktop:px-6 desktop:pt-5 desktop:pb-6`}
        >
          <div className="grid gap-x-8 gap-y-5 desktop:grid-cols-2">
            {sections.map(({ title, shortcuts }) => (
              <section key={title} className="min-w-0">
                <h3 className="border-b border-(--ui-edge) pb-2 text-sm font-semibold text-muted-foreground">
                  {title}
                </h3>
                <dl className="pt-1">
                  {shortcuts.map(({ action, keys, alternatives }) => (
                    <div
                      key={action}
                      className="flex min-h-8 items-center justify-between gap-2 py-1 text-[13px] leading-5"
                    >
                      <dt>{action}</dt>
                      <dd className="shrink-0">
                        <span className="sr-only">
                          {keys
                            .map((key) => spokenKeys[key] ?? key)
                            .join(alternatives ? ' or ' : ' plus ')}
                        </span>
                        <span
                          aria-hidden="true"
                          className="flex items-center gap-1"
                        >
                          {keys.map((key, index) => (
                            <span key={key} className="flex items-center gap-1">
                              {alternatives && index > 0 && (
                                <span className="text-xs text-muted-foreground">
                                  or
                                </span>
                              )}
                              <Kbd className="h-6 min-w-6 rounded-[5px] border border-b-2 border-(--ui-control-edge) bg-(--ui-outline) text-xs text-foreground contrast-more:border-(--ui-muted)">
                                {key}
                              </Kbd>
                            </span>
                          ))}
                        </span>
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}
          </div>
        </section>
      </DialogContent>
    </Dialog>
  );
}
