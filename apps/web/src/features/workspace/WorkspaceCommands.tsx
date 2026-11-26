import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useRouter, useRouterState } from '@tanstack/react-router';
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
  CalendarBlank,
  CalendarDays,
  CalendarPlus,
  FolderKanban,
  Hash,
  Inbox,
  Notebook,
  Keyboard,
  ListChecks,
  PanelLeftOpen,
  Plus,
  SquareCheck,
  Sun,
} from '@/src/components/ui/icons';
import { Kbd } from '@/src/components/ui/kbd';
import { TaskEditor } from '@/src/components/TaskEditor';
import { projectFill, projectText } from '@/src/lib/project-colors';
import { dayKey, dateLabel, weekNumber } from '@myactivity/shared/domain/dates';
import { useStore } from '@/src/store';
import { ShortcutsDialog } from './ShortcutsDialog';
import { workspaceUrl } from './routes';
import { calendarUrl } from '@/src/features/calendar/view-state';
import { useWorkspaceSession } from './WorkspaceSession';
import { commandWeeks } from './command-weeks';
import { goToDateLabel, parseGoToDate } from './go-to-date';
import { useCalendarUI } from '@/src/features/calendar/calendar-ui';

const CommandContext = createContext<(() => void) | null>(null);
export function useWorkspaceCommands() {
  const open = useContext(CommandContext);
  if (!open) throw new Error('WorkspaceCommands is required');
  return open;
}

