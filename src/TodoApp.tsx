import { Badge } from '@/src/components/ui/badge';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/src/components/ui/command';
import * as Dropdown from '@/src/components/ui/dropdown-menu';
import { Kbd } from '@/src/components/ui/kbd';
import { projectText } from '@/src/lib/project-colors';
import {
  closestCenter,
  DndContext,
  DragOverlay,
  KeyboardCode,
  KeyboardSensor,
  MouseSensor,
  pointerWithin,
  TouchSensor,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragMoveEvent,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import {
  ArrowsInLineVertical,
  ArrowsOutLineVertical,
  CalendarDays,
  Check,
  Columns3,
  List,
  Pencil,
  Archive,
  Trash2,
  ChevronLeft,
  ChevronRight,
  SquareCheck,
  Hash,
  Inbox,
  Keyboard,
  Layers,
  LogOut,
  MoreHorizontal,
  PanelLeftOpen,
  Plus,
  UserRound,
} from '@/src/components/ui/icons';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { toast } from 'sonner';
import { AppDialog as Dialog } from './components/AppDialog';
import { Auth } from './components/Auth';
import { AppLoading } from './components/AppLoading';
import { ConfirmDialog } from './components/ConfirmDialog';
import { KanbanBoard } from './components/KanbanBoard';
import { MobileNavigation } from './components/MobileNavigation';
import { MobileSearchScreen } from './components/MobileSearchScreen';
import { Navigation } from './components/Navigation';
import { ProjectEditor } from './components/ProjectEditor';
import { ProjectTaskList } from './components/ProjectTaskList';
import { ThemeControl } from './components/ThemeControl';
import { SyncStatus } from './components/SyncStatus';
import { TaskEditor } from './components/TaskEditor';
import { TaskComposer } from './components/TaskComposer';
import { WeeklyNotes } from './components/WeeklyNotes';
import { Button } from './components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from './components/ui/tooltip';
import { Upcoming } from './components/Upcoming';
import { completionTimestamp } from './lib/completion';
import {
  APP_TIME_ZONE,
  dateLabel,
  dateObject,
  dayKey,
  shiftDay,
  weekNumber,
  weekStart,
} from './lib/dates';
import {
  moveTaskHierarchy,
  type HierarchySource,
  type HierarchyTarget,
} from './lib/task-hierarchy';
import { useStore } from './store';
import { type Project, type Task } from './types';
const icons = { inbox: Inbox, upcoming: CalendarDays };
const viewNames = {
  inbox: 'Someday',
  upcoming: 'Week',
};
function MenuItem({
  children,
  onSelect,
  danger = false,
}: {
  children: ReactNode;
  onSelect: () => void;
  danger?: boolean;
}) {
  return (
    <Dropdown.DropdownMenuItem
      className="menu-item"
      variant={danger ? 'destructive' : 'default'}
      onSelect={onSelect}
    >
      {children}
    </Dropdown.DropdownMenuItem>
  );
}
export default function App() {
  const store = useStore();
  const { view, tasks, projects, mode } = store;
  const [sidebarState, setSidebarState] = useState({
    view,
    open: false,
  });
  const sidebar = sidebarState.view === view && sidebarState.open;
  const setSidebar = (open: boolean) => setSidebarState({ view, open });
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const [layout, setLayout] = useState<'list' | 'board'>('list');
  const [selectedDate, setSelectedDate] = useState(dayKey());
  const [upcomingLayout, setUpcomingLayout] = useState<'list' | 'board'>(
    'list',
  );
  const weekScrollPositions = useRef<
    Partial<Record<'list' | 'board', { top: number; left: number }>>
  >({});
  function toggleSidebar() {
    setSidebarCollapsed((collapsed) => !collapsed);
  }
  const [mobile, setMobile] = useState(
    () => window.matchMedia('(max-width:760px)').matches,
  );
  const [editor, setEditor] = useState<{ task: Task } | null>(null);
  const [creating, setCreating] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [inlineAddState, setInlineAddState] = useState({
    view,
    open: false,
  });
  const inlineAdd = inlineAddState.view === view && inlineAddState.open;
  const setInlineAdd = useCallback(
    (open: boolean) => setInlineAddState({ view, open }),
    [view],
  );
  const [search, setSearch] = useState(false);
  const [query, setQuery] = useState('');
  const [shortcuts, setShortcuts] = useState(false);
  const [projectEditor, setProjectEditor] = useState<Partial<Project> | null>(
    null,
  );
  const [deleteProject, setDeleteProject] = useState<Project | null>(null);
  const [hideCompleted, setHideCompleted] = useState(false);
  const [subtasksExpanded, setSubtasksExpanded] = useState(true);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [draggingTitle, setDraggingTitle] = useState<string | null>(null);
  const [draggingWidth, setDraggingWidth] = useState<number | null>(null);
  const [dropHint, setDropHint] = useState<HierarchyTarget | null>(null);
  const [dropFeedback, setDropFeedback] = useState<string | null>(null);
  const dragPointer = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    const pointer = (event: PointerEvent) => {
      dragPointer.current = { x: event.clientX, y: event.clientY };
    };
    const touch = (event: TouchEvent) => {
      const contact = event.touches[0];
      if (contact)
        dragPointer.current = { x: contact.clientX, y: contact.clientY };
    };
    window.addEventListener('pointermove', pointer, true);
    window.addEventListener('touchmove', touch, true);
    return () => {
      window.removeEventListener('pointermove', pointer, true);
      window.removeEventListener('touchmove', touch, true);
    };
  }, []);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 250, tolerance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: {
        start: [KeyboardCode.Space],
        cancel: [KeyboardCode.Esc],
        end: [KeyboardCode.Space, KeyboardCode.Enter],
      },
    }),
  );
  const collisionDetection: CollisionDetection = (args) => {
    const droppableContainers = args.droppableContainers.filter(
      (container) => container.id !== args.active.id,
    );
    if (args.pointerCoordinates) {
      const hits = pointerWithin({
        ...args,
        droppableContainers,
      });
      for (const kind of ['subtask', 'task', 'project', 'board', 'date']) {
        const preferred = hits.find(
          (hit) =>
            droppableContainers.find((container) => container.id === hit.id)
              ?.data.current?.kind === kind,
        );
        if (preferred) return [preferred];
      }
      // A pointer released outside a target is a cancelled placement.
      return [];
    }
    return closestCenter({
      ...args,
      droppableContainers: droppableContainers.filter(
        (c) =>
          c.data.current?.kind === 'task' ||
          c.data.current?.kind === 'subtask' ||
          c.data.current?.kind === 'board' ||
          c.data.current?.kind === 'date',
      ),
    });
  };
  function dragPoint(event: DragMoveEvent | DragEndEvent) {
    if (event.activatorEvent instanceof KeyboardEvent) {
      const rect = event.active.rect.current.translated;
      return rect ? { x: rect.left, y: rect.top + rect.height / 2 } : null;
    }
    if (dragPointer.current) return dragPointer.current;
    const start = event.activatorEvent;
    if (start instanceof MouseEvent || start instanceof PointerEvent)
      return {
        x: start.clientX + event.delta.x,
        y: start.clientY + event.delta.y,
      };
    if (start instanceof TouchEvent) {
      const touch = start.touches[0] || start.changedTouches[0];
      if (touch)
        return {
          x: touch.clientX + event.delta.x,
          y: touch.clientY + event.delta.y,
        };
    }
    return null;
  }
  function placementFor(
    event: DragMoveEvent | DragEndEvent,
  ): HierarchyTarget | null {
    const over = event.over;
    const kind = over?.data.current?.kind;
    if (kind !== 'task' && kind !== 'subtask') return null;
    const point = dragPoint(event);
    const taskId =
      kind === 'task' ? String(over!.id) : String(over!.data.current!.taskId);
    if (kind === 'subtask') {
      const rect = over!.rect;
      const outer = point && point.x < rect.left + 30;
      return {
        kind: 'subtask',
        taskId,
        subtaskId: String(over!.data.current!.subtaskId),
        placement: outer
          ? point && point.y < rect.top + rect.height / 2
            ? 'before-parent'
            : 'after-parent'
          : point && point.y < rect.top + rect.height / 2
            ? 'before'
            : 'after',
      };
    }
    const row = document.querySelector<HTMLElement>(
      `[data-task-id="${CSS.escape(taskId)}"] > .task-row`,
    );
    const rect = row?.getBoundingClientRect() ?? over!.rect;
    const y = point?.y ?? rect.top + rect.height / 2;
    const indented =
      !!point &&
      event.delta.x > 32 &&
      point.x > rect.left + Math.min(140, rect.width * 0.42);
    const placement =
      y < rect.top + 12
        ? 'before'
        : y > rect.bottom - 12
          ? 'after'
          : indented
            ? 'inside'
            : y < rect.top + rect.height / 2
              ? 'before'
              : 'after';
    return { kind: 'task', taskId, placement };
  }
  function feedbackFor(
    event: DragMoveEvent | DragEndEvent,
    placement: HierarchyTarget | null,
  ) {
    const over = event.over;
    if (!over) return null;
    const kind = over.data.current?.kind;
    const sourceTask = tasks.find(
      (task) => task.id === String(event.active.id),
    );
    if (placement?.kind === 'task') {
      const target = tasks.find((task) => task.id === placement.taskId);
      if (!target) return null;
      if (placement.placement === 'inside')
        return `Add as a subtask of ${target.title}`;
      if (
        view === 'upcoming' &&
        target.date &&
        sourceTask?.date !== target.date
      )
        return `Move to ${dateLabel(target.date)}`;
      const direction = placement.placement === 'before' ? 'Before' : 'After';
      const inBoard = view.startsWith('project:')
        ? layout === 'board'
        : view === 'upcoming' && upcomingLayout === 'board';
      return `${direction} ${target.title}${inBoard ? ` · ${target.done ? 'Done' : 'To do'}` : ''}`;
    }
    if (placement?.kind === 'subtask') {
      const parent = tasks.find((task) => task.id === placement.taskId);
      if (placement.placement.includes('parent')) {
        return `${placement.placement === 'before-parent' ? 'Before' : 'After'} task ${parent?.title || ''}`.trim();
      }
      const target = parent?.subtasks.find(
        (subtask) => subtask.id === placement.subtaskId,
      );
      return `${placement.placement === 'before' ? 'Before' : 'After'} ${target?.title || 'subtask'}${parent ? ` in ${parent.title}` : ''}`;
    }
    if (kind === 'board')
      return `Move to ${over.data.current?.status === 'done' ? 'Done' : 'To do'}`;
    if (kind === 'date')
      return `Move to ${dateLabel(String(over.data.current?.date))}`;
    if (kind === 'project') {
      const projectId = over.data.current?.projectId as string | null;
      return `Move to ${projects.find((project) => project.id === projectId)?.name || 'Someday'}`;
    }
    return null;
  }
  function updateDropFeedback(event: DragMoveEvent | DragEndEvent) {
    const placement = placementFor(event);
    setDropHint(placement);
    setDropFeedback(feedbackFor(event, placement));
  }
  useEffect(() => {
    void useStore.getState().boot();
  }, []);
  useEffect(() => {
    const media = window.matchMedia('(max-width:760px)');
    const change = () => setMobile(media.matches);
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);

  useEffect(() => {
    function key(event: KeyboardEvent) {
      const workspaceCommand =
        event.altKey &&
        !event.shiftKey &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.repeat;
      if (!workspaceCommand) return;

      if (event.code === 'KeyS') {
        event.preventDefault();
        if (
          editor ||
          creating ||
          projectEditor ||
          deleteProject ||
          shortcuts ||
          sidebar
        )
          return;
        setSearch((open) => !open);
        return;
      }

      if (
        event.target instanceof HTMLElement &&
        (event.target.matches('input,textarea,select') ||
          event.target.isContentEditable)
      )
        return;
      if (document.querySelector('[role=dialog]')) return;

      if (event.code === 'KeyN') {
        event.preventDefault();
        setInlineAdd(false);
        setCreating(true);
        return;
      }

      const destination =
        event.code === 'Digit1'
          ? 'inbox'
          : event.code === 'Digit2'
            ? 'upcoming'
            : null;
      if (destination) {
        event.preventDefault();
        setSearch(false);
        useStore.getState().setView(destination);
        return;
      }

      if (event.code === 'KeyB' && !mobile) {
        event.preventDefault();
        setSidebarCollapsed((collapsed) => !collapsed);
        return;
      }

      if (event.code === 'Slash') {
        event.preventDefault();
        setShortcuts(true);
      }
    }
    if (mode === 'account') window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [
    mode,
    editor,
    creating,
    projectEditor,
    deleteProject,
    shortcuts,
    sidebar,
    mobile,
    setInlineAdd,
  ]);
  const pageLayout = view === 'upcoming' ? upcomingLayout : layout;
  const showBoard = view !== 'upcoming' && layout === 'board';
  const currentProject = projects.find((p) => view === `project:${p.id}`);
  const title =
    currentProject?.name ||
    (view === 'upcoming'
      ? `Week ${weekNumber(selectedDate)}`
      : viewNames[view as keyof typeof viewNames] || 'Someday');
  const selectedWeekStart = weekStart(selectedDate);
  const selectedWeekEnd = shiftDay(selectedWeekStart, 6);
  const selectedWeekRange = `${dateObject(selectedWeekStart).toLocaleDateString(
    'en-US',
    {
      month: 'short',
      day: 'numeric',
      timeZone: APP_TIME_ZONE,
    },
  )} – ${dateObject(selectedWeekEnd).toLocaleDateString('en-US', {
    month:
      selectedWeekStart.slice(0, 7) === selectedWeekEnd.slice(0, 7)
        ? undefined
        : 'short',
    day: 'numeric',
    timeZone: APP_TIME_ZONE,
  })}`;
  const selectedWeekCompactRange =
    selectedWeekStart.slice(0, 7) === selectedWeekEnd.slice(0, 7)
      ? `${dateObject(selectedWeekStart).toLocaleDateString('en-US', {
          month: 'short',
          timeZone: APP_TIME_ZONE,
        })} ${Number(selectedWeekStart.slice(-2))}–${Number(selectedWeekEnd.slice(-2))}`
      : selectedWeekRange.replace(' – ', '–');
  const currentWeek = selectedWeekStart === weekStart(dayKey());
  const active = tasks.filter((task) => !task.done);
  function inView(task: Task) {
    if (view.startsWith('project:'))
      return `project:${task.projectId}` === view;
    if (projects.find((p) => p.id === task.projectId)?.archived) return false;
    return view === 'inbox' ? !task.projectId : task.date === selectedDate;
  }
  const filtered = tasks.filter(
    (task) => inView(task) && (!hideCompleted || !task.done),
  );
  const showSubtaskToggle =
    pageLayout !== 'board' &&
    (view === 'upcoming'
      ? tasks.filter(
          (task) =>
            task.date &&
            task.date >= selectedWeekStart &&
            task.date <= selectedWeekEnd,
        )
      : filtered
    ).some((task) =>
      task.subtasks.some((subtask) => !hideCompleted || !subtask.done),
    );
  const groupingActive = view === 'upcoming' && pageLayout !== 'board';
  const results = tasks
    .filter((t) =>
      `${t.title} ${t.notes} ${projects.find((p) => p.id === t.projectId)?.name || ''}`
        .toLowerCase()
        .includes(query.toLowerCase()),
    )
    .slice(0, 30);
  const ViewIcon = currentProject
    ? Hash
    : icons[view as keyof typeof icons] || Inbox;
  function openProject(p?: Project) {
    setProjectEditor(p || {});
  }
  async function complete(task: Task) {
    const patch = {
      done: !task.done,
      completedAt: task.done ? null : Date.now(),
    };
    if (await store.updateTask(task.id, patch)) {
      toast(task.done ? 'Task reopened' : 'Task completed', {
        action: {
          label: 'Undo',
          onClick: () => {
            void useStore.getState().updateTask(task.id, {
              done: task.done,
              completedAt: task.completedAt,
            });
          },
        },
      });
    }
  }
  async function handleDragEnd(event: DragEndEvent) {
    setDraggingId(null);
    setDraggingTitle(null);
    setDraggingWidth(null);
    setDropHint(null);
    setDropFeedback(null);
    const { active, over } = event;
    if (!over) return;
    const source: HierarchySource | null =
      active.data.current?.kind === 'subtask'
        ? {
            kind: 'subtask',
            taskId: String(active.data.current.taskId),
            subtaskId: String(active.data.current.subtaskId),
          }
        : active.data.current?.kind === 'task'
          ? { kind: 'task', taskId: String(active.id) }
          : null;
    const placement = placementFor(event);
    if (
      source &&
      placement &&
      (source.kind === 'subtask' ||
        placement.kind === 'subtask' ||
        placement.placement === 'inside')
    ) {
      if (
        source.kind === 'subtask' &&
        placement.kind === 'subtask' &&
        source.taskId === placement.taskId &&
        source.subtaskId === placement.subtaskId
      )
        return;
      const next = moveTaskHierarchy(tasks, source, placement);
      if (next) {
        if (
          await store.commit(
            { projects, tasks: next },
            source.kind === 'subtask' ? source.subtaskId : source.taskId,
          )
        )
          toast.success(
            source.kind === 'subtask' && placement.placement.includes('parent')
              ? 'Moved to tasks'
              : 'Task moved',
          );
      } else if (
        !(source.kind === 'task' && source.taskId === placement.taskId)
      ) {
        toast.error(
          'This task cannot be placed here. Check that the target has room for its subtasks.',
        );
      }
      return;
    }
    const dragged = tasks.find((t) => t.id === String(active.id));
    const target = tasks.find((t) => t.id === String(over.id));
    const boardStatus =
      over.data.current?.kind === 'board'
        ? over.data.current.status
        : showBoard && target
          ? target.done
            ? 'done'
            : 'todo'
          : null;
    if (dragged && target && placement?.kind === 'task') {
      const scheduled = tasks.map((task) =>
        task.id === dragged.id
          ? {
              ...task,
              date: view === 'upcoming' ? target.date : task.date,
              projectId: groupingActive ? target.projectId : task.projectId,
              ...(showBoard
                ? {
                    done: target.done,
                    completedAt: completionTimestamp(
                      target.done,
                      task.done,
                      task.completedAt,
                    ),
                  }
                : {}),
            }
          : task,
      );
      const next = moveTaskHierarchy(
        scheduled,
        { kind: 'task', taskId: dragged.id },
        placement,
      );
      if (next) await store.commit({ projects, tasks: next }, dragged.id);
      return;
    }
    if (groupingActive && dragged) {
      const overProject = over.data.current?.kind === 'project';
      const hasProjectTarget = overProject || Boolean(target);
      const projectId = overProject
        ? (over.data.current?.projectId as string | null)
        : target?.projectId;
      if (
        hasProjectTarget &&
        projectId !== undefined &&
        projectId !== dragged.projectId
      ) {
        const date =
          view === 'upcoming'
            ? over.data.current?.date || target?.date
            : undefined;
        await store.updateTask(dragged.id, {
          projectId,
          ...(date ? { date } : {}),
        });
        return;
      }
    }
    if (view === 'upcoming' && dragged) {
      const date =
        (over.data.current?.date as string | undefined) || target?.date;
      if (date) {
        if (date !== dragged.date) {
          await store.updateTask(dragged.id, { date });
        } else if (target && dragged.id !== target.id) {
          await store.reorderTasks(
            tasks
              .filter(
                (task) =>
                  (!hideCompleted || !task.done) &&
                  task.date === date &&
                  (!groupingActive || task.projectId === dragged.projectId),
              )
              .map((task) => task.id),
            dragged.id,
            target.id,
          );
        }
        return;
      }
    }
    if (boardStatus && dragged) {
      await store.updateTask(dragged.id, {
        done: boardStatus === 'done',
        completedAt: completionTimestamp(
          boardStatus === 'done',
          dragged.done,
          dragged.completedAt,
        ),
      });
      if (target && dragged.id !== target.id)
        await store.reorderTasks(
          tasks.filter(inView).map((t) => t.id),
          dragged.id,
          target.id,
        );
      return;
    }
    if (over.data.current?.kind === 'project') {
      const task = tasks.find((t) => t.id === String(active.id));
      const projectId = over.data.current.projectId as string | null;
      if (
        task &&
        task.projectId !== projectId &&
        (await store.updateTask(task.id, { projectId }))
      )
        toast.success(
          `Moved to ${projects.find((p) => p.id === projectId)?.name || 'Someday'}`,
        );
    } else if (dragged && active.id !== over.id) {
      if (
        await store.reorderTasks(
          filtered
            .filter(
              (task) => !groupingActive || task.projectId === dragged.projectId,
            )
            .map((t) => t.id),
          String(active.id),
          String(over.id),
        )
      )
        toast.success('Task order saved');
    }
  }
  if (mode === 'loading') return <AppLoading />;
  if (mode === 'auth') return <Auth />;
  if (mode === 'error')
    return (
      <main
        className="flex min-h-[100dvh] items-center justify-center px-6"
        role="alert"
      >
        <div className="flex max-w-[360px] flex-col items-start gap-3">
          <h1 className="text-[20px] font-semibold tracking-[-0.4px]">
            Couldn’t load your workspace
          </h1>
          <p className="text-[13px] leading-[1.8] text-muted-foreground">
            {store.bootError}
          </p>
          <Button
            variant="outline"
            className="mt-2"
            onClick={() => void store.boot()}
          >
            Try again
          </Button>
        </div>
      </main>
    );
  const navigation = (
    <Navigation
      collapsed={false}
      mobile={mobile}
      onCollapse={toggleSidebar}
      onAdd={() => {
        setSidebar(false);
        setInlineAdd(false);
        setCreating(true);
      }}
      onSearch={() => {
        setSidebar(false);
        setSearch(true);
        setQuery('');
      }}
      onShortcuts={() => {
        setSidebar(false);
        setShortcuts(true);
      }}
      onProject={(project) => {
        setSidebar(false);
        openProject(project);
      }}
    />
  );
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={({ active }) => {
        if (active.data.current?.kind) dragPointer.current = null;
        setDraggingId(String(active.id));
        setDraggingTitle(String(active.data.current?.title || 'Task'));
        setDraggingWidth(active.rect.current.initial?.width ?? null);
      }}
      onDragMove={updateDropFeedback}
      onDragOver={updateDropFeedback}
      onDragCancel={() => {
        setDraggingId(null);
        setDraggingTitle(null);
        setDraggingWidth(null);
        setDropHint(null);
        setDropFeedback(null);
      }}
      onDragEnd={(event) => void handleDragEnd(event)}
      accessibility={{
        screenReaderInstructions: {
          draggable:
            'Press Space to pick up a task, use the arrow keys to move it, then press Space to drop. Press Escape to cancel.',
        },
      }}
    >
      <SyncStatus />
      <div className="app-shell flex min-h-[100dvh] [--sidebar-width:248px] max-[1050px]:[--sidebar-width:232px] min-[1500px]:[--sidebar-width:260px]">
        {!mobile && (
          <aside
            id="desktop-sidebar"
            aria-hidden={sidebarCollapsed}
            inert={sidebarCollapsed}
            className={`sidebar fixed inset-[0_auto_0_0] z-[20] w-[var(--sidebar-width)] overflow-hidden bg-sidebar [border-right:1px_solid_var(--sidebar-border)] transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none ${sidebarCollapsed ? 'pointer-events-none -translate-x-full opacity-0' : 'translate-x-0 opacity-100'}`}
          >
            {navigation}
          </aside>
        )}
        {mobile && (
          <MobileNavigation
            onAdd={() => {
              setInlineAdd(false);
              setCreating(true);
            }}
            onSearch={() => {
              setSearch(true);
              setQuery('');
            }}
            onProject={() => {
              setSearch(false);
              openProject();
            }}
            onNavigate={(nextView) => {
              setSearch(false);
              store.setView(nextView);
            }}
            searchActive={search}
          />
        )}

        <div
          className={`main-shell min-w-0 transition-[margin-left,width] duration-200 ease-out motion-reduce:transition-none max-[760px]:ml-0 max-[760px]:w-full ${sidebarCollapsed ? 'ml-0 w-full' : 'ml-[var(--sidebar-width)] w-[calc(100%_-_var(--sidebar-width))]'}`}
        >
          <main className="workspace-content mx-auto flex min-h-dvh w-full max-w-[840px] flex-col px-10 pb-8 pt-8 max-[1050px]:px-7 max-[760px]:px-4 max-[760px]:pt-5 max-[760px]:pb-32 [&:has(.kanban-board)]:max-w-[1240px] [&:has(.upcoming-board)]:max-w-[1400px]">
            {mobile && search ? (
              <MobileSearchScreen
                query={query}
                onQueryChange={setQuery}
                tasks={query ? results : active.slice(0, 6)}
                projects={projects}
                onBack={() => setSearch(false)}
                onOpenTask={(task) => {
                  setSearch(false);
                  setEditor({ task });
                }}
              />
            ) : (
              <>
                <div className="flex items-center justify-between gap-[16px] pb-6 max-[760px]:gap-[8px] max-[760px]:mb-0 max-[760px]:pb-4">
                  <div className="page-title flex min-w-0 items-center gap-[13px] [&_h1]:text-[26px] [&_h1]:font-[650] [&_h1]:leading-[1.3] [&_h1]:tracking-[-0.7px] [&_h1]:[overflow-wrap:anywhere] max-[760px]:gap-1.5 max-[760px]:[&_h1]:text-[25px] max-[760px]:[&_.view-icon]:hidden max-[760px]:[&_>_.view-icon]:hidden max-[760px]:[&_>_button]:ml-[-5px] max-[760px]:[&_>_button]:h-[30px] max-[760px]:[&_>_button]:w-[28px] max-[350px]:[&_h1]:text-[23px]">
                    {!mobile && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="-ml-1 size-8 shrink-0 rounded-md bg-secondary text-muted-foreground hover:bg-accent hover:text-foreground"
                        aria-label={
                          sidebarCollapsed
                            ? 'Expand sidebar'
                            : 'Collapse sidebar'
                        }
                        aria-controls="desktop-sidebar"
                        aria-expanded={!sidebarCollapsed}
                        onClick={toggleSidebar}
                        title={
                          sidebarCollapsed
                            ? 'Expand sidebar'
                            : 'Collapse sidebar'
                        }
                      >
                        <PanelLeftOpen size={18} />
                      </Button>
                    )}
                    <span
                      className={`view-icon flex text-primary-text ${currentProject ? `${projectText[currentProject.color as keyof typeof projectText] || ''}` : ''}`}
                    >
                      <ViewIcon size={26} strokeWidth={1.6} />
                    </span>
                    <h1
                      className={
                        view === 'upcoming'
                          ? 'shrink-0 whitespace-nowrap'
                          : undefined
                      }
                    >
                      {title}
                    </h1>
                    {view === 'upcoming' && (
                      <>
                        <div
                          data-week-navigator
                          className="flex h-8 shrink-0 items-center gap-0.5 rounded-lg border border-border bg-card p-0.5 shadow-[0_1px_0_color-mix(in_oklch,var(--foreground)_5%,transparent)] max-[760px]:hidden"
                          aria-label={`${title}, ${selectedWeekRange}`}
                        >
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon-xs"
                                className="size-6 rounded-[6px] text-muted-foreground max-[760px]:size-5"
                                aria-label="Previous week"
                                onClick={() =>
                                  setSelectedDate(shiftDay(selectedDate, -7))
                                }
                              >
                                <ChevronLeft className="size-3.5" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent side="bottom" sideOffset={6}>
                              Previous week
                            </TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="xs"
                                className={`h-6 rounded-[6px] px-2 text-[11px] font-medium tabular-nums max-[760px]:px-1 max-[760px]:text-[10px] max-[350px]:hidden ${currentWeek ? 'text-primary-text' : 'text-muted-foreground'}`}
                                aria-label={`Jump to today, ${selectedWeekRange}`}
                                aria-current={currentWeek ? 'date' : undefined}
                                onClick={() => setSelectedDate(dayKey())}
                              >
                                {selectedWeekCompactRange}
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent side="bottom" sideOffset={6}>
                              Jump to this week
                            </TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon-xs"
                                className="size-6 rounded-[6px] text-muted-foreground max-[760px]:size-5"
                                aria-label="Next week"
                                onClick={() =>
                                  setSelectedDate(shiftDay(selectedDate, 7))
                                }
                              >
                                <ChevronRight className="size-3.5" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent side="bottom" sideOffset={6}>
                              Next week
                            </TooltipContent>
                          </Tooltip>
                        </div>
                        <WeeklyNotes
                          key={selectedWeekStart}
                          weekStart={selectedWeekStart}
                          weekLabel={`Week ${weekNumber(selectedDate)}`}
                        />
                      </>
                    )}
                  </div>
                  <div className="page-controls flex shrink-0 items-center gap-2 max-[760px]:gap-1">
                    {mobile && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-9 text-muted-foreground"
                        aria-label="Account"
                        onClick={() => setAccountOpen(true)}
                      >
                        <UserRound className="size-4" />
                      </Button>
                    )}

                    {showSubtaskToggle && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-8 shrink-0 rounded-lg border border-border/60 bg-secondary/50 text-muted-foreground hover:bg-accent hover:text-foreground data-[state=open]:bg-accent data-[state=open]:text-foreground max-[760px]:size-9 max-[350px]:size-8"
                            aria-label={
                              subtasksExpanded
                                ? 'Collapse subtasks'
                                : 'Expand subtasks'
                            }
                            aria-pressed={subtasksExpanded}
                            onClick={() =>
                              setSubtasksExpanded((expanded) => !expanded)
                            }
                          >
                            {subtasksExpanded ? (
                              <ArrowsInLineVertical size={19} />
                            ) : (
                              <ArrowsOutLineVertical size={19} />
                            )}
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent side="bottom" sideOffset={6}>
                          {subtasksExpanded
                            ? 'Collapse subtasks'
                            : 'Expand subtasks'}
                        </TooltipContent>
                      </Tooltip>
                    )}
                    <Dropdown.DropdownMenu>
                      <Dropdown.DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8 shrink-0 rounded-lg border border-border/60 bg-secondary/50 text-muted-foreground hover:bg-accent hover:text-foreground data-[state=open]:bg-accent data-[state=open]:text-foreground max-[760px]:size-9 max-[350px]:size-8"
                          aria-label="More page options"
                        >
                          <MoreHorizontal size={19} />
                        </Button>
                      </Dropdown.DropdownMenuTrigger>
                      <Dropdown.DropdownMenuContent
                        className="w-52 rounded-xl border-border p-1.5 [&_[role^=menuitem]]:min-h-9 [&_[role^=menuitem]]:rounded-md [&_[role^=menuitem]]:text-[13px] max-[760px]:[&_[role^=menuitem]]:min-h-11"
                        aria-label="Page options"
                        align="end"
                        sideOffset={7}
                      >
                        <Dropdown.DropdownMenuLabel className="px-2.5 pb-1.5 pt-2 text-[11px] font-medium text-muted-foreground">
                          Layout
                        </Dropdown.DropdownMenuLabel>
                        <Dropdown.DropdownMenuRadioGroup
                          value={pageLayout}
                          onValueChange={(nextLayout) => {
                            const next = nextLayout as 'list' | 'board';
                            if (view === 'upcoming')
                              setUpcomingLayout(nextLayout as 'list' | 'board');
                            else setLayout(next);
                          }}
                        >
                          {(['list', 'board'] as const).map((value) => {
                            const LayoutIcon =
                              value === 'list' ? List : Columns3;
                            const label =
                              value === 'list'
                                ? view === 'upcoming'
                                  ? 'Day'
                                  : 'List'
                                : view === 'upcoming'
                                  ? 'Board'
                                  : 'Kanban';
                            return (
                              <Dropdown.DropdownMenuRadioItem
                                key={value}
                                value={value}
                                className="gap-2.5 pl-2.5 pr-2.5 [&>span:first-child]:hidden"
                              >
                                <LayoutIcon className="size-4 text-muted-foreground" />
                                <span className="flex-1">{label}</span>
                                {pageLayout === value && (
                                  <Check
                                    className="size-4 text-foreground"
                                    aria-hidden="true"
                                  />
                                )}
                              </Dropdown.DropdownMenuRadioItem>
                            );
                          })}
                        </Dropdown.DropdownMenuRadioGroup>
                        <Dropdown.DropdownMenuSeparator className="mx-1 my-1.5" />
                        <Dropdown.DropdownMenuCheckboxItem
                          className="gap-2.5 pl-2.5 pr-8 [&>span:first-child]:left-auto [&>span:first-child]:right-2.5"
                          checked={hideCompleted}
                          onCheckedChange={(checked) =>
                            setHideCompleted(checked === true)
                          }
                        >
                          <SquareCheck className="size-4 text-muted-foreground" />
                          <span className="flex-1">Hide completed</span>
                        </Dropdown.DropdownMenuCheckboxItem>
                        {currentProject && (
                          <>
                            <Dropdown.DropdownMenuSeparator />
                            <MenuItem
                              onSelect={() => openProject(currentProject)}
                            >
                              <Pencil className="size-4" />
                              Edit project
                            </MenuItem>
                            <MenuItem
                              onSelect={async () => {
                                if (
                                  await store.saveProject({
                                    ...currentProject,
                                    archived: !currentProject.archived,
                                  })
                                ) {
                                  toast.success(
                                    currentProject.archived
                                      ? 'Project restored'
                                      : 'Project archived',
                                  );
                                  store.setView('inbox');
                                }
                              }}
                            >
                              <Archive className="size-4" />
                              {currentProject.archived
                                ? 'Restore project'
                                : 'Archive project'}
                            </MenuItem>
                            <MenuItem
                              danger
                              onSelect={() => setDeleteProject(currentProject)}
                            >
                              <Trash2 className="size-4" />
                              Delete project
                            </MenuItem>
                          </>
                        )}
                        {mobile && (
                          <>
                            <Dropdown.DropdownMenuSeparator />
                            <MenuItem onSelect={() => setAccountOpen(true)}>
                              <UserRound className="size-4" />
                              Account
                            </MenuItem>
                          </>
                        )}
                      </Dropdown.DropdownMenuContent>
                    </Dropdown.DropdownMenu>
                  </div>
                </div>
                {view === 'upcoming' && mobile && (
                  <div
                    className="mb-3 flex items-center justify-between gap-2"
                    aria-label="Week navigation"
                  >
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Previous week"
                      onClick={() =>
                        setSelectedDate(shiftDay(selectedDate, -7))
                      }
                    >
                      <ChevronLeft className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      className="text-xs tabular-nums text-muted-foreground"
                      aria-label={`Jump to today, ${selectedWeekRange}`}
                      onClick={() => setSelectedDate(dayKey())}
                    >
                      {selectedWeekRange}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Next week"
                      onClick={() => setSelectedDate(shiftDay(selectedDate, 7))}
                    >
                      <ChevronRight className="size-4" />
                    </Button>
                  </div>
                )}
                {view === 'upcoming' && (
                  <Upcoming
                    selected={selectedDate}
                    onSelect={setSelectedDate}
                    layout={upcomingLayout}
                    scrollPositions={weekScrollPositions}
                    tasks={tasks.filter(
                      (task) =>
                        !projects.find(
                          (project) => project.id === task.projectId,
                        )?.archived,
                    )}
                    projects={projects}
                    hideCompleted={hideCompleted}
                    mobile={mobile}
                    onEdit={(task) => setEditor({ task })}
                    onComplete={complete}
                    draggable
                    dropHint={dropHint}
                    subtasksExpanded={subtasksExpanded}
                  />
                )}
                {view === 'upcoming' ? null : showBoard ? (
                  <KanbanBoard
                    tasks={tasks.filter(
                      (task) => inView(task) && (!hideCompleted || !task.done),
                    )}
                    onEdit={(task) => setEditor({ task })}
                    onComplete={complete}
                    dropHint={dropHint}
                    hideCompletedSubtasks={hideCompleted}
                  />
                ) : (
                  <section>
                    <div className="list-header mt-5 flex items-center justify-between pb-2 text-muted-foreground [&_h2]:flex [&_h2]:items-center [&_h2]:gap-2 [&_h2]:text-[14px] [&_h2]:font-medium">
                      <h2>
                        Tasks
                        <Badge
                          variant="secondary"
                          className="count-badge text-[10px] h-[19px] min-w-[19px] p-[0_5px] rounded-[5px] bg-secondary text-muted-foreground"
                        >
                          {filtered.length}
                        </Badge>
                      </h2>
                    </div>
                    <ProjectTaskList
                      tasks={filtered}
                      projects={projects}
                      grouped={groupingActive}
                      onEdit={(task) => setEditor({ task })}
                      onComplete={complete}
                      draggable
                      dropHint={dropHint}
                      subtasksExpanded={subtasksExpanded}
                      hideCompletedSubtasks={hideCompleted}
                      hideProject={currentProject !== null}
                    />
                    {!filtered.length && !inlineAdd && (
                      <div className="empty-state p-[36px_16px] [text-align:center] flex items-center flex-col [&_h2]:text-[17px] [&_h2]:font-[550] [&_h2]:tracking-[-0.2px] [&_p]:text-muted-foreground [&_p]:text-[13px] [&_p]:max-w-[38ch] [&_p]:leading-[1.8] [&_p]:mt-[9px] [&_[data-slot=button]]:mt-[20px] [&_[data-slot=button]]:text-[12px]">
                        <div className="empty-icon h-[57px] w-[57px] grid [place-items:center] text-primary-text bg-primary-soft rounded-[17px] mb-[17px]">
                          <ViewIcon size={30} strokeWidth={1.3} />
                        </div>
                        <h2>No tasks</h2>
                        {
                          <Button
                            variant="secondary"
                            onClick={() => setInlineAdd(true)}
                          >
                            <Plus size={16} />
                            Add your first task
                          </Button>
                        }
                      </div>
                    )}
                    {filtered.length > 0 && !inlineAdd && (
                      <Button
                        variant="ghost"
                        className="inline-add-trigger flex items-center [justify-content:flex-start] gap-[11px] text-muted-foreground p-[18px_0] text-[14px] w-full h-[36px] [text-align:left] font-[400] [&_svg]:text-primary-text [&:hover]:text-primary-text [&:hover]:bg-[transparent] [&_[data-slot=kbd]]:opacity-[0] [&_[data-slot=kbd]]:ml-auto [&:hover_[data-slot=kbd]]:opacity-[1] min-h-[36px] mt-[4px] pl-[28px]"
                        onClick={() => setInlineAdd(true)}
                      >
                        <Plus size={19} />
                        <span>Add task</span>
                        <Kbd>Alt N</Kbd>
                      </Button>
                    )}
                    {inlineAdd && (
                      <div className="mt-3">
                        <TaskComposer
                          key={`${view}:${selectedDate}`}
                          onClose={() => setInlineAdd(false)}
                          projectId={currentProject?.id ?? null}
                          defaultDate=""
                          continueAfterAdd
                        />
                      </div>
                    )}
                  </section>
                )}
              </>
            )}
          </main>
        </div>
        <Dialog
          open={accountOpen}
          onOpenChange={setAccountOpen}
          title="Account"
          className="max-w-[360px]"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Appearance</span>
            <ThemeControl />
          </div>
          <div className="flex min-w-0 items-center gap-3 rounded-lg bg-card p-3">
            <UserRound className="size-5 shrink-0 text-muted-foreground" />
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Signed in as</p>
              <p className="truncate text-sm" title={store.user?.email}>
                {store.user?.email}
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            className="w-full justify-start gap-2"
            disabled={store.pendingCount > 0}
            onClick={() => {
              setAccountOpen(false);
              void store.logout();
            }}
          >
            <LogOut className="size-4" />
            Sign out
          </Button>
        </Dialog>
        <TaskEditor
          key={editor ? `task-editor-${editor.task.id}` : 'task-editor-closed'}
          open={editor !== null}
          onClose={() => setEditor(null)}
          task={editor?.task}
          projectId={null}
          mobile={mobile}
          defaultDate={view === 'upcoming' ? selectedDate : ''}
        />
        <TaskEditor
          key={creating ? 'new-task-open' : 'new-task-closed'}
          open={creating}
          onClose={() => setCreating(false)}
          projectId={null}
          mobile={mobile}
          defaultDate={view === 'upcoming' ? selectedDate : ''}
        />
        {!mobile && (
          <Dialog
            open={search}
            onOpenChange={setSearch}
            title="Search tasks"
            className="search-dialog max-w-[570px] p-[0] gap-[0] overflow-hidden [&_>_[data-slot=dialog-header]]:p-[23px_24px_14px] [&_[data-slot=command-input-wrapper]]:h-[51px] [&_[data-slot=command-input-wrapper]]:p-[0_24px] [&_[data-slot=command-input]]:text-[14px] [&_[data-slot=command-list]]:max-h-[350px] [&_[data-slot=command-list]]:p-[7px] [&_[data-slot=command-group-heading]]:text-[11px] [&_[data-slot=command-group-heading]]:p-[8px_10px] [&_[data-slot=command-item]]:p-[13px_10px] [&_[data-slot=command-item]]:gap-[12px] [&_[data-slot=command-item]]:text-[13px] [&_[data-slot=command-item]]:cursor-pointer max-[760px]:[&_[data-slot=command-input]]:text-[16px] max-[760px]:[&_[data-slot=command]]:min-h-0 max-[760px]:[&_[data-slot=command]]:flex-1 max-[760px]:[&_[data-slot=command]]:rounded-none max-[760px]:[&_[data-slot=command-list]]:min-h-0 max-[760px]:[&_[data-slot=command-list]]:max-h-none max-[760px]:[&_[data-slot=command-list]]:flex-1 max-[760px]:[&_[data-slot=dialog-header]]:pt-[calc(23px+env(safe-area-inset-top))] max-[760px]:[&_[data-slot=dialog-close]]:top-[calc(20px+env(safe-area-inset-top))] max-[760px]:[&_.search-footer]:pb-[calc(12px+env(safe-area-inset-bottom))]"
          >
            <Command shouldFilter={false}>
              <CommandInput
                placeholder="Search tasks, notes, or projects…"
                aria-label="Search tasks"
                value={query}
                onValueChange={setQuery}
              />
              <CommandList>
                <CommandEmpty>
                  {query
                    ? `No tasks match “${query}”. Try another word.`
                    : 'Add a task and you’ll be able to find it here.'}
                </CommandEmpty>
                <CommandGroup
                  heading={query ? 'Matching tasks' : 'Recent tasks'}
                >
                  {(query ? results : active.slice(0, 6)).map((t) => (
                    <CommandItem
                      key={t.id}
                      value={t.id}
                      onSelect={() => {
                        setSearch(false);
                        setEditor({ task: t });
                      }}
                    >
                      {t.done ? (
                        <SquareCheck size={17} />
                      ) : (
                        <span className="search-check w-[16px] h-[16px] [border:1px_solid_var(--input)] rounded-[4px] shrink-[0]" />
                      )}
                      <span className="search-result-title flex-1 min-w-0 [overflow-wrap:anywhere] [&_small]:block [&_small]:text-[11px] [&_small]:text-muted-foreground [&_small]:mt-[4px]">
                        {t.title}
                        <small>
                          {projects.find((p) => p.id === t.projectId)?.name ||
                            'Someday'}
                          {t.done ? ' · Completed' : ''}
                        </small>
                      </span>
                      <ChevronRight size={15} />
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
            <p className="search-footer p-[12px_23px] [border-top:1px_solid_var(--border)] text-[10px] text-muted-foreground flex justify-between gap-[12px] items-center [&_>_span:last-child]:flex [&_>_span:last-child]:items-center [&_>_span:last-child]:gap-[4px] max-[760px]:[&_>_span:last-child]:hidden">
              <span>Search your entire workspace</span>
              <span>
                <Kbd>↑</Kbd>
                <Kbd>↓</Kbd> navigate <Kbd>↵</Kbd> open
              </span>
            </p>
          </Dialog>
        )}
        <ProjectEditor
          key={projectEditor?.id ?? (projectEditor ? 'new' : 'closed')}
          project={projectEditor}
          onClose={() => setProjectEditor(null)}
        />
        <ConfirmDialog
          open={deleteProject !== null}
          onOpenChange={(v) => !v && setDeleteProject(null)}
          title="Delete this project?"
          description={`Tasks in ${deleteProject?.name || 'this project'} will move to Someday. Your tasks will be kept.`}
          cancelLabel="Keep project"
          confirmLabel="Delete project"
          busy={false}
          onConfirm={async () => {
            if (!deleteProject) return;
            const id = deleteProject.id;
            setDeleteProject(null);
            store.setView('inbox');
            if (await store.removeProject(id))
              toast.success('Project deleted. Tasks moved to Someday.');
          }}
        />
        <Dialog
          open={shortcuts}
          onOpenChange={setShortcuts}
          title="Workspace shortcuts"
        >
          <div className="shortcut-list [&_>_div]:flex [&_>_div]:items-center [&_>_div]:justify-between [&_>_div]:gap-4 [&_>_div]:text-[13px] [&_>_div]:text-secondary-foreground [&_>_div]:p-[13px_0] [&_>_div]:[border-bottom:1px_solid_var(--border)] [&_>_div_>_span:last-child]:flex [&_>_div_>_span:last-child]:gap-[4px]">
            <div>
              <span>Add a task</span>
              <span>
                <Kbd>Alt</Kbd> <Kbd>N</Kbd>
              </span>
            </div>
            <div>
              <span>Search your workspace</span>
              <span>
                <Kbd>Alt</Kbd> <Kbd>S</Kbd>
              </span>
            </div>
            <div>
              <span>Someday / Week</span>
              <span>
                <Kbd>Alt</Kbd> <Kbd>1–2</Kbd>
              </span>
            </div>
            <div>
              <span>Toggle sidebar</span>
              <span>
                <Kbd>Alt</Kbd> <Kbd>B</Kbd>
              </span>
            </div>
            <div>
              <span>Show these shortcuts</span>
              <span>
                <Kbd>Alt</Kbd> <Kbd>/</Kbd>
              </span>
            </div>
            <div>
              <span>Save task changes</span>
              <span>
                <Kbd>⌘ / Ctrl</Kbd> <Kbd>Enter</Kbd>
              </span>
            </div>
            <div>
              <span>Close a dialog</span>
              <Kbd>Esc</Kbd>
            </div>
          </div>
          <div className="shortcut-tip mt-[5px] flex gap-[12px] items-center bg-card p-[14px] rounded-[8px] text-primary-text [&_p]:text-[12px] [&_p]:leading-[1.7] [&_p]:text-muted-foreground">
            <Keyboard size={18} />
            <p>
              Drag a task to arrange your list, or hold it first on touch
              screens. With the task title selected, press Space, use the arrow
              keys, then Space to drop. Escape cancels; Enter opens the editor.
            </p>
          </div>
        </Dialog>
      </div>
      <DragOverlay dropAnimation={null}>
        {draggingId && (
          <div
            className="task-drag-preview flex min-w-0 flex-col gap-2 rounded-[9px] bg-popover p-3 text-[14px] text-foreground shadow-floating [&_svg]:text-primary-text"
            style={{
              width: draggingWidth ? `${draggingWidth}px` : undefined,
              maxWidth: 'calc(100vw - 24px)',
            }}
          >
            <div className="flex min-w-0 items-center gap-3">
              <Layers className="size-4" />
              <span className="min-w-0 flex-1 truncate">{draggingTitle}</span>
            </div>
            {dropFeedback &&
              (dropHint ? (
                <output
                  className="sr-only"
                  aria-live="polite"
                  aria-atomic="true"
                >
                  {dropFeedback}
                </output>
              ) : (
                <div className="flex min-w-0 items-center gap-2 text-[11px] leading-4 text-muted-foreground">
                  <span className="size-2 shrink-0 rounded-full bg-primary-text" />
                  <span className="min-w-0 flex-1 truncate" aria-live="polite">
                    {dropFeedback}
                  </span>
                </div>
              ))}
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
