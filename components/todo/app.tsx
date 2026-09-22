'use client';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Alert } from '@/components/ui/alert';
import { Empty } from '@/components/ui/empty';
import { NavigationSheet, TaskDetailsPanel } from './primitives';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { SelectItem } from '@/components/ui/select';
import { Form } from '@/components/ui/form';
import { SelectField } from '@/components/ui/select-field';
import { Field, FieldLabel } from '@/components/ui/field';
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
  CalendarDays,
  CalendarRange,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  Inbox,
  Layers,
  List as ListIcon,
  LoaderCircle,
  Menu as MenuIcon,
  MoreHorizontal,
  Plus,
  UserRound,
  Sun,
  X,
  ArrowDownWideNarrow,
} from 'lucide-react';
import { toast } from 'sonner';
import { Toaster } from '@/components/ui/sonner';
import { authClient } from '@/lib/auth-client';
import {
  clearOffline,
  enqueue,
  materialize,
  readOffline,
  rememberOwner,
  resolveConflict,
  syncOffline,
  watchOffline,
  type LocalState,
} from '@/lib/offline';
import {
  newTask,
  type Change,
  type Command,
  type Snapshot,
  type Task,
  type Preferences,
  type Sort,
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
import { Calendar } from './calendar';
import { WeekStrip } from './week-strip';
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
  { id: 'all', label: 'All', icon: Layers },
  { id: 'today', label: 'Today', icon: Sun },
  { id: 'next7', label: 'Next 7 Days', icon: CalendarRange },
  { id: 'inbox', label: 'Inbox', icon: Inbox },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
];
export function TodoApp() {
  const { data: session, isPending } = authClient.useSession();
  const [state, setState] = useState<LocalState | null>(null),
    [storageError, setStorageError] = useState('');
  useEffect(() => {
    let alive = true;
    const refresh = () =>
      void readOffline()
        .then((s) => {
          if (alive) setState(s);
        })
        .catch(() => {
          if (alive)
            setStorageError(
              'Site storage is unavailable. Enable browser storage to save tasks.',
            );
        });
    const unwatch = watchOffline(refresh);
    refresh();
    return () => {
      alive = false;
      unwatch();
    };
  }, []);
  useEffect(() => {
    if (session)
      void rememberOwner(session.user.email)
        .then(() => syncOffline())
        .catch((e) => setStorageError(String(e)));
  }, [session]);
  useEffect(() => {
    const resume = () => {
      if (document.visibilityState === 'visible') void syncOffline();
    };
    window.addEventListener('online', resume);
    window.addEventListener('focus', resume);
    document.addEventListener('visibilitychange', resume);
    const timer = setInterval(resume, 30000);
    return () => {
      window.removeEventListener('online', resume);
      window.removeEventListener('focus', resume);
      document.removeEventListener('visibilitychange', resume);
      clearInterval(timer);
    };
  }, []);
  return (
    <MotionConfig reducedMotion="user">
      {storageError ? (
        <main className="loading-screen" role="alert">
          {storageError}
        </main>
      ) : !state || (isPending && !state.email) ? (
        <main className="loading-screen" aria-label="Opening ToDo">
          <LoaderCircle size={24} className="spin" />
        </main>
      ) : state.email ? (
        <Workspace state={state} />
      ) : (
        <SignIn />
      )}
      <Toaster
        theme="dark"
        visibleToasts={1}
        mobileOffset={{
          bottom: 'calc(72px + env(safe-area-inset-bottom))',
          left: 16,
          right: 16,
        }}
        position="bottom-center"
        toastOptions={{ duration: 6000 }}
      />
    </MotionConfig>
  );
}
function Workspace({ state }: { state: LocalState }) {
  const ui = useUI(),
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
    [collapsed, setCollapsed] = useState<string[]>([]),
    [online, setOnline] = useState(true);
  let snapshot: Snapshot;
  try {
    snapshot = materialize(state);
  } catch {
    snapshot = state.server;
  }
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
    sort = list?.sort ?? ui.sort;
  const title =
    views.find((v) => v.id === ui.view)?.label ??
    list?.name ??
    (ui.view === 'completed'
      ? 'Completed'
      : ui.view === 'profile'
        ? 'Profile'
        : 'Today');
  useEffect(() => {
    const fromUrl = () => {
      const previous = useUI.getState().selected;
      const selected = new URL(location.href).searchParams.get('task');
      useUI.getState().set({ selected });
      if (!selected) restoreTaskFocus(previous);
    };
    fromUrl();
    window.addEventListener('popstate', fromUrl);
    const network = () => setOnline(navigator.onLine);
    network();
    window.addEventListener('online', network);
    window.addEventListener('offline', network);
    return () => {
      window.removeEventListener('popstate', fromUrl);
      window.removeEventListener('online', network);
      window.removeEventListener('offline', network);
    };
  }, []);
  const undoHistory = useRef<Change[][]>([]);
  useEffect(() => {
    const undo = (event: KeyboardEvent) => {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === 'z' &&
        !interactive(event.target)
      ) {
        const changes = undoHistory.current.pop();
        if (changes) {
          event.preventDefault();
          void enqueue({ type: 'undo', changes })
            .then(() => toast('Action undone'))
            .catch((e) => toast.error(e.message));
        }
      }
    };
    window.addEventListener('keydown', undo);
    return () => window.removeEventListener('keydown', undo);
  }, []);
  const dispatch: Dispatch = useCallback(async (command, message) => {
    try {
      const inverse = await enqueue(command);
      if (message)
        toast(message, {
          action: {
            label: 'Undo',
            onClick: () => {
              void enqueue({ type: 'undo', changes: inverse }).catch((e) =>
                toast.error(e.message),
              );
            },
          },
        });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Could not save changes.',
      );
      throw error;
    }
  }, []);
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
        const dateGrouping =
          ['today', 'next7', 'calendar'].includes(ui.view) ||
          (ui.view === 'all' && snapshot.preferences[0].groupBy === 'date');
        const destination = dateGrouping ? t.listId : target.listId;
        const schedulePatch =
          dateGrouping && target.plannedDate !== t.plannedDate
            ? {
                plannedDate: target.plannedDate,
                ...(ui.view === 'calendar'
                  ? { plannedTime: target.plannedTime }
                  : {}),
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
      mode: 'list',
      ...(view === 'today' ? { calendarDate: current } : {}),
    });
  const tasks = sortTasks(
      visibleTasks(shownSnapshot, ui.view, current).filter(
        (t) =>
          ui.view === 'completed' || t.status === 'open' || list?.showCompleted,
      ),
      sort,
    ),
    groups = groupTasks(
      shownSnapshot,
      tasks,
      ui.view,
      current,
      snapshot.preferences[0].groupBy,
    );
  const scheduleTask = scheduleIds?.[0]
      ? resolveTask(shownSnapshot, scheduleIds[0])
      : undefined,
    repeatTask = repeatId ? resolveTask(shownSnapshot, repeatId) : undefined;
  const selectAll = () => ui.set({ selection: tasks.map((t) => t.id) });
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={dragEnd}
    >
      <div className={`todo-app ${selected ? 'has-detail' : ''}`}>
        <nav className="nav-rail" aria-label="Main navigation">
          <div className="brand-icon" title="ToDo">
            <Check size={22} />
          </div>
          <Button
            variant="ghost"
            className={
              !['calendar', 'profile'].includes(ui.view) ? 'active' : ''
            }
            aria-label="Tasks"
            onClick={() => navigate('today')}
          >
            <CircleCheck size={22} />
          </Button>
          <Button
            variant="ghost"
            className={ui.view === 'calendar' ? 'active' : ''}
            aria-label="Calendar navigation"
            onClick={() => navigate('calendar')}
          >
            <CalendarDays size={22} />
          </Button>
          <div className="rail-spacer" />
          <Button
            variant="ghost"
            aria-label="Profile"
            onClick={() => navigate('profile')}
          >
            <UserRound size={21} />
          </Button>
          <div className="avatar" title={state.email}>
            {state.email[0].toUpperCase()}
          </div>
        </nav>
        <NavigationSheet
          open={ui.drawer}
          onClose={() => ui.set({ drawer: false })}
        >
          <div className="sidebar-brand">
            <span>ToDo</span>
            <Button
              variant="ghost"
              className="icon-button"
              aria-label="Close navigation"
              onClick={() => ui.set({ drawer: false })}
            >
              <X size={17} />
            </Button>
          </div>
          <div className="smart-views">
            {views.map((v) => (
              <Button
                variant="ghost"
                key={v.id}
                className={`sidebar-link ${ui.view === v.id ? 'active' : ''}`}
                onClick={() => navigate(v.id)}
              >
                <v.icon size={18} />
                <span>{v.label}</span>
                {v.id !== 'calendar' && (
                  <small>
                    {visibleTasks(shownSnapshot, v.id, current).filter(
                      (t) => t.status === 'open',
                    ).length || ''}
                  </small>
                )}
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
          <div className="sidebar-bottom">
            <Button
              variant="ghost"
              className={`sidebar-link ${ui.view === 'completed' ? 'active' : ''}`}
              onClick={() => navigate('completed')}
            >
              <CheckCheck size={17} />
              <span>Completed</span>
            </Button>
            <Button
              variant="ghost"
              className="mobile-settings sidebar-link"
              onClick={() => navigate('profile')}
            >
              <UserRound size={17} />
              <span>Profile</span>
            </Button>
          </div>
        </NavigationSheet>
        <main className="main-panel">
          <header className="main-header">
            <Button
              variant="ghost"
              className="icon-button sidebar-toggle"
              aria-label="Open lists"
              onClick={() => ui.set({ drawer: !ui.drawer })}
            >
              <MenuIcon size={21} />
            </Button>
            <h1>{title}</h1>
            {list && (
              <span
                className="header-list-dot"
                style={{ background: list.color }}
              />
            )}
            <div className="header-actions" hidden={ui.view === 'profile'}>
              <ToggleGroup
                className="mode-switch"
                aria-label="View mode"
                value={[ui.mode]}
                onValueChange={(values) => {
                  const mode = values[0] as
                    | 'list'
                    | 'week'
                    | '3day'
                    | undefined;
                  if (mode)
                    ui.set({
                      mode,
                      ...(mode !== 'list' ? { view: 'calendar' } : {}),
                    });
                }}
              >
                {(['list', 'week', '3day'] as const).map((m) => (
                  <ToggleGroupItem value={m} key={m}>
                    {m === 'list' ? (
                      <ListIcon size={16} />
                    ) : m === 'week' ? (
                      'Week'
                    ) : (
                      '3-day'
                    )}
                    {m === 'list' && <span>List</span>}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
              <ActionMenu
                label="Sort and group"
                actions={[
                  ...(['manual', 'date', 'title', 'created'] as Sort[]).map(
                    (v, i) => ({
                      label: [
                        'Manual order',
                        'Scheduled date',
                        'Title',
                        'Creation date',
                      ][i],
                      checked: sort === v,
                      action: () =>
                        list
                          ? void dispatch({
                              type: 'organization.put',
                              entity: 'lists',
                              value: { ...list, sort: v },
                            })
                          : ui.set({ sort: v }),
                    }),
                  ),
                  {
                    label: 'Group by date',
                    checked: snapshot.preferences[0].groupBy === 'date',
                    action: () =>
                      void dispatch({
                        type: 'preferences',
                        value: { ...snapshot.preferences[0], groupBy: 'date' },
                      }),
                  },
                  {
                    label: 'Group by list',
                    checked: snapshot.preferences[0].groupBy === 'list',
                    action: () =>
                      void dispatch({
                        type: 'preferences',
                        value: { ...snapshot.preferences[0], groupBy: 'list' },
                      }),
                  },
                ]}
              >
                <ArrowDownWideNarrow size={18} />
              </ActionMenu>
              <ActionMenu
                label="View options"
                actions={[
                  { label: 'Select all tasks', action: selectAll },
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
                        {
                          label: list.showCompleted
                            ? 'Hide completed tasks'
                            : 'Show completed tasks',
                          action: () =>
                            void dispatch({
                              type: 'organization.put',
                              entity: 'lists',
                              value: {
                                ...list,
                                showCompleted: !list.showCompleted,
                              },
                            }),
                        },
                      ]
                    : []),
                ]}
              >
                <MoreHorizontal size={20} />
              </ActionMenu>
            </div>
          </header>
          {ui.view === 'calendar' && (
            <WeekStrip
              snapshot={snapshot}
              current={current}
              selected={ui.calendarDate ?? current}
              onSelect={(date) =>
                ui.set({
                  calendarDate: date,
                  view: 'calendar',
                  mode: ui.mode,
                  selection: [],
                })
              }
            />
          )}
          {(state.error ||
            !online ||
            state.operations.length > 0 ||
            state.uploads.length > 0) && (
            <Alert
              as="output"
              className={`sync-status ${state.error ? 'sync-error' : ''}`}
            >
              <span>
                {state.error ||
                  (!online
                    ? 'Offline · Changes saved on this device'
                    : `${state.operations.length + state.uploads.length} change${state.operations.length + state.uploads.length === 1 ? '' : 's'} waiting to sync`)}
              </span>
              {state.authRequired ? (
                <Button
                  variant="ghost"
                  onClick={() =>
                    void authClient.signIn.social({
                      provider: 'google',
                      callbackURL: location.pathname + location.search,
                    })
                  }
                >
                  Sign in
                </Button>
              ) : (
                !state.conflict && (
                  <Button variant="ghost" onClick={() => void syncOffline()}>
                    Retry
                  </Button>
                )
              )}
              {state.conflict && (
                <>
                  <Button
                    variant="ghost"
                    onClick={() =>
                      void resolveConflict(true).catch((e) =>
                        toast.error(e.message),
                      )
                    }
                  >
                    Keep local
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => void resolveConflict(false)}
                  >
                    Use server
                  </Button>
                  <Collapsible>
                    <CollapsibleTrigger render={<Button variant="ghost" />}>
                      Compare
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <pre>
                        {JSON.stringify(
                          {
                            local: state.operations.map((o) => o.command),
                            server: state.conflict.tasks.filter((t) =>
                              state.operations.some((o) =>
                                JSON.stringify(o.command).includes(t.id),
                              ),
                            ),
                          },
                          null,
                          2,
                        )}
                      </pre>
                    </CollapsibleContent>
                  </Collapsible>
                </>
              )}
            </Alert>
          )}
          {ui.selection.length > 0 && (
            <div className="bulk-toolbar">
              <Button
                variant="ghost"
                className="icon-button"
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
          {!['completed', 'profile'].includes(ui.view) && (
            <Form
              className="quick-add"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!quick.trim()) return;
                const task = newTask(quick, {
                  listId: list?.id ?? 'inbox',
                  plannedDate: quickDate
                    ? quickDate.date
                    : ui.view === 'today'
                      ? current
                      : ui.view === 'calendar'
                        ? (ui.calendarDate ?? current)
                        : null,
                  plannedTime: quickDate?.time ?? null,
                  timezone: snapshot.preferences[0].timezone,
                });
                await dispatch({ type: 'task.create', task });
                setQuick('');
              }}
            >
              <Plus size={18} />
              <Input
                id="quick-add"
                aria-label="Add task"
                placeholder={`Add task${!list && ui.view !== 'inbox' ? ' to Inbox' : ''}`}
                value={quick}
                onChange={(e) => setQuick(e.target.value)}
              />
              <Button
                variant="ghost"
                type="button"
                aria-label="Schedule new task"
                className={quickDate?.date ? 'date-label' : ''}
                onClick={() => setQuickSchedule(true)}
              >
                <CalendarDays size={17} />
                {quickDate?.date && <small>{quickDate.date.slice(5)}</small>}
              </Button>
              {quick && (
                <Button
                  variant="ghost"
                  className="add-submit"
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
              email={state.email}
              dispatch={dispatch}
            />
          ) : ui.view === 'calendar' || ui.mode !== 'list' ? (
            <Calendar
              snapshot={snapshot}
              current={current}
              dispatch={dispatch}
              actions={actions}
            />
          ) : (
            <div className="task-scroll">
              <SortableContext
                items={[
                  ...snapshot.sections
                    .filter((s) => s.listId === list?.id && !s.deletedAt)
                    .map((s) => `section:${s.id}`),
                  ...tasks.map((t) => `task:${t.id}`),
                ]}
                strategy={verticalListSortingStrategy}
              >
                {groups.map(([name, rows]) => {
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
                    <section className="task-group">
                      <div className="group-header">
                        <Button
                          variant="ghost"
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
                          <span className={name === 'Earlier' ? 'overdue' : ''}>
                            {name}
                          </span>
                          <small>{rows.length}</small>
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
                      <div className="empty-section">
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
                <Empty className="empty-state">
                  <div className="empty-illustration">
                    {ui.view === 'completed' ? (
                      <CheckCheck size={38} strokeWidth={1} />
                    ) : (
                      <CircleCheck size={42} strokeWidth={1} />
                    )}
                  </div>
                  <h2>
                    {ui.view === 'today'
                      ? 'A clear day ahead'
                      : ui.view === 'completed'
                        ? 'Your progress belongs here'
                        : 'A little room for what’s next'}
                  </h2>
                  <p>
                    {ui.view === 'completed'
                      ? 'Completed tasks will appear here.'
                      : 'Add a task and take it one thing at a time.'}
                  </p>
                </Empty>
              )}
            </div>
          )}
        </main>
        {selected && !selected.deletedAt && (
          <TaskDetailsPanel onClose={closeTask}>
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
          </TaskDetailsPanel>
        )}
        {!['completed', 'profile'].includes(ui.view) && (
          <Button
            variant="default"
            className="floating-add"
            aria-label="Add a task"
            onClick={() =>
              document.getElementById('quick-add')?.focus()
            }
          >
            <Plus size={24} />
          </Button>
        )}
        <nav className="bottom-nav" aria-label="Mobile navigation">
          <Button
            variant="ghost"
            className={
              !['calendar', 'profile'].includes(ui.view) ? 'active' : ''
            }
            onClick={() => navigate('today')}
          >
            <CircleCheck size={21} />
            <span>Tasks</span>
          </Button>
          <Button
            variant="ghost"
            className={ui.view === 'calendar' ? 'active' : ''}
            onClick={() => navigate('calendar')}
          >
            <CalendarDays size={21} />
            <span>Calendar</span>
          </Button>
          <Button
            variant="ghost"
            className={ui.view === 'profile' ? 'active' : ''}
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
                ? current
                : ui.view === 'calendar'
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
          <div className="scope-options">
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
          <p className="form-hint">Completed history stays in Completed.</p>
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
      <div className="modal-actions">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="default"
          className="primary"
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
    <div className="profile-scroll">
      <Card className="profile-card">
        <h2>Account & preferences</h2>
        <div className="settings-account">
          <div className="avatar">{email[0].toUpperCase()}</div>
          <span>
            {email}
            <small>Personal workspace</small>
          </span>
        </div>
        <div className="profile-fields">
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
        {error && <p role="alert">{error}</p>}
        <div className="profile-actions">
          <Button variant="outline" onClick={() => void syncOffline()}>
            Sync now
          </Button>
          <Button
            variant="ghost"
            onClick={async () => {
              try {
                const s = await readOffline();
                if (s.operations.length || s.uploads.length)
                  throw new Error('Sync your changes before signing out.');
                const result = await authClient.signOut();
                if (result.error) throw new Error(result.error.message);
                await clearOffline();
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
            className="primary"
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
