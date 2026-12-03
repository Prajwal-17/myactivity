import { useWorkspaceShortcuts } from './useWorkspaceShortcuts';
import { ConfirmDialog } from '@/src/components/ConfirmDialog';
import { MobileNavigation } from '@/src/components/MobileNavigation';
import { Navigation } from '@/src/components/Navigation';
import { ProjectEditor } from '@/src/components/ProjectEditor';
import { ProjectTaskList } from '@/src/components/ProjectTaskList';
import { SyncStatus } from '@/src/components/SyncStatus';
import {
  TaskComposer,
  type TaskComposerEntry,
  type TaskComposerHandle,
} from '@/src/components/TaskComposer';
import { Button } from '@/src/components/ui/button';
import {
  ArrowRight,
  CircleIcon,
  Layers,
  Trash2,
} from '@/src/components/ui/icons';
import { ShortcutsDialog } from '@/src/features/workspace/ShortcutsDialog';
import { useTaskDrag } from '@/src/features/workspace/useTaskDrag';
import {
  APP_TIME_ZONE,
  dateObject,
  dayKey,
  shiftDay,
} from '@myactivity/shared/domain/dates';
import {
  orderTaskList,
  upcomingRange,
} from '@myactivity/shared/domain/task-lists';
import { useStore } from '@/src/store';
import { type Project, type Task } from '@myactivity/shared/domain';
import { DndContext, DragOverlay } from '@dnd-kit/core';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { toast } from 'sonner';
import { useWorkspaceNavigation } from './navigation';
import { isTaskListView, workspaceHref } from './routes';
import { ProjectHeading } from './ProjectHeading';
import { matchesTaskList, taskLists } from './task-lists';
import { WorkspaceActionBar, WorkspacePageOptions } from './WorkspaceActions';
import { WorkspaceHeader } from './WorkspaceHeader';
import { ArchivedProjects } from './ArchivedProjects';
import { useWorkspaceSession } from './WorkspaceSession';
import { TaskDayGroup } from './TaskDayGroup';
import {
  SelectedTaskActionBar,
  SelectedTaskMoveDialog,
  useSelectedTaskActions,
} from './TaskSelectionActions';
import { useTaskSelection } from './use-task-selection';
import { EmptyTrashButton, TrashList, TrashMoveDialog } from './TrashList';
import { useTrash, type TrashItem } from './use-trash';
import {
  removeSubtaskWithUndo,
  removeTaskWithUndo,
} from '@/src/components/task-removal';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/src/components/ui/tooltip';

type TaskSelection = {
  listKey: string;
  taskId?: string;
  subtaskId?: string;
  inComposer: boolean;
};

const listDateFormatter = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  month: 'short',
  day: 'numeric',
  timeZone: APP_TIME_ZONE,
});
const weekdayFormatter = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  timeZone: APP_TIME_ZONE,
});

