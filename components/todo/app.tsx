'use client';
import { Empty } from '@/components/ui/empty';
import { NavigationSheet } from './primitives';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { SelectItem } from '@/components/ui/select';
import { Form } from '@/components/ui/form';
import { SelectField } from '@/components/ui/select-field';
import { Field, FieldLabel } from '@/components/ui/field';
import { Kbd } from '@/components/ui/kbd';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  closestCenter,
  type DragEndEvent,
  type MouseSensorOptions,
  type TouchSensorOptions,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { MotionConfig } from 'motion/react';
import {
  CalendarRange,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  Inbox,
  LoaderCircle,
  Menu as MenuIcon,
  MoreHorizontal,
  Plus,
  UserRound,
  Sun,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Toaster } from '@/components/ui/sonner';
import { authClient } from '@/lib/auth-client';
import { loadSnapshot, saveCommand } from '@/lib/data';
import {
  newTask,
  type Change,
  type Command,
  type Snapshot,
  type Task,
  type Preferences,
} from '@/lib/core/types';
import { today, addDays } from '@/lib/core/dates';
import { project, resolveTask } from '@/lib/core/recurrence';
import { groupTasks, sortTasks, visibleTasks } from '@/lib/core/views';
import { useUI, restoreTaskFocus, closeTask } from '@/lib/ui-store';
import { SignIn } from './sign-in';
import { ActionMenu, Modal, type MenuAction } from './primitives';
import {
  Organization,
  OrganizationDialog,
  newOrganization,
  SectionDrop,
  type Dispatch,
  type OrgEditing,
} from './organization';
import { ScheduleDialog, RepeatDialog } from './schedule';
import { TaskRow } from './task-row';
import { Detail } from './detail';
import { WeekStrip } from './week-strip';
import {
  formHintClass,
  iconButtonClass,
  modalActionsClass,
  primaryButtonClass,
} from './styles';
function interactive(target: EventTarget | null) {
  if (!(target instanceof Element)) return false;
  return !!target.closest(
    target.closest('.task-row')
      ? 'button,input,textarea,select,a,[contenteditable="true"],[role="menuitem"],[role="checkbox"],[role="combobox"]'
      : 'input,textarea,select,a,[contenteditable="true"],.icon-button,[role="menuitem"],[role="checkbox"],[role="combobox"]',
  );
}
class RowMouseSensor extends MouseSensor {
  static activators = [
    {
      eventName: 'onMouseDown' as const,
      handler: (
        { nativeEvent: event }: React.MouseEvent,
        options: MouseSensorOptions,
      ) =>
        !interactive(event.target) &&
        MouseSensor.activators[0].handler(
          { nativeEvent: event } as React.MouseEvent,
          options,
        ),
    },
  ];
}
class RowTouchSensor extends TouchSensor {
  static activators = [
    {
      eventName: 'onTouchStart' as const,
      handler: (
        { nativeEvent: event }: React.TouchEvent,
        options: TouchSensorOptions,
      ) =>
        !interactive(event.target) &&
        TouchSensor.activators[0].handler(
          { nativeEvent: event } as React.TouchEvent,
          options,
        ),
    },
  ];
}
const views = [
  { id: 'inbox', label: 'Inbox', icon: Inbox },
  { id: 'today', label: 'Today', icon: Sun },
  { id: 'next7', label: 'Upcoming', icon: CalendarRange },
];
const sidebarLinkClass =
  'relative flex min-h-9 w-full items-center justify-start gap-3 rounded-md px-2.5 py-0 text-left text-sm font-medium text-sidebar-foreground transition-colors hover:bg-surface hover:text-foreground [&>small]:text-[10px] [&>small]:font-normal [&>small]:text-muted-foreground [&>span]:min-w-0 [&>span]:flex-1 [&>span]:truncate [&.active]:bg-sidebar-accent [&.active]:text-foreground';
const mobileNavClass =
  'h-[54px] min-w-0 flex-1 flex-col gap-1 rounded-md text-[10px] text-muted-foreground [&.active]:text-primary';
