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
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import {
  Archive,
  ArrowDownAZ,
  ArrowsInLineVertical,
  ArrowsOutLineVertical,
  CalendarCheck,
  CalendarDays,
  Check,
  ChevronRight,
  CircleCheck,
  Copy,
  X,
  Columns3,
  Hash,
  Inbox,
  Keyboard,
  Layers,
  List,
  LogOut,
  MoreHorizontal,
  PanelLeftOpen,
  Pencil,
  Plus,
  SlidersHorizontal,
  Trash2,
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
import { CancelledTasks } from './components/CancelledTasks';
import { WeeklyGoal } from './components/WeeklyGoal';
import { taskListText } from './lib/task-export';
import { CompletedTasks } from './components/CompletedTasks';
import { ConfirmDialog } from './components/ConfirmDialog';
import { KanbanBoard } from './components/KanbanBoard';
import { MobileNavigation } from './components/MobileNavigation';
import { MobileSearchScreen } from './components/MobileSearchScreen';
import { Navigation } from './components/Navigation';
import { ProjectEditor } from './components/ProjectEditor';
import { TaskEditor } from './components/TaskEditor';
import { TaskComposer } from './components/TaskComposer';
import { TaskRow } from './components/TaskRow';
import { Button } from './components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from './components/ui/tooltip';
import { Upcoming } from './components/Upcoming';
import { completionTimestamp } from './lib/completion';
import {
  dateLabel,
  dayKey,
  weekNumber,
  weekStart,
  shiftDay,
} from './lib/dates';
import {
  moveTaskHierarchy,
  type HierarchySource,
  type HierarchyTarget,
} from './lib/task-hierarchy';
import { useStore } from './store';
import { type Project, type Task } from './types';
const icons = { inbox: Inbox, today: CalendarCheck, upcoming: CalendarDays };
const viewNames = {
  inbox: 'Someday',
  today: 'Today',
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
      className={`menu-item ${danger ? 'danger' : ''}`}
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
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [layout, setLayout] = useState<'list' | 'board'>('list');
  const [selectedDate, setSelectedDate] = useState(dayKey());
  const [upcomingLayout, setUpcomingLayout] = useState<'list' | 'board'>(
    'list',
  );
  function toggleSidebar() {
    setSidebarCollapsed((collapsed) => !collapsed);
  }
  const [mobile, setMobile] = useState(
    () => window.matchMedia('(max-width:760px)').matches,
  );
  const [editor, setEditor] = useState<{ task: Task } | null>(null);
  const [creating, setCreating] = useState(false);
  const [cancelledOpen, setCancelledOpen] = useState(false);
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
  const [sort, setSort] = useState('manual');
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
    if (args.pointerCoordinates) {
      const hits = pointerWithin({
        ...args,
        droppableContainers: args.droppableContainers.filter(
          (c) => c.id !== args.active.id,
        ),
      });
      const subtask = hits.find(
        (hit) =>
          args.droppableContainers.find((container) => container.id === hit.id)
            ?.data.current?.kind === 'subtask',
      );
      return subtask ? [subtask] : hits;
    }
    return closestCenter({
      ...args,
      droppableContainers: args.droppableContainers.filter(
        (c) =>
          c.data.current?.kind === 'task' ||
          c.data.current?.kind === 'subtask' ||
          c.data.current?.kind === 'board' ||
          c.data.current?.kind === 'date',
      ),
    });
  };
  function dragPoint(event: DragMoveEvent | DragEndEvent) {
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
      !!point && point.x > rect.left + Math.min(140, rect.width * 0.42);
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
    if (window.matchMedia('(max-width:760px)').matches)
      useStore.getState().setView('upcoming');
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
            ? 'today'
            : event.code === 'Digit3'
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
  const canUseBoard = view.startsWith('project:');
  const showBoard = canUseBoard && layout === 'board';
  const currentProject = projects.find((p) => view === `project:${p.id}`);
  const title =
    currentProject?.name ||
    (view === 'upcoming'
      ? `Week ${weekNumber(selectedDate)}`
      : viewNames[view as keyof typeof viewNames] || 'Someday');
  const active = tasks.filter((task) => !task.done && !task.cancelledAt);
  function inView(task: Task) {
    if (view.startsWith('project:'))
      return `project:${task.projectId}` === view;
    if (projects.find((p) => p.id === task.projectId)?.archived) return false;
    return view === 'inbox'
      ? !task.projectId
      : view === 'today'
        ? !!task.date && task.date <= dayKey()
        : task.date === selectedDate;
  }
  const filtered = tasks
    .filter((task) => !task.done && !task.cancelledAt && inView(task))
    .sort((a, b) => (sort === 'title' ? a.title.localeCompare(b.title) : 0));
  const completed = tasks
    .filter((task) => task.done && !task.cancelledAt && inView(task))
    .sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0));
  const copiedTasks =
    view === 'upcoming' && upcomingLayout === 'board'
      ? tasks.filter(
          (task) =>
            !task.done &&
            !task.cancelledAt &&
            task.date &&
            task.date >= weekStart(selectedDate) &&
            task.date <= shiftDay(weekStart(selectedDate), 6) &&
            !projects.find((project) => project.id === task.projectId)
              ?.archived,
        )
      : [...filtered, ...completed];
  const showSubtaskToggle =
    !showBoard &&
    (view !== 'upcoming' || upcomingLayout === 'list') &&
    [...filtered, ...completed].some((task) => task.subtasks.length > 0);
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
    if (!over || store.busy) return;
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
        if (await store.commit({ projects, tasks: next }))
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
    if (view === 'upcoming' && dragged) {
      const date =
        over.data.current?.kind === 'date'
          ? (over.data.current.date as string)
          : target?.date;
      if (date) {
        if (date !== dragged.date) {
          await store.updateTask(dragged.id, { date });
        } else if (target && dragged.id !== target.id && sort === 'manual') {
          await store.reorderTasks(
            tasks
              .filter(
                (task) => !task.done && !task.cancelledAt && task.date === date,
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
          tasks
            .filter((task) => !task.cancelledAt && inView(task))
            .map((t) => t.id),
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
          filtered.map((t) => t.id),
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
      <div className="app-shell flex min-h-[100dvh] [--sidebar-width:248px] max-[1050px]:[--sidebar-width:232px] min-[1500px]:[--sidebar-width:260px]">
        {!mobile && (
          <aside
            id="desktop-sidebar"
            aria-hidden={sidebarCollapsed}
            inert={sidebarCollapsed}
            className={`sidebar fixed inset-[0_auto_0_0] z-[20] w-[var(--sidebar-width)] overflow-hidden bg-[var(--sidebar)] [border-right:1px_solid_var(--sidebar-border)] transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none ${sidebarCollapsed ? 'pointer-events-none -translate-x-full opacity-0' : 'translate-x-0 opacity-100'}`}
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
          className={`main-shell min-w-0 transition-[margin-left,width] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none max-[760px]:ml-0 max-[760px]:w-full ${sidebarCollapsed ? 'ml-0 w-full' : 'ml-[var(--sidebar-width)] w-[calc(100%_-_var(--sidebar-width))]'}`}
        >
          <main className="workspace-content mx-auto flex min-h-dvh w-full max-w-[960px] flex-col px-10 pb-8 pt-8 max-[1050px]:px-7 max-[760px]:px-4 max-[760px]:pt-5 max-[760px]:pb-32 [&:has(.kanban-board)]:max-w-[1240px] [&:has(.upcoming-board)]:max-w-[1400px]">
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
                <div className="page-heading flex items-center justify-between gap-[16px] max-[760px]:gap-[8px] max-[760px]:mb-0">
                  <div className="page-title flex items-center gap-[13px] min-w-0 [&_h1]:text-[26px] [&_h1]:font-[650] [&_h1]:tracking-[-0.7px] [&_h1]:leading-[1.3] [&_h1]:[overflow-wrap:anywhere] max-[760px]:[&_h1]:text-[25px] max-[390px]:gap-[10px] max-[760px]:gap-[8px] max-[760px]:[&_>_button]:w-[28px] max-[760px]:[&_>_button]:h-[30px] max-[760px]:[&_>_button]:ml-[-5px] max-[760px]:[&_.view-icon]:hidden max-[760px]:[&_>_.view-icon]:hidden">
                    {sidebarCollapsed && !mobile && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="-ml-1 size-8 shrink-0 rounded-md bg-[var(--secondary)] text-muted-foreground hover:bg-[var(--accent)] hover:text-foreground"
                        aria-label="Expand sidebar"
                        aria-controls="desktop-sidebar"
                        aria-expanded="false"
                        onClick={toggleSidebar}
                        title="Expand sidebar"
                      >
                        <PanelLeftOpen size={18} />
                      </Button>
                    )}
                    <span
                      className={`view-icon flex text-[color:var(--primary-text)] ${currentProject ? `${projectText[currentProject.color as keyof typeof projectText] || ''}` : ''}`}
                    >
                      <ViewIcon size={26} strokeWidth={1.6} />
                    </span>
                    <h1>{title}</h1>
                  </div>
                  <div className="page-controls flex items-center gap-[8px] shrink-[0]">
                    {mobile && (
                      <Dropdown.DropdownMenu>
                        <Dropdown.DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-9 rounded-full border border-border bg-card text-muted-foreground"
                            aria-label="More page options"
                          >
                            <MoreHorizontal size={19} />
                          </Button>
                        </Dropdown.DropdownMenuTrigger>
                        <Dropdown.DropdownMenuContent
                          align="end"
                          sideOffset={7}
                        >
                          <Dropdown.DropdownMenuLabel className="text-[11px] text-muted-foreground">
                            View
                          </Dropdown.DropdownMenuLabel>
                          <MenuItem onSelect={() => setSort('manual')}>
                            <Layers size={15} />
                            Manual order
                            {sort === 'manual' && (
                              <Check size={14} className="ml-auto" />
                            )}
                          </MenuItem>
                          <MenuItem onSelect={() => setSort('title')}>
                            <ArrowDownAZ size={15} />
                            Alphabetical
                            {sort === 'title' && (
                              <Check size={14} className="ml-auto" />
                            )}
                          </MenuItem>
                          {view === 'upcoming' && (
                            <>
                              <Dropdown.DropdownMenuSeparator />
                              <MenuItem
                                onSelect={() => setSelectedDate(dayKey())}
                              >
                                <CalendarCheck size={15} />
                                Jump to today
                              </MenuItem>
                              <MenuItem
                                onSelect={() => setUpcomingLayout('list')}
                              >
                                <List size={15} />
                                List view
                                {upcomingLayout === 'list' && (
                                  <Check size={14} className="ml-auto" />
                                )}
                              </MenuItem>
                              <MenuItem
                                onSelect={() => setUpcomingLayout('board')}
                              >
                                <Columns3 size={15} />
                                Board view
                                {upcomingLayout === 'board' && (
                                  <Check size={14} className="ml-auto" />
                                )}
                              </MenuItem>
                            </>
                          )}
                          {showSubtaskToggle && (
                            <MenuItem
                              onSelect={() =>
                                setSubtasksExpanded((expanded) => !expanded)
                              }
                            >
                              {subtasksExpanded ? (
                                <ArrowsInLineVertical size={15} />
                              ) : (
                                <ArrowsOutLineVertical size={15} />
                              )}
                              {subtasksExpanded
                                ? 'Collapse subtasks'
                                : 'Expand subtasks'}
                            </MenuItem>
                          )}
                          {canUseBoard && view !== 'upcoming' && (
                            <MenuItem
                              onSelect={() =>
                                setLayout(layout === 'list' ? 'board' : 'list')
                              }
                            >
                              {layout === 'list' ? (
                                <Columns3 size={15} />
                              ) : (
                                <List size={15} />
                              )}
                              {layout === 'list' ? 'Board view' : 'List view'}
                            </MenuItem>
                          )}
                          {currentProject && (
                            <>
                              <Dropdown.DropdownMenuSeparator />
                              <MenuItem
                                onSelect={() => openProject(currentProject)}
                              >
                                <Pencil size={15} />
                                Edit project
                              </MenuItem>
                              <MenuItem
                                onSelect={() => {
                                  void (async () => {
                                    if (
                                      await store.saveProject({
                                        ...currentProject,
                                        archived: !currentProject.archived,
                                      })
                                    ) {
                                      toast.success('Project archived');
                                      store.setView('inbox');
                                    }
                                  })();
                                }}
                              >
                                <Archive size={15} />
                                Archive project
                              </MenuItem>
                              <MenuItem
                                danger
                                onSelect={() =>
                                  setDeleteProject(currentProject)
                                }
                              >
                                <Trash2 size={15} />
                                Delete project
                              </MenuItem>
                            </>
                          )}
                          <Dropdown.DropdownMenuSeparator />
                          <MenuItem onSelect={() => setAccountOpen(true)}>
                            <UserRound size={15} />
                            Account
                          </MenuItem>
                        </Dropdown.DropdownMenuContent>
                      </Dropdown.DropdownMenu>
                    )}
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8 text-muted-foreground"
                          aria-label="Copy task list with subtasks"
                          onClick={() => {
                            void navigator.clipboard
                              .writeText(taskListText(copiedTasks))
                              .then(() =>
                                toast.success('Task list and subtasks copied'),
                              )
                              .catch(() =>
                                toast.error('Could not access the clipboard.'),
                              );
                          }}
                        >
                          <Copy className="size-4" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>
                        Copy task list with subtasks
                      </TooltipContent>
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8 text-muted-foreground"
                          aria-label="Won’t do history"
                          onClick={() => setCancelledOpen(true)}
                        >
                          <X className="size-4" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Won’t do history</TooltipContent>
                    </Tooltip>
                    {!mobile && showSubtaskToggle && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-8 text-muted-foreground"
                            aria-label={
                              subtasksExpanded
                                ? 'Collapse all subtasks'
                                : 'Expand all subtasks'
                            }
                            onClick={() =>
                              setSubtasksExpanded((expanded) => !expanded)
                            }
                          >
                            {subtasksExpanded ? (
                              <ArrowsInLineVertical className="size-4" />
                            ) : (
                              <ArrowsOutLineVertical className="size-4" />
                            )}
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent side="bottom" sideOffset={6}>
                          {subtasksExpanded
                            ? 'Collapse all subtasks'
                            : 'Expand all subtasks'}
                        </TooltipContent>
                      </Tooltip>
                    )}
                    {!mobile && canUseBoard && view !== 'upcoming' && (
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={
                          layout === 'list'
                            ? 'Switch to board'
                            : 'Switch to list'
                        }
                        onClick={() =>
                          setLayout(layout === 'list' ? 'board' : 'list')
                        }
                      >
                        {layout === 'list' ? (
                          <Columns3 size={18} />
                        ) : (
                          <List size={18} />
                        )}
                      </Button>
                    )}
                    {!mobile && (
                      <Dropdown.DropdownMenu modal={false}>
                        <Dropdown.DropdownMenuTrigger
                          className="display-button flex items-center gap-[7px] text-[12px] p-[7px_10px] [border:1px_solid_var(--border)] rounded-[7px] text-muted-foreground bg-[var(--card)] [&:hover]:text-foreground [&:hover]:bg-[var(--secondary)] max-[390px]:[&_span]:hidden"
                          aria-label="Display options"
                        >
                          <SlidersHorizontal size={15} />
                          <span>Display</span>
                        </Dropdown.DropdownMenuTrigger>

                        <Dropdown.DropdownMenuContent
                          className="dropdown-menu"
                          sideOffset={8}
                          align="end"
                        >
                          <Dropdown.DropdownMenuLabel className="menu-label text-[11px] text-muted-foreground font-[500]">
                            Sort tasks
                          </Dropdown.DropdownMenuLabel>
                          <MenuItem onSelect={() => setSort('manual')}>
                            <Layers size={15} />
                            Manual order
                            {sort === 'manual' && (
                              <Check size={14} className="menu-check ml-auto" />
                            )}
                          </MenuItem>
                          <MenuItem onSelect={() => setSort('title')}>
                            <ArrowDownAZ size={15} />
                            Alphabetical
                            {sort === 'title' && (
                              <Check size={14} className="menu-check ml-auto" />
                            )}
                          </MenuItem>
                        </Dropdown.DropdownMenuContent>
                      </Dropdown.DropdownMenu>
                    )}
                    {!mobile && currentProject && (
                      <Dropdown.DropdownMenu modal={false}>
                        <Dropdown.DropdownMenuTrigger
                          className="icon-button w-[30px] h-[30px] p-[0] shrink-[0] text-muted-foreground button-ghost"
                          aria-label="Project options"
                        >
                          <MoreHorizontal size={19} />
                        </Dropdown.DropdownMenuTrigger>

                        <Dropdown.DropdownMenuContent
                          className="dropdown-menu"
                          align="end"
                        >
                          <MenuItem
                            onSelect={() => openProject(currentProject)}
                          >
                            <Pencil size={15} />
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
                            <Archive size={15} />
                            {currentProject.archived
                              ? 'Restore project'
                              : 'Archive project'}
                          </MenuItem>
                          <MenuItem
                            danger
                            onSelect={() => setDeleteProject(currentProject)}
                          >
                            <Trash2 size={15} />
                            Delete project
                          </MenuItem>
                        </Dropdown.DropdownMenuContent>
                      </Dropdown.DropdownMenu>
                    )}
                  </div>
                </div>
                {(view === 'today' || view === 'upcoming') && (
                  <WeeklyGoal
                    key={weekStart(
                      view === 'upcoming' ? selectedDate : dayKey(),
                    )}
                    week={weekStart(
                      view === 'upcoming' ? selectedDate : dayKey(),
                    )}
                  />
                )}
                {view === 'upcoming' && (
                  <Upcoming
                    selected={selectedDate}
                    onSelect={setSelectedDate}
                    layout={upcomingLayout}
                    onLayoutChange={setUpcomingLayout}
                    tasks={tasks
                      .filter(
                        (task) =>
                          !task.cancelledAt &&
                          !projects.find(
                            (project) => project.id === task.projectId,
                          )?.archived,
                      )
                      .sort((a, b) =>
                        sort === 'title' ? a.title.localeCompare(b.title) : 0,
                      )}
                    completedTasks={completed}
                    onEdit={(task) => setEditor({ task })}
                    onComplete={complete}
                    draggable={sort === 'manual'}
                    dropHint={dropHint}
                    subtasksExpanded={subtasksExpanded}
                  />
                )}
                {view === 'upcoming' ? null : showBoard ? (
                  <KanbanBoard
                    tasks={tasks.filter(
                      (task) => !task.cancelledAt && inView(task),
                    )}
                    onEdit={(task) => setEditor({ task })}
                    onComplete={complete}
                    dropHint={dropHint}
                  />
                ) : (
                  <section>
                    <div className="list-header mt-5 flex items-center justify-between pb-2 text-muted-foreground [&_h2]:flex [&_h2]:items-center [&_h2]:gap-2 [&_h2]:text-[14px] [&_h2]:font-medium">
                      <h2>
                        Tasks
                        <Badge
                          variant="secondary"
                          className="count-badge text-[10px] h-[19px] min-w-[19px] p-[0_5px] rounded-[5px] bg-[var(--secondary)] text-muted-foreground"
                        >
                          {filtered.length}
                        </Badge>
                      </h2>
                    </div>
                    <SortableContext
                      items={filtered.map((t) => t.id)}
                      strategy={verticalListSortingStrategy}
                    >
                      <div className="task-list">
                        {filtered.map((task) => (
                          <TaskRow
                            key={`${task.id}:${subtasksExpanded}`}
                            task={task}
                            onEdit={() => setEditor({ task })}
                            onComplete={() => complete(task)}
                            draggable={sort === 'manual'}
                            dropHint={dropHint}
                            subtasksExpanded={subtasksExpanded}
                          />
                        ))}
                      </div>
                    </SortableContext>
                    {!filtered.length && !inlineAdd && (
                      <div className="empty-state p-[36px_16px] [text-align:center] flex items-center flex-col [&_h2]:text-[17px] [&_h2]:font-[550] [&_h2]:tracking-[-0.2px] [&_p]:text-muted-foreground [&_p]:text-[13px] [&_p]:max-w-[38ch] [&_p]:leading-[1.8] [&_p]:mt-[9px] [&_[data-slot=button]]:mt-[20px] [&_[data-slot=button]]:text-[12px]">
                        <div className="empty-icon h-[57px] w-[57px] grid [place-items:center] text-[color:var(--primary-text)] bg-[var(--primary-soft)] rounded-[17px] mb-[17px]">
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
                        className="inline-add-trigger flex items-center [justify-content:flex-start] gap-[11px] text-muted-foreground p-[18px_0] text-[14px] w-full h-[36px] [text-align:left] font-[400] [&_svg]:text-[color:var(--primary-text)] [&:hover]:text-[color:var(--primary-text)] [&:hover]:bg-[transparent] [&_[data-slot=kbd]]:opacity-[0] [&_[data-slot=kbd]]:ml-auto [&:hover_[data-slot=kbd]]:opacity-[1] min-h-[36px] mt-[4px] pl-[28px]"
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
                          defaultDate={view === 'today' ? dayKey() : ''}
                          continueAfterAdd
                        />
                      </div>
                    )}
                    <CompletedTasks
                      key={`${view}:${selectedDate}`}
                      tasks={completed}
                      onEdit={(task) => setEditor({ task })}
                      onComplete={complete}
                      subtasksExpanded={subtasksExpanded}
                    />
                  </section>
                )}
              </>
            )}
          </main>
        </div>
        <CancelledTasks
          open={cancelledOpen}
          onOpenChange={setCancelledOpen}
          onEdit={(task) => setEditor({ task })}
        />
        <Dialog
          open={accountOpen}
          onOpenChange={setAccountOpen}
          title="Account"
          className="max-w-[360px]"
        >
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
            disabled={store.busy}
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
          defaultDate={
            view === 'today'
              ? dayKey()
              : view === 'upcoming'
                ? selectedDate
                : ''
          }
        />
        <TaskEditor
          key={creating ? 'new-task-open' : 'new-task-closed'}
          open={creating}
          onClose={() => setCreating(false)}
          projectId={null}
          mobile={mobile}
          defaultDate={
            view === 'today'
              ? dayKey()
              : view === 'upcoming'
                ? selectedDate
                : ''
          }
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
                        <CircleCheck size={17} />
                      ) : (
                        <span className="search-circle w-[16px] h-[16px] [border:1px_solid_var(--input)] rounded-[50%] shrink-[0]" />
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
          busy={store.busy}
          onConfirm={async () => {
            if (
              deleteProject &&
              (await store.removeProject(deleteProject.id))
            ) {
              setDeleteProject(null);
              store.setView('inbox');
              toast.success('Project deleted. Tasks moved to Someday.');
            }
          }}
        />
        <Dialog
          open={shortcuts}
          onOpenChange={setShortcuts}
          title="Workspace shortcuts"
        >
          <div className="shortcut-list [&_>_div]:flex [&_>_div]:items-center [&_>_div]:justify-between [&_>_div]:gap-4 [&_>_div]:text-[13px] [&_>_div]:text-[color:var(--secondary-foreground)] [&_>_div]:p-[13px_0] [&_>_div]:[border-bottom:1px_solid_var(--border)] [&_>_div_>_span:last-child]:flex [&_>_div_>_span:last-child]:gap-[4px]">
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
              <span>Someday / Today / Week</span>
              <span>
                <Kbd>Alt</Kbd> <Kbd>1–3</Kbd>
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
          <div className="shortcut-tip mt-[5px] flex gap-[12px] items-center bg-[var(--card)] p-[14px] rounded-[8px] text-[color:var(--primary-text)] [&_p]:text-[12px] [&_p]:leading-[1.7] [&_p]:text-muted-foreground">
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
            className="task-drag-preview flex min-w-0 flex-col gap-2 rounded-[9px] bg-[var(--popover)] p-3 text-[14px] text-foreground shadow-[var(--shadow-floating)] [&_svg]:text-[color:var(--primary-text)]"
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
                  <span className="size-2 shrink-0 rounded-full bg-[var(--primary-text)]" />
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