export default function App() {
  const tasks = useStore((state) => state.tasks);
  const projects = useStore((state) => state.projects);
  const mode = useStore((state) => state.mode);
  const updateTask = useStore((state) => state.updateTask);
  const removeProject = useStore((state) => state.removeProject);
  const { view, navigate } = useWorkspaceNavigation();
  const { state } = useLocation();
  const navigateTo = useNavigate();
  const creatingProject = view === 'new-project';
  const [searchParams] = useSearchParams();
  const linkedTaskId = view === 'all' ? searchParams.get('task') : null;
  const linkedTask = linkedTaskId
    ? tasks.find((task) => task.id === linkedTaskId)
    : undefined;
  const openedLink = useRef<string | null>(null);
  const inTrash = view === 'trash';
  const inArchive = view === 'archived-projects';
  const trash = useTrash(inTrash);
  const [selectedTrashId, setSelectedTrashId] = useState<string>();
  const [moveFromTrash, setMoveFromTrash] = useState<TrashItem | null>(null);
  const [emptyTrash, setEmptyTrash] = useState(false);
  const trashMoveTrigger = useRef<HTMLElement | null>(null);
  const selectedTrash = inTrash
    ? trash.items.find(({ task }) => task.id === selectedTrashId)
    : undefined;
  if (!inTrash) {
    if (selectedTrashId) setSelectedTrashId(undefined);
    if (moveFromTrash) setMoveFromTrash(null);
    if (emptyTrash) setEmptyTrash(false);
  }
  const {
    sidebarCollapsed,
    setSidebarCollapsed,
    weekAnchor,
    hideCompleted: userHidesCompleted,
    subtasksExpanded,
    setSubtasksExpanded,
    composerView,
    setComposerView,
  } = useWorkspaceSession();
  const sidebarToggleRef = useRef<HTMLButtonElement>(null);
  function toggleSidebar() {
    setSidebarCollapsed((collapsed) => !collapsed);
    window.requestAnimationFrame(() => sidebarToggleRef.current?.focus());
  }
  const [mobile, setMobile] = useState(
    () => window.matchMedia('(max-width:760px)').matches,
  );
  const [editor, setEditor] = useState<{
    task: Task;
    key: string;
    entry?: TaskComposerEntry;
  } | null>(null);
  const listKey = `${view}:${weekAnchor ?? ''}`;
  const scrollRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    scrollRef.current?.scrollTo({ top: 0, behavior: 'instant' });
  }, [listKey]);
  useEffect(() => {
    if (!inArchive) return;
    const frame = requestAnimationFrame(() =>
      scrollRef.current?.querySelector('h1')?.focus({ preventScroll: true }),
    );
    return () => cancelAnimationFrame(frame);
  }, [inArchive]);
  const creating = !creatingProject && composerView === view;
  const activeEditor = !creating && editor?.key === listKey ? editor : null;
  const [selection, setSelection] = useState<TaskSelection | null>(null);
  const composerRef = useRef<TaskComposerHandle>(null);
  const createTrigger = useRef<HTMLElement | null>(null);
  const moveTrigger = useRef<HTMLElement | null>(null);
  const [movingComposer, setMovingComposer] = useState<string | null>(null);
  if (editor && (creating || editor.key !== listKey)) setEditor(null);
  const [shortcuts, setShortcuts] = useState(false);
  const shortcutTrigger = useRef<HTMLElement | null>(null);
  const openShortcuts = useCallback((trigger = document.activeElement) => {
    shortcutTrigger.current = trigger instanceof HTMLElement ? trigger : null;
    setShortcuts(true);
  }, []);
  const [deleteProject, setDeleteProject] = useState<Project | null>(null);
  const [deletingProject, setDeletingProject] = useState(false);
  const projectDeleteTrigger = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    const media = window.matchMedia('(max-width:760px)');
    const change = () => setMobile(media.matches);
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);

  const today = dayKey();
  const historyView = view === 'logbook' || inTrash || inArchive;
  const hideCompleted = userHidesCompleted && !historyView;
  const currentProject = projects.find((p) => view === `project:${p.id}`);
  const list = isTaskListView(view) ? taskLists[view] : null;
  const EmptyIcon = list?.icon ?? CircleIcon;
  const title = inArchive
    ? 'Archived projects'
    : currentProject?.name || list?.label || 'Project';
  const tomorrow = shiftDay(today, 1);
  const { start: firstDate, end: lastDate } = upcomingRange(today, weekAnchor);
  const taskDefaultDate =
    view === 'today'
      ? today
      : view === 'upcoming'
        ? (weekAnchor ?? tomorrow)
        : '';
  const archivedIds = new Set(
    projects.filter((project) => project.archived).map((project) => project.id),
  );
  // Keep the open form in its original row while an optimistic write changes lists or dates.
  const listTasks = activeEditor
    ? tasks.map((task) =>
        task.id === activeEditor.task.id ? activeEditor.task : task,
      )
    : tasks;
  const filtered = listTasks.filter((task) => {
    if (inArchive || creatingProject) return false;
    if (task.id === linkedTaskId) return true;
    if (hideCompleted && task.done) return false;
    if (!isTaskListView(view)) return `project:${task.projectId}` === view;
    if (view !== 'logbook' && task.projectId && archivedIds.has(task.projectId))
      return false;
    return matchesTaskList(task, view, today, firstDate, lastDate);
  });
  if (view === 'today' || view === 'logbook' || view === 'upcoming')
    orderTaskList(filtered, view);
  const selectable =
    !creatingProject && !inTrash && !inArchive && !creating && !activeEditor;
  const bulk = useTaskSelection(
    listKey,
    selectable ? filtered.map((task) => task.id) : [],
  );
  const { clear: clearBulk, toggle: toggleBulk, active: selecting } = bulk;
  const toggleTaskSelection = useCallback(
    (id: string, extend?: boolean) => {
      if (!selecting) setSelection(null);
      toggleBulk(id, extend);
    },
    [selecting, toggleBulk],
  );
  const selectedActions = useSelectedTaskActions(
    filtered.filter((task) => bulk.ids.has(task.id)),
    bulk.selectAll,
    listKey,
  );
  const showSubtaskToggle = filtered.some((task) =>
    task.subtasks.some((subtask) => !hideCompleted || !subtask.done),
  );

  const groups = new Map<string, Task[]>();
  for (const task of filtered) {
    const group =
      view === 'upcoming'
        ? (task.date ?? '')
        : view === 'logbook' && task.completedAt !== null
          ? dayKey(new Date(task.completedAt))
          : '';
    const rows = groups.get(group);
    if (rows) rows.push(task);
    else groups.set(group, [task]);
  }
  const completedToday =
    view === 'today'
      ? tasks.filter(
          (task) =>
            task.completedAt !== null &&
            dayKey(new Date(task.completedAt)) === today,
        ).length
      : 0;
  function groupLabel(group: string) {
    if (group === today) return 'Today';
    if (group === tomorrow) return 'Tomorrow';
    if (group === shiftDay(today, -1)) return 'Yesterday';
    const formatter =
      view === 'upcoming' ? weekdayFormatter : listDateFormatter;
    return formatter.format(dateObject(group));
  }
  const complete = useCallback(
    async (task: Task) => {
      const patch = {
        done: !task.done,
        completedAt: task.done ? null : Date.now(),
      };
      if (await updateTask(task.id, patch)) {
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
    },
    [updateTask],
  );
  const editTask = useCallback(
    (task: Task) => {
      const row = document.querySelector<HTMLElement>(
        `[data-task-id="${CSS.escape(task.id)}"]`,
      );
      const bounds = row?.getBoundingClientRect();
      const titleBounds = row
        ?.querySelector('.task-name')
        ?.getBoundingClientRect();
      setMovingComposer(null);
      setSelection(null);
      clearBulk();
      setComposerView(null);
      setEditor({
        task,
        key: listKey,
        entry:
          bounds && titleBounds
            ? {
                height: bounds.height,
                titleLeft: titleBounds.left - bounds.left,
                titleTop: titleBounds.top - bounds.top,
              }
            : undefined,
      });
    },
    [clearBulk, listKey, setComposerView],
  );
  useEffect(() => {
    if (!linkedTaskId) {
      openedLink.current = null;
      return;
    }
    if (!linkedTask || openedLink.current === linkedTaskId) return;
    const frame = requestAnimationFrame(() => {
      const row = scrollRef.current?.querySelector<HTMLElement>(
        `[data-task-id="${CSS.escape(linkedTaskId)}"]`,
      );
      if (!row) return;
      openedLink.current = linkedTaskId;
      row.scrollIntoView({ block: 'center' });
      editTask(linkedTask);
    });
    return () => cancelAnimationFrame(frame);
  }, [editTask, linkedTask, linkedTaskId]);
  const addTask = useCallback(() => {
    if (creatingProject) return;
    scrollRef.current?.scrollTo({ top: 0, behavior: 'instant' });
    if (creating) {
      document.querySelector<HTMLElement>('[data-new-task] textarea')?.focus();
      return;
    }
    createTrigger.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setMovingComposer(null);
    setSelection(null);
    clearBulk();
    setEditor(null);
    setComposerView(historyView ? 'capture' : view);
    if (historyView) navigate('capture');
  }, [
    clearBulk,
    creating,
    creatingProject,
    historyView,
    navigate,
    view,
    setComposerView,
  ]);

  function startTaskSelection() {
    setSelection(null);
    bulk.start();
    requestAnimationFrame(() =>
      scrollRef.current
        ?.querySelector<HTMLElement>('.task-selection-check input')
        ?.focus(),
    );
  }

  function finishTaskSelection() {
    const focusedRow = document.activeElement?.closest('[data-task-id]');
    clearBulk();
    requestAnimationFrame(() => {
      const row = focusedRow?.querySelector<HTMLElement>('[data-task-main]');
      const heading = scrollRef.current?.querySelector('h1');
      (row ?? heading)?.focus({ preventScroll: true });
    });
  }

  function closeComposer(taskId?: string, restoreFocus = true) {
    setSelection((current) =>
      current?.inComposer && current.taskId === taskId ? null : current,
    );
    if (taskId)
      setEditor((current) => (current?.task.id === taskId ? null : current));
    else setComposerView((current) => (current === view ? null : current));
    const trigger = createTrigger.current;
    if (!taskId) createTrigger.current = null;
    if (!restoreFocus) return;
    requestAnimationFrame(() => {
      if (
        document.activeElement instanceof HTMLElement &&
        document.activeElement.closest('[data-task-editor]')
      )
        return;
      const previousRow = taskId
        ? document.querySelector<HTMLElement>(
            `[data-task-id="${CSS.escape(taskId)}"] [data-task-main]`,
          )
        : trigger;
      const fallback = document.querySelector<HTMLElement>(
        '.workspace-content h1',
      );
      (previousRow?.isConnected ? previousRow : fallback)?.focus({
        preventScroll: true,
      });
    });
  }
  const editedTask = activeEditor?.task;
  const composerKey = creating
    ? `${listKey}:new`
    : editedTask && `${listKey}:${editedTask.id}`;
  const selectedTask = filtered.find((task) => task.id === selection?.taskId);
  const selectedSubtaskVisible =
    !selection?.subtaskId ||
    selectedTask?.subtasks.some(
      (subtask) =>
        subtask.id === selection.subtaskId && (!hideCompleted || !subtask.done),
    );
  const activeSelection =
    selection?.listKey === listKey &&
    (selection.inComposer
      ? composerKey && selection.taskId === editedTask?.id
      : selectedTask && selectedSubtaskVisible)
      ? selection
      : null;
  const deleteTaskId = activeSelection?.taskId ?? editedTask?.id;
  const deleteSubtaskId = activeSelection?.subtaskId;

  function selectionFrom(target: Element): TaskSelection | null {
    const composer = target.closest<HTMLElement>('[data-task-editor]');
    const row = target.closest<HTMLElement>('[data-task-id]');
    if (!composer && !row) return null;
    return {
      listKey,
      taskId: composer
        ? composer.dataset.taskEditor || undefined
        : row?.dataset.taskId,
      subtaskId:
        target.closest<HTMLElement>('[data-subtask-id]')?.dataset.subtaskId,
      inComposer: Boolean(composer),
    };
  }

  function selectFrom(target: EventTarget) {
    if (!(target instanceof Element)) return;
    const next = selectionFrom(target);
    setSelection((current) =>
      current?.listKey === next?.listKey &&
      current?.taskId === next?.taskId &&
      current?.subtaskId === next?.subtaskId &&
      current?.inComposer === next?.inComposer
        ? current
        : next,
    );
  }

  function deleteSelection(target: TaskSelection | null) {
    const taskId = target?.taskId ?? (target ? undefined : editedTask?.id);
    const subtaskId = target?.subtaskId;
    if (subtaskId) {
      const inComposer = target.inComposer;
      const scope = inComposer
        ? document.querySelector('[data-task-editor]')
        : document.querySelector(
            `[data-task-id="${CSS.escape(taskId ?? '')}"]`,
          );
      const row = scope?.querySelector(
        `[data-subtask-id="${CSS.escape(subtaskId)}"]`,
      );
      if (
        !row ||
        !row.getClientRects().length ||
        row.hasAttribute('data-dragging')
      )
        return false;
      const activeElement = document.activeElement;
      const next = row.nextElementSibling ?? row.previousElementSibling;
      const restoreFocus = () => {
        requestAnimationFrame(() => {
          if (
            document.activeElement !== activeElement &&
            document.activeElement !== document.body
          )
            return;
          const fallback = inComposer
            ? '[name=myactivity-task-title]'
            : '[data-task-main]';
          (
            next?.querySelector<HTMLButtonElement>('[data-subtask-main]') ??
            scope?.querySelector<HTMLElement>(fallback)
          )?.focus({ preventScroll: true });
        });
      };
      if (inComposer) {
        if (!composerRef.current?.removeSubtask(subtaskId)) return false;
        restoreFocus();
      } else if (taskId) {
        void removeSubtaskWithUndo(taskId, subtaskId).then((removed) => {
          if (removed) restoreFocus();
        });
      }
      setSelection(null);
      return true;
    }

    if (!taskId) return false;
    const task = useStore.getState().tasks.find((item) => item.id === taskId);
    if (!task) return false;
    if (editedTask?.id === task.id) {
      if (!composerRef.current?.canDelete()) return false;
      closeComposer(task.id, false);
    }
    setSelection(null);
    const activeElement = document.activeElement;
    void removeTaskWithUndo(task).then(() =>
      requestAnimationFrame(() => {
        if (
          document.activeElement !== activeElement &&
          document.activeElement !== document.body
        )
          return;
        document
          .querySelector<HTMLElement>('.workspace-content h1')
          ?.focus({ preventScroll: true });
      }),
    );
    return true;
  }

  const deleteLabel = deleteSubtaskId ? 'Delete subtask' : 'Delete task';
  const deleteButton =
    deleteTaskId || deleteSubtaskId ? (
      <Button
        type="button"
        variant="ghost"
        className="h-7.5 w-full text-foreground hover:bg-sidebar-accent hover:text-destructive-foreground"
        aria-label={deleteLabel}
        data-task-delete-trigger
        onClick={() => deleteSelection(activeSelection)}
      >
        <Trash2 className="size-4.5" />
        {mobile && <span>Delete</span>}
      </Button>
    ) : undefined;
  const deleteAction =
    deleteButton && !mobile ? (
      <Tooltip>
        <TooltipTrigger asChild>{deleteButton}</TooltipTrigger>
        <TooltipContent side="top">{deleteLabel}</TooltipContent>
      </Tooltip>
    ) : (
      deleteButton
    );

  const projectMove = {
    open: Boolean(composerKey && movingComposer === composerKey),
    onOpen(trigger: HTMLElement) {
      if (!composerKey) return;
      moveTrigger.current = trigger;
      setMovingComposer(composerKey);
    },
    onClose() {
      setMovingComposer(null);
    },
    onRestoreFocus() {
      moveTrigger.current?.focus({ preventScroll: true });
    },
  };
  function openTrashMove(item: TrashItem, anchor: HTMLElement) {
    trashMoveTrigger.current = anchor;
    setSelectedTrashId(item.task.id);
    setMoveFromTrash(item);
  }
  const moveButton = (inTrash ? selectedTrash : composerKey) ? (
    <Button
      type="button"
      variant="ghost"
      className="h-7.5 w-full text-foreground hover:bg-sidebar-accent"
      aria-label="Move task"
      aria-haspopup="dialog"
      aria-expanded={inTrash ? Boolean(moveFromTrash) : projectMove.open}
      data-task-move-trigger
      disabled={inTrash && !trash.canChange}
      onClick={(event) => {
        if (selectedTrash) openTrashMove(selectedTrash, event.currentTarget);
        else projectMove.onOpen(event.currentTarget);
      }}
    >
      <ArrowRight aria-hidden="true" className="size-4.5" />
    </Button>
  ) : undefined;
  const moveAction =
    moveButton && !mobile ? (
      <Tooltip>
        <TooltipTrigger asChild>{moveButton}</TooltipTrigger>
        <TooltipContent side="top">Move task</TooltipContent>
      </Tooltip>
    ) : (
      moveButton
    );
  const inlineEditor = editedTask
    ? {
        id: editedTask.id,
        element: (
          <TaskComposer
            key={editedTask.id}
            task={editedTask}
            alignWithTaskRows={view === 'upcoming'}
            ref={composerRef}
            selectedSubtaskId={
              activeSelection?.inComposer ? deleteSubtaskId : undefined
            }
            entry={activeEditor.entry}
            projectMove={projectMove}
            onClose={(restoreFocus) =>
              closeComposer(editedTask.id, restoreFocus)
            }
            onProjectOpen={(id) => navigate(`project:${id}`)}
          />
        ),
      }
    : undefined;
  const {
    draggingId,
    draggingTitle,
    draggingWidth,
    dropHint,
    dropFeedback,
    sensors,
    collisionDetection,
    updateDropFeedback,
    handleDragEnd,
    handleDragStart,
    handleDragCancel,
  } = useTaskDrag({
    view,
    filtered,
  });
  useWorkspaceShortcuts({
    mode,
    mobile,
    dragging: Boolean(draggingId),
    addTask,
    onTaskSelectionKey: (event) => {
      if (!selecting || event.altKey) return false;
      if (
        (event.ctrlKey || event.metaKey) &&
        !event.shiftKey &&
        event.code === 'KeyA'
      ) {
        bulk.selectAll();
        return true;
      }
      if (event.ctrlKey || event.metaKey || event.shiftKey) return false;
      if (event.key === 'Escape') {
        finishTaskSelection();
        return true;
      }
      if (event.key === 'Delete') {
        if (!event.repeat) selectedActions.remove();
        return true;
      }
      return false;
    },
    onDelete: (focused) =>
      deleteSelection(
        focused.closest('[data-task-delete-trigger]')
          ? activeSelection
          : selectionFrom(focused),
      ),
    openShortcuts,
  });
  const pageOptionsProps = {
    copyTasks: filtered,
    mobile,
    currentProject,
    onSelectTasks:
      selectable && filtered.length ? startTaskSelection : undefined,
  };
  const onDuplicate = editedTask
    ? () => void composerRef.current?.duplicate()
    : undefined;
  const pageOptions = (
    <WorkspacePageOptions
      {...pageOptionsProps}
      onDuplicate={mobile ? undefined : onDuplicate}
      onShortcuts={
        mobile || sidebarCollapsed || inArchive ? openShortcuts : undefined
      }
    />
  );
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={handleDragStart}
      onDragMove={updateDropFeedback}
      onDragOver={updateDropFeedback}
      onDragCancel={handleDragCancel}
      onDragEnd={(event) => void handleDragEnd(event)}
      accessibility={{
        screenReaderInstructions: {
          draggable:
            'Press Space to pick up a task, use the arrow keys to move it, then press Space to drop. Press Escape to cancel.',
        },
      }}
    >
      <div
        className={`app-shell workspace-frame flex h-dvh overflow-hidden ${sidebarCollapsed || mobile ? '' : '[--workspace-rail-offset:var(--workspace-rail-width)]'}`}
      >
        <SyncStatus />
        {!mobile && (
          <aside
            id="desktop-sidebar"
            aria-hidden={sidebarCollapsed}
            inert={sidebarCollapsed}
            className={`sidebar fixed inset-[0_auto_0_0] z-[20] w-(--workspace-rail-width) overflow-hidden bg-sidebar border-e border-sidebar-border transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none ${sidebarCollapsed ? 'pointer-events-none -translate-x-full opacity-0' : 'translate-x-0 opacity-100'}`}
          >
            <Navigation onShortcuts={openShortcuts} />
          </aside>
        )}
        {mobile && !selecting && (
          <MobileNavigation
            onAdd={addTask}
            hideAdd={inTrash || inArchive || creatingProject}
            moveAction={moveAction}
            deleteAction={deleteAction}
            moreAction={
              editedTask && (
                <WorkspacePageOptions
                  {...pageOptionsProps}
                  bottom
                  onDuplicate={onDuplicate}
                />
              )
            }
            onNavigate={(nextView) => navigate(nextView)}
          />
        )}

        <div
          className={`main-shell ms-(--workspace-rail-offset) flex min-w-0 flex-1 flex-col transition-[margin-inline-start,background-color] duration-panel ease-out motion-reduce:transition-none ${creating || editedTask ? 'bg-(--workspace-editing-background) [--workspace-fade:var(--workspace-editing-background)]' : 'bg-background [--workspace-fade:var(--background)]'}`}
        >
          <main
            ref={scrollRef}
            onFocusCapture={(event) => {
              if (!selecting && event.currentTarget.contains(event.target))
                selectFrom(event.target);
            }}
            onClickCapture={(event) => {
              const target = event.target;
              if (
                selecting ||
                !(target instanceof Element) ||
                !event.currentTarget.contains(target) ||
                target.closest('[data-row-context-trigger][data-state=open]')
              )
                return;
              selectFrom(target);
              if (target.closest('button, input, textarea, a, label')) return;
              target
                .closest('[data-subtask-id], [data-task-id]')
                ?.querySelector<HTMLElement>(
                  '[data-subtask-main], [data-task-main]',
                )
                ?.focus({ preventScroll: true });
            }}
            className="workspace-content mb-(--workspace-action-height) min-h-0 flex-1 overflow-y-auto overscroll-y-contain bg-inherit scroll-pt-(--workspace-compact-height) max-[760px]:mb-(--workspace-mobile-navigation-height)"
          >
            {creatingProject ? (
              <div className="workspace-column pb-8 pt-16 max-[760px]:pt-8">
                <div className="px-1.5">
                  <ProjectEditor
                    onCancel={() =>
                      state?.fromWorkspace === true
                        ? void navigateTo(-1)
                        : void navigateTo(workspaceHref('upcoming'), {
                            replace: true,
                          })
                    }
                    onSave={(id) =>
                      void navigateTo(workspaceHref(`project:${id}`), {
                        replace: true,
                      })
                    }
                  />
                </div>
              </div>
            ) : (
              <WorkspaceHeader
                scrollRef={scrollRef}
                pageOptions={pageOptions}
                sidebarToggleRef={sidebarToggleRef}
                mobile={mobile}
                sidebarCollapsed={sidebarCollapsed}
                toggleSidebar={toggleSidebar}
                currentProject={currentProject}
                projectHeading={
                  currentProject && (
                    <ProjectHeading
                      key={currentProject.id}
                      project={currentProject}
                      onDelete={(trigger) => {
                        projectDeleteTrigger.current = trigger;
                        setDeleteProject(currentProject);
                      }}
                    />
                  )
                }
                title={title}
                selectionAction={
                  selecting && (
                    <div className="flex items-center gap-1.5 sm:gap-2.5">
                      <output className="whitespace-nowrap text-xs font-medium tabular-nums text-muted-foreground sm:text-sm">
                        {bulk.ids.size} selected
                      </output>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="max-[760px]:h-10"
                        onClick={finishTaskSelection}
                      >
                        Done
                      </Button>
                    </div>
                  )
                }
                headerAction={
                  inTrash &&
                  trash.items.length > 0 && (
                    <EmptyTrashButton
                      disabled={!trash.canChange}
                      onClick={() => setEmptyTrash(true)}
                    />
                  )
                }
                summary={
                  inArchive ? (
                    'Archived projects stay out of active task lists.'
                  ) : completedToday > 0 ? (
                    `${completedToday} done today`
                  ) : weekAnchor ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <span>
                        {listDateFormatter.format(dateObject(firstDate))} –{' '}
                        {listDateFormatter.format(dateObject(lastDate!))}
                      </span>
                      <Button
                        type="button"
                        size="xs"
                        variant="ghost"
                        onClick={() => navigate('upcoming')}
                      >
                        All upcoming
                      </Button>
                    </div>
                  ) : undefined
                }
                showSubtaskToggle={showSubtaskToggle}
                subtasksExpanded={subtasksExpanded}
                onToggleSubtasks={() =>
                  setSubtasksExpanded((expanded) => !expanded)
                }
              />
            )}
            <div
              hidden={creatingProject}
              className={`workspace-column min-w-0 pb-8 max-[760px]:pb-20 ${view === 'upcoming' ? 'space-y-7 sm:space-y-8' : 'space-y-5'}`}
              aria-label={inArchive ? undefined : `${title} tasks`}
            >
              {inArchive && (
                <ArchivedProjects projects={projects} tasks={tasks} />
              )}
              {inTrash && trash.items.length > 0 && (
                <>
                  <TrashList
                    items={trash.items}
                    selectedId={selectedTrashId}
                    onSelect={setSelectedTrashId}
                    onMove={openTrashMove}
                    canMove={trash.canChange}
                  />
                  {trash.refreshFailed && (
                    <div className="flex items-center gap-2 px-2 text-sm text-muted-foreground">
                      <output>Trash could not be refreshed.</output>
                      <Button variant="ghost" size="sm" onClick={trash.retry}>
                        Retry
                      </Button>
                    </div>
                  )}
                  {trash.waitingForSync && (
                    <output className="block px-2 text-xs text-muted-foreground">
                      Waiting for workspace changes to sync…
                    </output>
                  )}
                </>
              )}
              {!inTrash && creating && (
                <div data-new-task>
                  <TaskComposer
                    key={listKey}
                    ref={composerRef}
                    selectedSubtaskId={
                      activeSelection?.inComposer ? deleteSubtaskId : undefined
                    }
                    projectId={currentProject?.id}
                    defaultDate={taskDefaultDate}
                    alignWithTaskRows={view === 'upcoming'}
                    projectMove={projectMove}
                    onProjectOpen={(id) => navigate(`project:${id}`)}
                    onClose={(restoreFocus) =>
                      closeComposer(undefined, restoreFocus)
                    }
                  />
                </div>
              )}
              {[...groups].map(([group, rows]) => {
                const contents = (
                  <ProjectTaskList
                    tasks={rows}
                    editor={inlineEditor}
                    onEdit={editTask}
                    onComplete={complete}
                    selectedSubtask={
                      activeSelection &&
                      !selecting &&
                      !activeSelection.inComposer &&
                      deleteSubtaskId &&
                      deleteTaskId
                        ? { taskId: deleteTaskId, id: deleteSubtaskId }
                        : undefined
                    }
                    selection={
                      selectable
                        ? {
                            active: selecting,
                            ids: bulk.ids,
                            actions: selectedActions.actions,
                            toggle: toggleTaskSelection,
                          }
                        : undefined
                    }
                    draggable={!historyView}
                    dropHint={dropHint}
                    subtasksExpanded={subtasksExpanded}
                    hideCompletedSubtasks={hideCompleted}
                    hideDate={view === 'today' || view === 'upcoming'}
                    showCompletionDate={view === 'logbook'}
                    hideProject={Boolean(currentProject)}
                  />
                );
                return group ? (
                  <TaskDayGroup
                    key={group}
                    label={groupLabel(group)}
                    date={view === 'upcoming' ? group : undefined}
                    droppable={view === 'upcoming'}
                  >
                    {contents}
                  </TaskDayGroup>
                ) : (
                  <div key="unsplit">{contents}</div>
                );
              })}
              {!inArchive &&
                (inTrash
                  ? !trash.items.length
                  : !filtered.length && !creating) && (
                  <div className="flex justify-center pt-12 text-foreground sm:pt-14">
                    <EmptyIcon
                      aria-hidden="true"
                      className="size-20 opacity-10"
                    />
                    <output className="sr-only">
                      {inTrash && trash.unavailable
                        ? 'Trash is unavailable.'
                        : inTrash && trash.loading
                          ? 'Loading Trash…'
                          : `No tasks in ${title}.`}
                    </output>
                  </div>
                )}
            </div>
          </main>
          {selecting ? (
            <SelectedTaskActionBar selection={selectedActions} />
          ) : (
            !mobile &&
            !creatingProject && (
              <WorkspaceActionBar
                onAdd={addTask}
                editing={Boolean(composerKey)}
                disableAdd={inTrash}
                moveAction={moveAction}
                deleteAction={deleteAction}
              >
                {pageOptions}
              </WorkspaceActionBar>
            )
          )}
        </div>
        {selecting && selectedActions.moveRequest && (
          <SelectedTaskMoveDialog
            request={selectedActions.moveRequest}
            onClose={selectedActions.closeMove}
          />
        )}
        <ConfirmDialog
          open={deleteProject !== null}
          onOpenChange={(v) => !v && !deletingProject && setDeleteProject(null)}
          title="Delete this project?"
          description={`Tasks in ${deleteProject?.name || 'this project'} will be kept without a project.`}
          cancelLabel="Keep project"
          confirmLabel="Delete project"
          busy={deletingProject}
          onRestoreFocus={() => {
            if (projectDeleteTrigger.current?.isConnected)
              projectDeleteTrigger.current.focus({ preventScroll: true });
            else
              scrollRef.current
                ?.querySelector('h1')
                ?.focus({ preventScroll: true });
            projectDeleteTrigger.current = null;
          }}
          onConfirm={async () => {
            if (!deleteProject || deletingProject) return;
            setDeletingProject(true);
            try {
              if (await removeProject(deleteProject.id)) {
                setDeleteProject(null);
                navigate('all');
                toast.success('Project deleted. Tasks kept without a project.');
              }
            } finally {
              setDeletingProject(false);
            }
          }}
        />
        <TrashMoveDialog
          task={moveFromTrash}
          busy={trash.busy}
          disabled={!trash.canChange}
          onClose={() => setMoveFromTrash(null)}
          onRestoreFocus={() =>
            (trashMoveTrigger.current?.isConnected
              ? trashMoveTrigger.current
              : scrollRef.current?.querySelector('h1')
            )?.focus({ preventScroll: true })
          }
          onPick={async (target) => {
            if (!moveFromTrash || !trash.canChange) return;
            if (
              await trash.change({
                kind: 'move',
                id: moveFromTrash.task.id,
                deletedAt: moveFromTrash.deletedAt,
                target,
              })
            ) {
              setMoveFromTrash(null);
              setSelectedTrashId(undefined);
            }
          }}
        />
        <ConfirmDialog
          open={emptyTrash}
          onOpenChange={(open) => !open && !trash.busy && setEmptyTrash(false)}
          title="Empty Trash?"
          description="Permanently delete every task in Trash, including its subtasks and attachments. This cannot be undone."
          cancelLabel="Keep tasks"
          confirmLabel="Empty Trash"
          busy={trash.busy}
          onConfirm={async () => {
            if (trash.canChange && (await trash.change({ kind: 'empty' }))) {
              setEmptyTrash(false);
              setSelectedTrashId(undefined);
              requestAnimationFrame(() =>
                scrollRef.current
                  ?.querySelector('h1')
                  ?.focus({ preventScroll: true }),
              );
            }
          }}
        />
        <ShortcutsDialog
          open={shortcuts}
          onOpenChange={setShortcuts}
          mobile={mobile}
          onRestoreFocus={() => {
            const trigger = shortcutTrigger.current;
            shortcutTrigger.current = null;
            const target =
              trigger &&
              trigger !== document.body &&
              trigger.getClientRects().length > 0 &&
              !trigger.closest('[inert]')
                ? trigger
                : scrollRef.current?.querySelector('h1');
            target?.focus({ preventScroll: true });
          }}
        />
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