export function TodoApp() {
  const { data: session, isPending } = authClient.useSession();
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null),
    [loadError, setLoadError] = useState('');
  useEffect(() => {
    if (!session) {
      setSnapshot(null);
      return;
    }
    let active = true;
    void loadSnapshot()
      .then((next) => {
        if (active) setSnapshot(next);
      })
      .catch((error) => {
        if (active)
          setLoadError(
            error instanceof Error ? error.message : 'Could not load tasks.',
          );
      });
    return () => {
      active = false;
    };
  }, [session]);
  return (
    <MotionConfig reducedMotion="user">
      {loadError ? (
        <main
          className="flex h-dvh items-center justify-center text-muted-foreground"
          role="alert"
        >
          {loadError}
        </main>
      ) : isPending || (session && !snapshot) ? (
        <main
          className="flex h-dvh items-center justify-center text-muted-foreground"
          aria-label="Opening ToDo"
        >
          <LoaderCircle size={24} className="animate-spin" />
        </main>
      ) : session && snapshot ? (
        <Workspace initialSnapshot={snapshot} email={session.user.email} />
      ) : (
        <SignIn />
      )}
      <Toaster
        theme="dark"
        visibleToasts={1}
        mobileOffset={{
          bottom: 'calc(64px + env(safe-area-inset-bottom))',
          left: 16,
          right: 16,
        }}
        position="bottom-center"
        toastOptions={{ duration: 6000 }}
      />
    </MotionConfig>
  );
}
function Workspace({
  initialSnapshot,
  email,
}: {
  initialSnapshot: Snapshot;
  email: string;
}) {
  const ui = useUI(),
    [snapshot, setSnapshot] = useState(initialSnapshot),
    [quick, setQuick] = useState(''),
    [quickDate, setQuickDate] = useState<{
      date: string | null;
      time: string | null;
    } | null>(null),
    [quickSchedule, setQuickSchedule] = useState(false),
    [scheduleIds, setScheduleIds] = useState<string[] | null>(null),
    [repeatId, setRepeatId] = useState<string | null>(null),
    [moveIds, setMoveIds] = useState<string[] | null>(null),
    [org, setOrg] = useState<OrgEditing | null>(null),
    [scope, setScope] = useState<{ command: Command; message?: string } | null>(
      null,
    ),
    [collapsed, setCollapsed] = useState<string[]>([]);
  const snapshotRef = useRef(snapshot),
    mutationQueue = useRef<Promise<void>>(Promise.resolve());
  const current = today(snapshot.preferences[0].timezone);
  const earliest = snapshot.series.reduce(
    (date, series) =>
      !series.deletedAt && series.startsOn < date ? series.startsOn : date,
    addDays(current, -31),
  );
  let allTasks = project(snapshot, earliest, addDays(current, 90));
  const linkedTask = ui.selected
    ? resolveTask(snapshot, ui.selected)
    : undefined;
  if (linkedTask?.occurrenceDate)
    allTasks = project(
      { ...snapshot, tasks: allTasks },
      linkedTask.occurrenceDate,
      linkedTask.occurrenceDate,
    );
  const shownSnapshot = { ...snapshot, tasks: allTasks },
    selected = ui.selected ? resolveTask(shownSnapshot, ui.selected) : null;
  const list = snapshot.lists.find((l) => l.id === ui.view),
    sort = list?.sort ?? 'manual';
  const title =
    views.find((v) => v.id === ui.view)?.label ??
    list?.name ??
    (ui.view === 'profile' ? 'Profile' : 'Inbox');
  useEffect(() => {
    const fromUrl = () => {
      const previous = useUI.getState().selected;
      const selected = new URL(location.href).searchParams.get('task');
      useUI.getState().set({ selected });
      if (!selected) restoreTaskFocus(previous);
    };
    fromUrl();
    window.addEventListener('popstate', fromUrl);
    return () => {
      window.removeEventListener('popstate', fromUrl);
    };
  }, []);
  const undoHistory = useRef<Change[][]>([]);
  const dispatch: Dispatch = useCallback(async (command, message) => {
    const save = async () => {
      try {
        const result = await saveCommand(snapshotRef.current, command);
        snapshotRef.current = result.snapshot;
        setSnapshot(result.snapshot);
        if (command.type !== 'undo') undoHistory.current.push(result.inverse);
        if (message)
          toast(message, {
            action: {
              label: 'Undo',
              onClick: () => {
                void dispatch({ type: 'undo', changes: result.inverse });
              },
            },
          });
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : 'Could not save changes.',
        );
        throw error;
      }
    };
    const pending = mutationQueue.current.then(save, save);
    mutationQueue.current = pending.catch(() => undefined);
    return pending;
  }, []);
  useEffect(() => {
    const undo = (event: KeyboardEvent) => {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === 'k'
      ) {
        event.preventDefault();
        document.getElementById('quick-add')?.focus();
        return;
      }
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === 'z' &&
        !interactive(event.target)
      ) {
        const changes = undoHistory.current.pop();
        if (changes) {
          event.preventDefault();
          void dispatch({ type: 'undo', changes }, 'Action undone');
        }
      }
    };
    window.addEventListener('keydown', undo);
    return () => window.removeEventListener('keydown', undo);
  }, [dispatch]);
  const scoped = (command: Command, tasks: Task[], message?: string) => {
    if (
      tasks.some((t) => t.seriesId) &&
      (command.type === 'task.patch' ||
        command.type === 'task.delete' ||
        command.type === 'repeat')
    )
      setScope({ command, message });
    else void dispatch(command, message);
  };
  const actions = (t: Task): MenuAction[] => [
    { label: 'Schedule', action: () => setScheduleIds([t.id]) },
    {
      label: 'Move to list or section',
      action: () => setMoveIds([t.id]),
    },
    {
      label: 'Duplicate',
      action: () =>
        void dispatch(
          { type: 'task.duplicate', ids: [t.id] },
          'Task duplicated',
        ),
    },
    {
      label: t.status === 'open' ? 'Complete' : 'Reopen',
      action: () =>
        void dispatch(
          {
            type: 'task.status',
            ids: [t.id],
            status: t.status === 'open' ? 'completed' : 'open',
          },
          'Task updated',
        ),
    },
    {
      label: 'Won’t Do',
      action: () =>
        void dispatch(
          { type: 'task.status', ids: [t.id], status: 'wont-do' },
          'Task marked Won’t Do',
        ),
    },
    { label: 'Repeat', action: () => setRepeatId(t.id) },
    ...(t.parentId
      ? [
          {
            label: 'Promote to task',
            action: () =>
              void dispatch(
                {
                  type: 'task.patch',
                  ids: [t.id],
                  patch: { parentId: null },
                },
                'Subtask promoted',
              ),
          },
        ]
      : []),
    {
      label: 'Copy task link',
      action: () => {
        const url = new URL(location.origin);
        url.searchParams.set('task', t.id);
        void navigator.clipboard
          .writeText(url.href)
          .then(() => toast('Task link copied'));
      },
    },
    {
      label: 'Select task',
      action: () =>
        ui.set({ selection: [...new Set([...ui.selection, t.id])] }),
    },
    {
      label: 'Delete',
      danger: true,
      action: () =>
        scoped({ type: 'task.delete', ids: [t.id] }, [t], 'Task deleted'),
    },
  ];
  const sensors = useSensors(
    useSensor(RowMouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(RowTouchSensor, {
      activationConstraint: { delay: 280, tolerance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  const dragEnd = (event: DragEndEvent) => {
    const active = event.active.data.current,
      over = event.over?.data.current;
    if (!active || !over || event.active.id === event.over?.id) return;
    if (active.kind === 'task') {
      const t = active.task as Task;
      if (over.kind === 'schedule')
        scoped(
          {
            type: 'task.patch',
            ids: [t.id],
            patch: { plannedDate: over.date, plannedTime: over.time },
          },
          [t],
          'Schedule updated',
        );
      else if (over.kind === 'list')
        void dispatch(
          {
            type: 'task.patch',
            ids: [t.id],
            patch: {
              listId: over.list.id,
              ...(t.parentId ? { parentId: null } : {}),
            },
          },
          'Task moved',
        );
      else if (over.kind === 'section')
        void dispatch(
          {
            type: 'task.patch',
            ids: [t.id],
            patch: {
              listId: over.section.listId,
              sectionId: over.section.id,
              ...(t.parentId ? { parentId: null } : {}),
            },
          },
          'Task moved',
        );
      else if (over.kind === 'task') {
        const target = over.task as Task;
        const dateGrouping = ['today', 'next7'].includes(ui.view);
        const destination = dateGrouping ? t.listId : target.listId;
        const schedulePatch =
          dateGrouping && target.plannedDate !== t.plannedDate
            ? {
                plannedDate: target.plannedDate,
                plannedTime: target.plannedTime,
              }
            : {};
        if (sort !== 'manual') {
          if (destination !== t.listId || Object.keys(schedulePatch).length)
            scoped(
              {
                type: 'task.patch',
                ids: [t.id],
                patch: {
                  ...schedulePatch,
                  ...(destination !== t.listId
                    ? { listId: destination, sectionId: target.sectionId }
                    : {}),
                },
              },
              [t],
              'Task moved',
            );
          return;
        }
        const peers = sortTasks(
            allTasks.filter(
              (v) =>
                v.listId === target.listId &&
                v.sectionId === target.sectionId &&
                v.parentId === target.parentId &&
                !v.deletedAt,
            ),
            'manual',
          ),
          index = peers.findIndex((v) => v.id === target.id),
          before = t.position > target.position;
        const neighbor = peers[index + (before ? -1 : 1)];
        const position = neighbor
          ? (neighbor.position + target.position) / 2
          : target.position + (before ? -1024 : 1024);
        void dispatch(
          {
            type: 'task.patch',
            ids: [t.id],
            patch: {
              position,
              listId: destination,
              sectionId: dateGrouping ? t.sectionId : target.sectionId,
              parentId: dateGrouping ? t.parentId : target.parentId,
              ...schedulePatch,
            },
          },
          'Task moved',
        );
      }
    } else if (active.kind === 'list' && over.kind === 'list') {
      const value = {
        ...active.list,
        position:
          over.list.position +
          (active.list.position > over.list.position ? -0.5 : 0.5),
      };
      void dispatch({ type: 'organization.put', entity: 'lists', value });
    } else if (active.kind === 'section' && over.kind === 'section') {
      void dispatch({
        type: 'organization.put',
        entity: 'sections',
        value: {
          ...active.section,
          position:
            over.section.position +
            (active.section.position > over.section.position ? -0.5 : 0.5),
        },
      });
    }
  };
  const navigate = (view: string) =>
    ui.set({
      view,
      selection: [],
      selected: null,
      drawer: false,
      ...(view === 'today' ? { calendarDate: current } : {}),
    });
  const viewDate = ui.view === 'today' ? (ui.calendarDate ?? current) : current;
  const visible = visibleTasks(shownSnapshot, ui.view, viewDate).filter(
      (task) =>
        ['inbox', 'today'].includes(ui.view) || task.status === 'open',
    ),
    visibleIds = new Set(visible.map((task) => task.id)),
    tasks = sortTasks(
      visible.filter(
        (task) => !task.parentId || !visibleIds.has(task.parentId),
      ),
      sort,
    ),
    groups = groupTasks(
      shownSnapshot,
      tasks,
      ui.view,
      viewDate,
    );
  const scheduleTask = scheduleIds?.[0]
      ? resolveTask(shownSnapshot, scheduleIds[0])
      : undefined,
    repeatTask = repeatId ? resolveTask(shownSnapshot, repeatId) : undefined;
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={dragEnd}
    >
      <div className="flex h-dvh w-full min-w-0 overflow-hidden bg-background text-foreground max-[767px]:pb-[calc(64px+env(safe-area-inset-bottom))]">
        <NavigationSheet
          open={ui.drawer}
          onClose={() => ui.set({ drawer: false })}
        >
          <div className="-mx-4 flex min-h-12 items-center justify-between border-b border-sidebar-border px-6 text-lg font-semibold tracking-[-0.02em] text-foreground">
            <span>ToDo</span>
            <Button
              variant="ghost"
              className={`${iconButtonClass} hidden max-[1199px]:inline-flex`}
              aria-label="Close navigation"
              onClick={() => ui.set({ drawer: false })}
            >
              <X size={17} />
            </Button>
          </div>
          <div className="border-b border-sidebar-border px-1 py-3">
            {views.map((v) => (
              <Button
                variant="ghost"
                key={v.id}
                className={`${sidebarLinkClass} ${ui.view === v.id ? 'active' : ''}`}
                onClick={() => navigate(v.id)}
              >
                <v.icon size={16} />
                <span>{v.label}</span>
                <small>
                  {visibleTasks(shownSnapshot, v.id, current).filter(
                    (t) => t.status === 'open',
                  ).length || ''}
                </small>
              </Button>
            ))}
          </div>
          <SortableContext
            items={snapshot.lists.map((l) => `list:${l.id}`)}
            strategy={verticalListSortingStrategy}
          >
            <Organization
              snapshot={snapshot}
              dispatch={dispatch}
              onEdit={setOrg}
            />
          </SortableContext>
          <div className="mt-auto border-t border-sidebar-border px-1 pt-2">
            <Button
              variant="ghost"
              className={`${sidebarLinkClass} min-h-11 px-1 ${ui.view === 'profile' ? 'active' : ''}`}
              onClick={() => navigate('profile')}
            >
              <span
                className="grid size-7! flex-none! place-items-center rounded-full! border! border-signal/40! bg-surface-raised! text-[11px]! text-foreground!"
                aria-hidden="true"
              >
                {email[0].toUpperCase()}
              </span>
              <span className="flex! min-w-0! flex-1! flex-col! gap-0.5!">
                <strong className="truncate text-xs font-semibold text-foreground">
                  {email.split('@')[0]}
                </strong>
                <small className="text-[10px] text-muted-foreground">
                  Personal workspace
                </small>
              </span>
              <ChevronRight size={14} />
            </Button>
          </div>
        </NavigationSheet>
        <main className="relative flex min-w-0 flex-1 flex-col bg-background">
          <header className="mx-auto flex h-16 w-full max-w-[900px] shrink-0 items-center gap-2 px-4">
            <Button
              variant="ghost"
              className={`${iconButtonClass} hidden max-[1199px]:inline-flex max-[767px]:w-7`}
              aria-label="Open lists"
              onClick={() => ui.set({ drawer: !ui.drawer })}
            >
              <MenuIcon size={21} />
            </Button>
            <div className="page-heading min-w-0">
              <div className="page-title-line flex items-baseline gap-2">
                <h1 className="m-0! text-xl! leading-none! font-semibold! tracking-[-0.025em]! text-foreground!">
                  {title}
                </h1>
                {ui.view !== 'profile' && (
                  <small className="text-xs font-medium text-muted-foreground">
                    {tasks.filter((task) => task.status === 'open').length}{' '}
                    task{tasks.filter((task) => task.status === 'open').length === 1 ? '' : 's'}
                  </small>
                )}
              </div>
            </div>
            {list && (
              <span
                className="size-[7px] rounded-full"
                style={{ background: list.color }}
              />
            )}
            <div
              className="ml-auto flex items-center [&[hidden]]:hidden"
              hidden={ui.view === 'profile'}
            >
              <ActionMenu
                label="More options"
                actions={[
                  {
                    label: 'New list',
                    action: () => setOrg(newOrganization('lists')),
                  },
                  ...(list
                    ? [
                        {
                          label: 'New section',
                          action: () =>
                            setOrg(newOrganization('sections', list.id)),
                        },
                      ]
                    : []),
                ]}
              >
                <MoreHorizontal size={18} />
              </ActionMenu>
            </div>
          </header>
          {ui.view !== 'profile' && (
            <div className="mx-auto w-full max-w-[900px] px-2">
              <WeekStrip
                snapshot={snapshot}
                current={current}
                selected={ui.calendarDate ?? current}
                onSelect={(date) =>
                  ui.set({
                    calendarDate: date,
                    view: 'today',
                    selection: [],
                  })
                }
              />
            </div>
          )}
          {ui.selection.length > 0 && (
            <div className="mx-7 mb-3 flex flex-wrap items-center gap-[13px] rounded-md border border-primary/15 bg-primary/10 px-2.5 py-1.5 text-[11px] [&>button]:text-signal [&>strong]:mr-auto [&>strong]:font-medium max-[767px]:mx-[15px] max-[767px]:gap-2.5 max-[767px]:p-2 max-[767px]:[&>strong]:flex-1">
              <Button
                variant="ghost"
                className={iconButtonClass}
                aria-label="Clear selection"
                onClick={() => ui.set({ selection: [] })}
              >
                <X size={16} />
              </Button>
              <strong>{ui.selection.length} selected</strong>
              <Button
                variant="ghost"
                onClick={() => setScheduleIds(ui.selection)}
              >
                Schedule
              </Button>
              <Button variant="ghost" onClick={() => setMoveIds(ui.selection)}>
                Move
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  void dispatch(
                    {
                      type: 'task.status',
                      ids: ui.selection,
                      status: 'completed',
                    },
                    'Tasks completed',
                  );
                  ui.set({ selection: [] });
                }}
              >
                Complete
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  scoped(
                    { type: 'task.delete', ids: ui.selection },
                    allTasks.filter((t) => ui.selection.includes(t.id)),
                    'Tasks deleted',
                  );
                  ui.set({ selection: [] });
                }}
              >
                Delete
              </Button>
            </div>
          )}
          {ui.view !== 'profile' && (
            <Form
              className="mx-auto mt-3 mb-3 flex h-10 w-[calc(100%-32px)] max-w-[868px] shrink-0 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-muted-foreground focus-within:border-signal/60 focus-within:bg-surface-raised focus-within:ring-2 focus-within:ring-primary/10"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!quick.trim()) return;
                const task = newTask(quick, {
                  listId: list?.id ?? 'inbox',
                  plannedDate: quickDate
                    ? quickDate.date
                    : ui.view === 'today'
                      ? (ui.calendarDate ?? current)
                      : null,
                  plannedTime: quickDate?.time ?? null,
                  timezone: snapshot.preferences[0].timezone,
                });
                await dispatch({ type: 'task.create', task });
                setQuick('');
              }}
            >
              <Plus size={15} />
              <Input
                id="quick-add"
                aria-label="Add task"
                className="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-sm text-foreground shadow-none placeholder:text-muted-foreground hover:border-0 focus-visible:border-0 focus-visible:ring-0"
                placeholder={`Add task${!list && ui.view !== 'inbox' ? ' to Inbox' : ''}…`}
                value={quick}
                onChange={(e) => setQuick(e.target.value)}
              />
              {!quick && (
                <span
                  className="quick-add-hint text-xs text-muted-foreground max-[767px]:hidden"
                  aria-hidden="true"
                >
                  Quick add
                </span>
              )}
              {!quick && (
                <Kbd className="max-[767px]:hidden" aria-hidden="true">
                  ⌘K
                </Kbd>
              )}
              <Button
                variant="ghost"
                type="button"
                aria-label="Schedule new task"
                className={`hidden max-[767px]:inline-flex ${quickDate?.date ? 'text-signal' : ''}`}
                onClick={() => setQuickSchedule(true)}
              >
                <CalendarRange size={15} />
                {quickDate?.date && <small>{quickDate.date.slice(5)}</small>}
              </Button>
              {quick && (
                <Button
                  variant="ghost"
                  className="text-signal"
                  aria-label="Create task"
                  type="submit"
                >
                  <Plus size={18} />
                </Button>
              )}
            </Form>
          )}
          {ui.view === 'profile' ? (
            <ProfilePage
              preferences={snapshot.preferences[0]}
              email={email}
              dispatch={dispatch}
            />
          ) : (
            <div className="mx-auto w-full max-w-[900px] flex-1 overflow-y-auto px-4 pb-10 [scrollbar-gutter:stable] max-[767px]:pb-6">
              <SortableContext
                items={[
                  ...snapshot.sections
                    .filter((s) => s.listId === list?.id && !s.deletedAt)
                    .map((s) => `section:${s.id}`),
                  ...tasks.map((t) => `task:${t.id}`),
                ]}
                strategy={verticalListSortingStrategy}
              >
                {groups.map(([name, rows], groupIndex) => {
                  const section = snapshot.sections.find(
                      (s) =>
                        s.listId === list?.id &&
                        s.name === name &&
                        !s.deletedAt,
                    ),
                    isCollapsed = section
                      ? section.collapsed
                      : collapsed.includes(name);
                  const content = (
                    <section className={`mb-3 ${groupIndex > 0 ? 'mt-1' : ''}`}>
                      <div className="flex h-9 items-center justify-between border-b border-border">
                        <Button
                          variant="ghost"
                          className="gap-1.5 p-0 text-xs font-semibold text-foreground"
                          onClick={() =>
                            section
                              ? void dispatch({
                                  type: 'organization.put',
                                  entity: 'sections',
                                  value: {
                                    ...section,
                                    collapsed: !section.collapsed,
                                  },
                                })
                              : setCollapsed((v) =>
                                  v.includes(name)
                                    ? v.filter((n) => n !== name)
                                    : [...v, name],
                                )
                          }
                        >
                          {isCollapsed ? (
                            <ChevronRight size={13} />
                          ) : (
                            <ChevronDown size={13} />
                          )}
                          <span
                            className={
                              name === 'Earlier' ? 'text-overdue' : ''
                            }
                          >
                            {name}
                          </span>
                          <small className="text-xs text-muted-foreground">
                            {rows.length}
                          </small>
                        </Button>
                        {section && (
                          <ActionMenu
                            label={`Options for section ${section.name}`}
                            actions={[
                              {
                                label: 'Edit section',
                                action: () =>
                                  setOrg({ kind: 'sections', value: section }),
                              },
                              {
                                label: 'Move section up',
                                action: () =>
                                  void dispatch({
                                    type: 'organization.put',
                                    entity: 'sections',
                                    value: {
                                      ...section,
                                      position: section.position - 1024,
                                    },
                                  }),
                              },
                              {
                                label: 'Delete section',
                                danger: true,
                                action: () =>
                                  void dispatch(
                                    {
                                      type: 'organization.delete',
                                      entity: 'sections',
                                      id: section.id,
                                    },
                                    'Section removed; tasks kept',
                                  ),
                              },
                            ]}
                          >
                            <MoreHorizontal size={16} />
                          </ActionMenu>
                        )}
                      </div>
                      {!isCollapsed &&
                        rows.map((t) => (
                          <TaskRow
                            key={t.id}
                            task={t}
                            snapshot={shownSnapshot}
                            current={current}
                            dispatch={dispatch}
                            actions={actions(t)}
                            getActions={actions}
                          />
                        ))}
                    </section>
                  );
                  return section ? (
                    <SectionDrop key={name} section={section}>
                      {content}
                    </SectionDrop>
                  ) : (
                    <div key={name}>{content}</div>
                  );
                })}
                {snapshot.sections
                  .filter(
                    (s) =>
                      s.listId === list?.id &&
                      !s.deletedAt &&
                      !tasks.some((t) => t.sectionId === s.id),
                  )
                  .sort((a, b) => a.position - b.position)
                  .map((section) => (
                    <SectionDrop key={section.id} section={section}>
                      <div className="flex items-center gap-2.5 border-b border-border px-3 py-3.5 text-muted-foreground [&_button]:text-[11px] [&_button]:text-signal [&_small]:ml-auto [&_small]:text-muted-foreground">
                        <span>{section.name}</span>
                        <Button
                          variant="ghost"
                          onClick={() =>
                            setOrg({ kind: 'sections', value: section })
                          }
                        >
                          Edit
                        </Button>
                        <small>Move tasks here</small>
                      </div>
                    </SectionDrop>
                  ))}
              </SortableContext>
              {tasks.length === 0 && (
                <Empty className="mx-[15px] mt-[clamp(65px,17vh,170px)] mb-5 flex-none gap-0 p-0 text-center">
                  <div className="mb-2 grid size-14 place-items-center text-muted-foreground">
                    <CircleCheck size={32} strokeWidth={1} />
                  </div>
                  <h2 className="m-2 text-sm font-medium tracking-[-0.01em] text-foreground">
                    {ui.view === 'today'
                      ? 'A clear day ahead'
                      : 'A little room for what’s next'}
                  </h2>
                  <p className="m-0 max-w-[270px] text-xs leading-[1.7] text-muted-foreground">
                    Add a task and take it one thing at a time.
                  </p>
                </Empty>
              )}
            </div>
          )}
        </main>
        {selected && !selected.deletedAt && (
          <Modal
            open
            onClose={closeTask}
            title="Task details"
            className="w-[min(640px,calc(100vw-24px))] max-w-[640px] [&_[data-modal-body]]:px-0 [&_[data-modal-body]]:pb-0 max-[767px]:w-full max-[767px]:max-w-none"
          >
            <Detail
              key={selected.id}
              task={selected}
              snapshot={shownSnapshot}
              current={current}
              dispatch={dispatch}
              actions={actions}
              onSchedule={() => setScheduleIds([selected.id])}
              onRepeat={() => setRepeatId(selected.id)}
              onMove={() => setMoveIds([selected.id])}
              onPatch={(patch) =>
                scoped({ type: 'task.patch', ids: [selected.id], patch }, [
                  selected,
                ])
              }
            />
          </Modal>
        )}
        <nav
          className="fixed inset-x-0 bottom-0 z-30 hidden items-center border-t border-sidebar-border bg-background/95 max-[767px]:flex max-[767px]:h-[calc(64px+env(safe-area-inset-bottom))] max-[767px]:justify-between max-[767px]:px-2 max-[767px]:pt-1 max-[767px]:pb-[calc(5px+env(safe-area-inset-bottom))]"
          aria-label="Mobile navigation"
        >
          <Button
            variant="ghost"
            className={`${mobileNavClass} ${ui.view === 'inbox' ? 'active' : ''}`}
            onClick={() => navigate('inbox')}
          >
            <Inbox size={20} />
            <span>Inbox</span>
          </Button>
          <Button
            variant="ghost"
            className={`${mobileNavClass} ${ui.view === 'next7' ? 'active' : ''}`}
            onClick={() => navigate('next7')}
          >
            <CalendarRange size={20} />
            <span>Upcoming</span>
          </Button>
          <Button
            variant="default"
            data-mobile-add
            className="max-[767px]:-mt-4! max-[767px]:size-12! max-[767px]:min-w-12! max-[767px]:rounded-xl! max-[767px]:border! max-[767px]:border-signal/70! max-[767px]:bg-primary! max-[767px]:text-primary-foreground! max-[767px]:shadow-xl! max-[767px]:shadow-black/40!"
            aria-label="Add a task"
            disabled={ui.view === 'profile'}
            onClick={() => document.getElementById('quick-add')?.focus()}
          >
            <Plus size={22} />
            <span>Add</span>
          </Button>
          <Button
            variant="ghost"
            className={`${mobileNavClass} ${ui.drawer ? 'active' : ''}`}
            onClick={() => ui.set({ drawer: true })}
          >
            <MenuIcon size={21} />
            <span>Lists</span>
          </Button>
          <Button
            variant="ghost"
            className={`${mobileNavClass} ${ui.view === 'profile' ? 'active' : ''}`}
            onClick={() => navigate('profile')}
          >
            <UserRound size={24} />
            <span>Profile</span>
          </Button>
        </nav>
      </div>
      {org && (
        <OrganizationDialog
          key={org.value.id}
          editing={org}
          snapshot={snapshot}
          onClose={() => setOrg(null)}
          dispatch={dispatch}
        />
      )}{' '}
      {quickSchedule && (
        <ScheduleDialog
          date={
            quickDate
              ? quickDate.date
              : ui.view === 'today'
                ? (ui.calendarDate ?? current)
                : null
          }
          time={quickDate?.time ?? null}
          timezone={snapshot.preferences[0].timezone}
          weekStarts={snapshot.preferences[0].weekStart}
          onClose={() => setQuickSchedule(false)}
          onSave={(date, time) => setQuickDate({ date, time })}
        />
      )}{' '}
      {scheduleIds && (
        <ScheduleDialog
          date={scheduleTask?.plannedDate ?? null}
          time={scheduleTask?.plannedTime ?? null}
          timezone={scheduleTask?.timezone ?? snapshot.preferences[0].timezone}
          weekStarts={snapshot.preferences[0].weekStart}
          onClose={() => setScheduleIds(null)}
          onSave={(date, time) =>
            scoped(
              {
                type: 'task.patch',
                ids: scheduleIds,
                patch: { plannedDate: date, plannedTime: time },
              },
              allTasks.filter((t) => scheduleIds.includes(t.id)),
              'Schedule updated',
            )
          }
        />
      )}{' '}
      {repeatTask && (
        <RepeatDialog
          rule={
            snapshot.series.find((s) => s.id === repeatTask.seriesId)?.rule ??
            null
          }
          date={repeatTask.plannedDate ?? current}
          onClose={() => setRepeatId(null)}
          onSave={(rule) => {
            if (!repeatTask.plannedDate) {
              toast.error('Choose a scheduled date first.');
              setScheduleIds([repeatTask.id]);
              return;
            }
            scoped(
              { type: 'repeat', id: repeatTask.id, rule },
              [repeatTask],
              'Repeat updated',
            );
          }}
        />
      )}{' '}
      {moveIds && (
        <MoveDialog
          ids={moveIds}
          snapshot={shownSnapshot}
          dispatch={dispatch}
          onClose={() => setMoveIds(null)}
        />
      )}{' '}
      {scope && (
        <Modal
          open
          onClose={() => setScope(null)}
          title="Change repeating task"
        >
          <p>Which occurrences should this change affect?</p>
          <div className="mt-[15px] flex flex-col gap-[7px] [&_button]:justify-start [&_button]:rounded-[5px] [&_button]:bg-foreground/[0.03] [&_button]:px-3 [&_button]:py-2.5 [&_button]:text-left [&_button]:hover:bg-primary/10">
            {(
              [
                { id: 'one', label: 'This occurrence' },
                { id: 'future', label: 'This and future occurrences' },
                { id: 'series', label: 'Entire series' },
              ] as const
            )
              .filter((v) => scope.command.type !== 'repeat' || v.id !== 'one')
              .map((v) => (
                <Button
                  variant="ghost"
                  key={v.id}
                  onClick={() => {
                    void dispatch(
                      { ...scope.command, scope: v.id } as Command,
                      scope.message,
                    );
                    setScope(null);
                  }}
                >
                  {v.label}
                </Button>
              ))}
          </div>
          <p className={formHintClass}>Completed tasks stay with their list.</p>
        </Modal>
      )}
    </DndContext>
  );
}
function MoveDialog({
  ids,
  snapshot,
  dispatch,
  onClose,
}: {
  ids: string[];
  snapshot: Snapshot;
  dispatch: Dispatch;
  onClose: () => void;
}) {
  const task = snapshot.tasks.find((t) => t.id === ids[0]),
    [list, setList] = useState(task?.listId ?? 'inbox'),
    [section, setSection] = useState(task?.sectionId ?? ''),
    [parent, setParent] = useState(task?.parentId ?? '');
  return (
    <Modal open onClose={onClose} title="Move tasks">
      <Field>
        <FieldLabel htmlFor="app-field-0">List</FieldLabel>
        <SelectField
          id="app-field-0"
          aria-label="Destination list"
          value={list}
          onValueChange={(selectedValue) => {
            setList(selectedValue);
            setSection('');
            setParent('');
          }}
        >
          {snapshot.lists
            .filter((l) => !l.deletedAt && !l.archived)
            .map((l) => (
              <SelectItem key={l.id} value={l.id}>
                {l.name}
              </SelectItem>
            ))}
        </SelectField>
      </Field>
      <Field>
        <FieldLabel htmlFor="app-field-1">Section</FieldLabel>
        <SelectField
          id="app-field-1"
          aria-label="Destination section"
          value={section}
          onValueChange={(selectedValue) => setSection(selectedValue)}
        >
          <SelectItem value="">No section</SelectItem>
          {snapshot.sections
            .filter((s) => s.listId === list && !s.deletedAt)
            .map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.name}
              </SelectItem>
            ))}
        </SelectField>
      </Field>
      <Field>
        <FieldLabel htmlFor="app-field-2">Parent task</FieldLabel>
        <SelectField
          id="app-field-2"
          aria-label="Parent task"
          value={parent}
          onValueChange={(selectedValue) => setParent(selectedValue)}
        >
          <SelectItem value="">Top-level task</SelectItem>
          {snapshot.tasks
            .filter(
              (t) =>
                t.listId === list &&
                !t.parentId &&
                !t.deletedAt &&
                !ids.includes(t.id) &&
                !t.seriesId,
            )
            .map((t) => (
              <SelectItem key={t.id} value={t.id}>
                {t.title}
              </SelectItem>
            ))}
        </SelectField>
      </Field>
      <div className={modalActionsClass}>
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="default"
          className={primaryButtonClass}
          onClick={async () => {
            await dispatch(
              {
                type: 'task.patch',
                ids,
                patch: {
                  listId: list,
                  sectionId: section || null,
                  parentId: parent || null,
                },
              },
              'Tasks moved',
            );
            onClose();
          }}
        >
          Move
        </Button>
      </div>
    </Modal>
  );
}
function ProfilePage({
  preferences,
  email,
  dispatch,
}: {
  preferences: Preferences;
  email: string;
  dispatch: Dispatch;
}) {
  const [value, setValue] = useState(preferences),
    [error, setError] = useState('');
  return (
    <div className="flex-1 overflow-y-auto px-6 pt-[38px] pb-[90px] max-[767px]:px-3.5 max-[767px]:pt-4 max-[767px]:pb-[110px]">
      <Card className="mx-auto w-[min(100%,560px)] max-w-[560px] gap-0 rounded-xl border border-border bg-card px-7 pt-[26px] pb-6 shadow-xl shadow-black/10 ring-0 max-[767px]:px-[18px] max-[767px]:pt-[22px] max-[767px]:pb-5">
        <h2 className="mt-0 mb-5 text-[19px] font-semibold tracking-[-0.025em] text-foreground">
          Account & preferences
        </h2>
        <div className="mb-[22px] flex items-center gap-2.5 border-b border-border pb-5">
          <div className="grid size-9 shrink-0 place-items-center rounded-[9px] bg-surface-raised text-foreground">
            {email[0].toUpperCase()}
          </div>
          <span className="min-w-0 [overflow-wrap:anywhere] font-medium text-foreground">
            {email}
            <small className="mt-1 block text-[11px] font-normal text-muted-foreground">
              Personal workspace
            </small>
          </span>
        </div>
        <div className="grid gap-[15px] [&_[data-slot=field]]:gap-1.5 [&_[data-slot=field-label]]:text-xs [&_[data-slot=input]]:h-[37px] [&_[data-slot=select-trigger]]:h-[37px]">
          <Field>
            <FieldLabel htmlFor="app-field-3">Timezone</FieldLabel>
            <Input
              id="app-field-3"
              aria-label="Timezone"
              value={value.timezone}
              onChange={(e) =>
                setValue((v) => ({ ...v, timezone: e.target.value }))
              }
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="app-field-4">Week starts on</FieldLabel>
            <SelectField
              id="app-field-4"
              value={value.weekStart}
              onValueChange={(selectedValue) =>
                setValue((v) => ({
                  ...v,
                  weekStart: Number(selectedValue) as 0 | 1,
                }))
              }
            >
              <SelectItem value={1}>Monday</SelectItem>
              <SelectItem value={0}>Sunday</SelectItem>
            </SelectField>
          </Field>
          <Field>
            <FieldLabel htmlFor="app-field-5">Time format</FieldLabel>
            <SelectField
              id="app-field-5"
              value={value.hourCycle}
              onValueChange={(selectedValue) =>
                setValue((v) => ({
                  ...v,
                  hourCycle: selectedValue as 'h12' | 'h23',
                }))
              }
            >
              <SelectItem value="h23">24-hour</SelectItem>
              <SelectItem value="h12">12-hour</SelectItem>
            </SelectField>
          </Field>
        </div>
        {error && (
          <p role="alert" className="mt-4 text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="mt-6 flex gap-2 border-t border-border pt-[19px] [&_[data-slot=button]]:h-[35px] [&_[data-slot=button]]:rounded-[7px] [&_[data-slot=button]]:px-3 [&_[data-slot=button]:first-child]:text-muted-foreground [&_[data-slot=button]:nth-child(2)]:ml-auto">
          <Button
            variant="ghost"
            onClick={async () => {
              try {
                const result = await authClient.signOut();
                if (result.error) throw new Error(result.error.message);
              } catch (e) {
                setError(
                  e instanceof Error ? e.message : 'Could not sign out.',
                );
              }
            }}
          >
            Sign out
          </Button>
          <Button
            variant="default"
            className={`${primaryButtonClass} min-w-20`}
            onClick={async () => {
              try {
                await dispatch({ type: 'preferences', value });
                setError('');
                toast.success('Preferences saved');
              } catch (e) {
                setError(
                  e instanceof Error ? e.message : 'Invalid preference.',
                );
              }
            }}
          >
            Save
          </Button>
        </div>
      </Card>
    </div>
  );
}
