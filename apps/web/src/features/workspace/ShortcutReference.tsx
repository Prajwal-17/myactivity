import { Kbd } from '@/src/components/ui/kbd';
import { keyboardModifiers } from '@/src/lib/keyboard-modifiers';
import { cn } from '@/src/lib/utils';

type Shortcut = {
  action: string;
  keys: string[];
  alternatives?: boolean;
  desktopOnly?: boolean;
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

export function ShortcutReference({
  className,
  groupClassName,
  mobile,
}: {
  className?: string;
  groupClassName?: string;
  mobile?: boolean;
}) {
  const { alt, command } = keyboardModifiers();
  const sections: { title: string; shortcuts: Shortcut[] }[] = [
    {
      title: 'Workspace',
      shortcuts: [
        { action: 'Open Quick Find', keys: [command, 'K'], desktopOnly: true },
        { action: 'Toggle sidebar', keys: ['Ctrl', 'B'], desktopOnly: true },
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
    <div className={cn('grid', className)}>
      {sections.map(({ title, shortcuts }) => (
        <section key={title} className={cn('min-w-0', groupClassName)}>
          <h3 className="border-b border-(--ui-edge) pb-2 text-sm font-semibold text-muted-foreground">
            {title}
          </h3>
          <dl className="pt-1">
            {shortcuts
              .filter(({ desktopOnly }) => !mobile || !desktopOnly)
              .map(({ action, keys, alternatives, desktopOnly }) => (
                <div
                  key={action}
                  className={cn(
                    'flex min-h-8 items-center justify-between gap-2 py-1 text-[13px] leading-5',
                    desktopOnly && 'mobile-layout:hidden',
                  )}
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
                          <Kbd className="h-6 min-w-6 border border-b-2 border-(--ui-control-edge) bg-(--ui-outline) text-xs text-foreground contrast-more:border-(--ui-muted)">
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
  );
}