export function WorkspaceCommands({ children }: { children: ReactNode }) {
  const mode = useStore((state) => state.mode);
  const projects = useStore((state) => state.projects);
  const tasks = useStore((state) => state.tasks);
  const router = useRouter();
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const {
    selectedDate,
    setSelectedDate,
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
    void router.navigate({
      href: '/week?date=' + date,
    });
  }
  function goCalendar(view: 'day' | 'week' | 'month' | 'agenda', date: string) {
    void router.navigate({ href: calendarUrl(view, date) });
  }
  /** Task search (plans/03 §9): local prefix/substring over the snapshot.
   *  Enter jumps to the Day view at the task's date and selects its block —
   *  undated tasks land in Someday instead. */
  function goTask(taskId: string) {
    const task = useStore.getState().tasks.find((item) => item.id === taskId);
    if (!task) return;
    if (task.date) {
      goCalendar('day', task.date);
      useCalendarUI.getState().select({ kind: 'block', id: taskId });
    } else {
      void router.navigate({ href: '/someday' });
    }
  }
  const today = dayKey();
  const weeks = commandWeeks(query, today);
  const gotoDate = parseGoToDate(query, today);
  const searchResults = query.trim()
    ? tasks
        .filter((task) =>
          task.title.toLowerCase().includes(query.trim().toLowerCase()),
        )
        .slice(0, 6)
    : [];
  const commands = [
    {
      label: 'Add task',
      icon: Plus,
      keys: ['Alt', 'N'],
      keywords: ['new', 'create', 'task', 'shortcut', 'alt n'],
      action: () => setCreating(true),
    },
    {
      label: 'Someday',
      icon: Inbox,
      keys: [],
      keywords: ['inbox', 'unscheduled', 'go'],
      action: () =>
        void router.navigate({
          href: workspaceUrl('inbox', layout),
        }),
    },
    {
      label: 'Today',
      icon: Sun,
      keys: [],
      keywords: ['tasks', 'current day'],
      action: () => router.navigate({ href: '/today' }),
    },
    {
      label: 'This week',
      icon: CalendarDays,
      keys: [],
      keywords: ['today', 'current', `week ${weekNumber(today)}`],
      action: () => goWeek(today),
    },
    {
      label: 'Writing',
      icon: Notebook,
      keys: [],
      keywords: ['thoughts', 'journal', 'write', 'notes'],
      action: () => router.navigate({ href: '/writing' }),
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
      keys: [],
      keywords: ['projects', 'directory'],
      action: () => router.navigate({ href: '/projects' }),
    },
    {
      label: 'Toggle sidebar',
      icon: PanelLeftOpen,
      keys: ['Ctrl', 'B'],
      keywords: ['sidebar', 'shortcut', 'ctrl b'],
      action: () => setSidebarCollapsed((collapsed) => !collapsed),
    },
    ...(pathname === '/today'
      ? []
      : [
          {
            label: hideCompleted
              ? 'Show completed tasks'
              : 'Hide completed tasks',
            icon: SquareCheck,
            keys: ['H'],
            keywords: ['completed', 'shortcut', 'h'],
            action: () => setHideCompleted(!hideCompleted),
          },
        ]),
    {
      label: 'Day view',
      icon: Sun,
      keys: ['D'],
      keywords: ['view', 'switch', 'calendar'],
      action: () => goCalendar('day', selectedDate),
    },
    {
      label: 'Week view',
      icon: CalendarBlank,
      keys: ['W'],
      keywords: ['view', 'switch', 'calendar'],
      action: () => goCalendar('week', selectedDate),
    },
    {
      label: 'Month view',
      icon: CalendarDays,
      keys: ['M'],
      keywords: ['view', 'switch', 'calendar'],
      action: () => goCalendar('month', selectedDate),
    },
    {
      label: 'Agenda view',
      icon: ListChecks,
      keys: ['A'],
      keywords: ['view', 'switch', 'calendar', 'all tasks'],
      action: () => goCalendar('agenda', selectedDate),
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
            Search tasks, projects, weeks, and actions. Use Up and Down to
            choose a result and Enter to open it.
          </DialogDescription>
          <Command loop label="Search tasks, projects, weeks, and commands">
            <div className="relative [&>div]:pr-16">
              <CommandInput
                aria-label="Search tasks, projects, weeks, and commands"
                placeholder="Search tasks, projects, weeks, commands…"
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
                No results. Try a task, a project name, or “week 42”.
              </CommandEmpty>
              <CommandGroup heading="Quick actions">
                {commands
                  .filter((_, index) => query.trim() || index < 4)
                  .map(({ label, icon: Icon, keys, keywords, action }) => (
                    <CommandItem
                      key={label}
                      value={label}
                      keywords={[label, ...keywords]}
                      onSelect={() => run(action)}
                      className="group min-h-11"
                    >
                      <span className="grid size-7 shrink-0 place-items-center rounded-md bg-secondary text-muted-foreground group-data-[selected=true]:bg-primary-soft group-data-[selected=true]:text-primary-text">
                        <Icon aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1 truncate">{label}</span>
                      <span className="flex shrink-0 gap-1">
                        {keys.map((key) => (
                          <Kbd key={key}>{key}</Kbd>
                        ))}
                      </span>
                    </CommandItem>
                  ))}
              </CommandGroup>
              {searchResults.length > 0 && (
                <CommandGroup heading="Tasks">
                  {searchResults.map((task) => {
                    const project = projects.find(
                      (item) => item.id === task.projectId,
                    );
                    return (
                      <CommandItem
                        key={task.id}
                        value={`task:${task.id}`}
                        keywords={[task.title, 'task', 'search']}
                        onSelect={() => run(() => goTask(task.id))}
                        className="min-h-11"
                      >
                        <span className="grid size-7 shrink-0 place-items-center">
                          {project ? (
                            <span
                              aria-hidden="true"
                              className={`size-2.5 rounded-full ${projectFill[project.color as keyof typeof projectFill]}`}
                            />
                          ) : (
                            <Inbox
                              className="text-muted-foreground"
                              aria-hidden="true"
                            />
                          )}
                        </span>
                        <span className="min-w-0 flex-1 truncate">
                          {task.title}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          {task.date ? dateLabel(task.date) : 'Someday'}
                        </span>
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              )}
              {gotoDate && (
                <CommandGroup heading="Go to date">
                  <CommandItem
                    value={`goto:${gotoDate}`}
                    keywords={['go to date', gotoDate, query]}
                    onSelect={() =>
                      run(() => {
                        // On the calendar the current view is kept (the date
                        // param just moves); anywhere else the Day view opens.
                        if (pathname === '/calendar') setSelectedDate(gotoDate);
                        else
                          void router.navigate({
                            href: calendarUrl('day', gotoDate),
                          });
                      })
                    }
                    className="min-h-11"
                  >
                    <span className="grid size-7 shrink-0 place-items-center text-muted-foreground">
                      <CalendarPlus aria-hidden="true" />
                    </span>
                    <span className="flex-1">
                      Go to {goToDateLabel(gotoDate, today)}
                    </span>
                    <span className="text-[11px] tabular-nums text-muted-foreground">
                      {gotoDate}
                    </span>
                  </CommandItem>
                </CommandGroup>
              )}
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
                          run(
                            () =>
                              void router.navigate({
                                href: workspaceUrl(
                                  `project:${project.id}`,
                                  layout,
                                ),
                              }),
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
                      <span className="grid size-7 shrink-0 place-items-center text-muted-foreground">
                        <CalendarDays aria-hidden="true" />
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
              <span>Type a week number or a date to jump</span>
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
          defaultDate={
            pathname === '/today'
              ? today
              : pathname === '/calendar'
                ? selectedDate
                : ''
          }
        />
      )}
      {shortcuts && <ShortcutsDialog open onOpenChange={setShortcuts} />}
    </CommandContext.Provider>
  );
}
