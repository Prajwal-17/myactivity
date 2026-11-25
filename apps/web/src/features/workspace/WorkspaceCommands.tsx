import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useLocation, useNavigate } from 'react-router';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/src/components/ui/dialog';
import {
  Command,
  CommandInput,
  CommandList,
  CommandGroup,
  CommandItem,
  CommandEmpty,
} from '@/src/components/ui/command';
import {
  CalendarDays,
  FolderKanban,
  Hash,
  Inbox,
  Keyboard,
  PanelLeftOpen,
  Plus,
  SquareCheck,
} from '@/src/components/ui/icons';
import { Kbd } from '@/src/components/ui/kbd';
import { iconTone } from '@/src/components/ui/styles';
import { TaskEditor } from '@/src/components/TaskEditor';
import { cn } from '@/src/lib/utils';
import { projectText } from '@/src/lib/project-colors';
import { dayKey, weekNumber } from '@myactivity/shared/domain/dates';
import { useStore } from '@/src/store';
import { ShortcutsDialog } from './ShortcutsDialog';
import { workspaceUrl } from './routes';
import { useWorkspaceSession } from './WorkspaceSession';
import { commandWeeks } from './command-weeks';

const CommandContext = createContext<(() => void) | null>(null);
export function useWorkspaceCommands() {
  const open = useContext(CommandContext);
  if (!open) throw new Error('WorkspaceCommands is required');
  return open;
}

export function WorkspaceCommands({ children }: { children: ReactNode }) {
  const mode = useStore((state) => state.mode);
  const projects = useStore((state) => state.projects);
  const navigateTo = useNavigate();
  const { pathname } = useLocation();
  const {
    selectedDate,
    upcomingLayout,
    layout,
    setSidebarCollapsed,
    hideCompleted,
    setHideCompleted,
  } = useWorkspaceSession();
  const [desktop, setDesktop] = useState(
    () => window.matchMedia('(min-width:761px)').matches,
  );
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const [shortcuts, setShortcuts] = useState(false);
  const returnFocus = useRef<HTMLElement | null>(null);
  const pendingAction = useRef<(() => void) | null>(null);
  const available = desktop && mode === 'account';

  function openCommands() {
    if (!available) return;
    returnFocus.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setQuery('');
    setOpen(true);
  }

  useEffect(() => {
    const media = window.matchMedia('(min-width:761px)');
    const change = () => {
      setDesktop(media.matches);
      if (!media.matches) {
        pendingAction.current = null;
        setOpen(false);
      }
    };
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);

  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (
        !available ||
        event.defaultPrevented ||
        event.repeat ||
        event.isComposing ||
        event.code !== 'KeyK' ||
        !(event.metaKey || event.ctrlKey) ||
        event.altKey ||
        event.shiftKey
      )
        return;
      if (
        !open &&
        document.querySelector(
          '[role=dialog], [role=alertdialog], [role=menu], [data-slot=popover-content]',
        )
      )
        return;
      event.preventDefault();
      if (open) setOpen(false);
      else {
        returnFocus.current =
          document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null;
        setQuery('');
        setOpen(true);
      }
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [available, open]);

  function run(action: () => void) {
    pendingAction.current = action;
    setOpen(false);
  }
  function goWeek(date: string) {
    void navigateTo(workspaceUrl('upcoming', date, upcomingLayout));
  }
  const today = dayKey();
  const weeks = commandWeeks(query, today);
  const commands = [
    {
      label: 'Add task',
      icon: Plus,
      iconClass: iconTone.action,
      keys: ['Alt', 'N'],
      keywords: ['new', 'create', 'task', 'shortcut', 'alt n'],
      action: () => setCreating(true),
    },
    {
      label: 'Someday',
      icon: Inbox,
      iconClass: iconTone.info,
      keys: [],
      keywords: ['inbox', 'unscheduled', 'go'],
      action: () => navigateTo(workspaceUrl('inbox', selectedDate, layout)),
    },
    {
      label: 'This week',
      icon: CalendarDays,
      iconClass: iconTone.action,
      keys: [],
      keywords: ['today', 'current', `week ${weekNumber(today)}`],
      action: () => goWeek(today),
    },
    {
      label: 'Keyboard shortcuts',
      icon: Keyboard,
      keys: ['Alt', '/'],
      keywords: ['help', 'keys', 'shortcut', 'alt /'],
      action: () => setShortcuts(true),
    },
    {
      label: 'All projects',
      icon: FolderKanban,
      iconClass: iconTone.project,
      keys: [],
      keywords: ['projects', 'directory'],
      action: () => navigateTo('/projects'),
    },
    {
      label: 'Toggle sidebar',
      icon: PanelLeftOpen,
      keys: ['Ctrl', 'B'],
      keywords: ['sidebar', 'shortcut', 'ctrl b'],
      action: () => setSidebarCollapsed((collapsed) => !collapsed),
    },
    {
      label: hideCompleted ? 'Show completed tasks' : 'Hide completed tasks',
      icon: SquareCheck,
      iconClass: iconTone.success,
      keys: ['H'],
      keywords: ['completed', 'shortcut', 'h'],
      action: () => setHideCompleted(!hideCompleted),
    },
  ];

  return (
    <CommandContext.Provider value={openCommands}>
      {children}
      <Dialog open={open && available} onOpenChange={setOpen}>
        <DialogContent
          showCloseButton={false}
          className="gap-0 overflow-hidden rounded-xl p-0 sm:max-w-[500px] motion-reduce:animate-none"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            const action = pendingAction.current;
            pendingAction.current = null;
            if (action) action();
            else if (returnFocus.current?.isConnected)
              returnFocus.current.focus();
          }}
        >
          <DialogTitle className="sr-only">Search and commands</DialogTitle>
          <DialogDescription className="sr-only">
            Search projects, week numbers, and actions. Use Up and Down to
            choose a result and Enter to open it.
          </DialogDescription>
          <Command loop label="Search projects, weeks, and commands">
            <div className="relative [&>div]:pr-16">
              <CommandInput
                aria-label="Search projects, weeks, and commands"
                placeholder="Search projects, weeks, commands…"
                value={query}
                onValueChange={setQuery}
                className="h-14 text-[14px]"
              />
              <button
                type="button"
                aria-label="Close search"
                className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded p-1 focus-visible:outline-2 focus-visible:outline-ring"
                onClick={() => setOpen(false)}
              >
                <Kbd>Esc</Kbd>
              </button>
            </div>
            <CommandList className="max-h-[min(340px,55dvh)] p-2">
              <CommandEmpty>
                No results. Try a project name or “week 42”.
              </CommandEmpty>
              <CommandGroup heading="Quick actions">
                {commands
                  .filter((_, index) => query.trim() || index < 4)
                  .map(
                    ({
                      label,
                      icon: Icon,
                      iconClass,
                      keys,
                      keywords,
                      action,
                    }) => (
                      <CommandItem
                        key={label}
                        value={label}
                        keywords={[label, ...keywords]}
                        onSelect={() => run(action)}
                        className="min-h-11"
                      >
                        <span className="grid size-7 shrink-0 place-items-center">
                          <Icon
                            className={cn('text-(--ui-muted)', iconClass)}
                            aria-hidden="true"
                          />
                        </span>
                        <span className="min-w-0 flex-1 truncate">{label}</span>
                        <span className="flex shrink-0 gap-1">
                          {keys.map((key) => (
                            <Kbd key={key}>{key}</Kbd>
                          ))}
                        </span>
                      </CommandItem>
                    ),
                  )}
              </CommandGroup>
              {projects.some((project) => !project.archived) && (
                <CommandGroup heading="Projects">
                  {projects
                    .filter((project) => !project.archived)
                    .map((project) => (
                      <CommandItem
                        key={project.id}
                        value={`project:${project.id}`}
                        keywords={[project.name, 'project']}
                        onSelect={() =>
                          run(() =>
                            navigateTo(
                              workspaceUrl(
                                `project:${project.id}`,
                                selectedDate,
                                layout,
                              ),
                            ),
                          )
                        }
                        className="min-h-11"
                      >
                        <span className="grid size-7 shrink-0 place-items-center">
                          <Hash
                            className={projectText[project.color]}
                            aria-hidden="true"
                          />
                        </span>
                        <span className="min-w-0 flex-1 truncate">
                          {project.name}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          Project
                        </span>
                      </CommandItem>
                    ))}
                </CommandGroup>
              )}
              {weeks.length > 0 && (
                <CommandGroup heading="Weeks">
                  {weeks.map((week) => (
                    <CommandItem
                      key={week.date}
                      value={`week:${week.date}`}
                      keywords={[week.label, query]}
                      onSelect={() => run(() => goWeek(week.date))}
                      className="min-h-11"
                    >
                      <span className="grid size-7 shrink-0 place-items-center">
                        <CalendarDays
                          className={iconTone.action}
                          aria-hidden="true"
                        />
                      </span>
                      <span className="flex-1">{week.label}</span>
                      <span className="text-[11px] tabular-nums text-muted-foreground">
                        {week.detail}
                      </span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
            </CommandList>
            <div className="flex items-center justify-between border-t border-border bg-secondary/30 px-3.5 py-2.5 text-[10px] text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <Kbd>↑</Kbd>
                <Kbd>↓</Kbd>
                <span className="ml-0.5">Navigate</span>
                <Kbd className="ml-2">↵</Kbd>
                <span>Open</span>
              </span>
              <span>Type a week number to jump</span>
            </div>
          </Command>
        </DialogContent>
      </Dialog>
      {creating && (
        <TaskEditor
          open
          onClose={() => setCreating(false)}
          projectId={null}
          mobile={!desktop}
          defaultDate={pathname === '/week' ? selectedDate : ''}
        />
      )}
      {shortcuts && <ShortcutsDialog open onOpenChange={setShortcuts} />}
    </CommandContext.Provider>
  );
}
