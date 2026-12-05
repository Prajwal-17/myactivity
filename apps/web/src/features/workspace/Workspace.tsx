import { mobileQuery } from '@/src/lib/responsive';
import { useWorkspaceShortcuts } from './useWorkspaceShortcuts';
import { ConfirmDialog } from '@/src/components/ConfirmDialog';
import { MobileNavigation } from '@/src/components/MobileNavigation';
import { Navigation } from '@/src/components/Navigation';
import { ProjectTaskList } from '@/src/components/ProjectTaskList';
import { SyncStatus } from '@/src/components/SyncStatus';
import {
  TaskComposer,
  type TaskComposerHandle,
} from '@/src/components/TaskComposer';
import {
  collapseComposer,
  type TaskComposerEntry,
} from '@/src/components/composer-motion';
import { Button } from '@/src/components/ui/button';
import { ArrowRight, CircleIcon, Trash2 } from '@/src/components/ui/icons';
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
import type { TaskPurge } from '@myactivity/shared/api/workspace-protocol';
import {
  maxProjectHeadings,
  type Project,
  type Task,
} from '@myactivity/shared/domain';
import { DndContext } from '@dnd-kit/core';
import { TaskDragOverlay } from '@/src/components/TaskDragOverlay';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
} from 'react';
import { useWorkspaceNavigation } from './navigation';
import { isTaskListView, workspaceHref } from './routes';
import { ProjectHeading } from './ProjectHeading';
import { ProjectTaskSection } from './ProjectTaskSection';
import { matchesTaskList, taskLists } from './task-lists';
import { WorkspaceActionBar, WorkspacePageOptions } from './WorkspaceActions';
import { WorkspaceHeader } from './WorkspaceHeader';
import { ArchivedProjects } from './ArchivedProjects';
import { useWorkspaceSession } from './WorkspaceSession';
import { TaskDayGroup } from './TaskDayGroup';
import {
  SelectedTaskActionBar,
  useSelectedTaskActions,
} from './TaskSelectionActions';
import { useTaskSelection } from './use-task-selection';
import { EmptyTrashButton, TrashList, TrashMoveDialog } from './TrashList';
import { useTrash, type TrashItem } from './use-trash';
import {
  removeSubtaskWithUndo,
  removeTaskWithUndo,
} from '@/src/components/task-removal';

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
  const { key: routeKey } = useLocation();
  const [createdProject, setCreatedProject] = useState<{
    id: string;
    key: string;
  } | null>(null);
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
  const canAddTask = !inTrash && !inArchive && !creatingProject;
  const trash = useTrash(inTrash);
  const [selectedTrashId, setSelectedTrashId] = useState<string>();
  const [moveFromTrash, setMoveFromTrash] = useState<TrashItem | null>(null);
  const [emptyTrash, setEmptyTrash] = useState(false);
  const [purgeRequest, setPurgeRequest] = useState<{
    target: TaskPurge;
    label: string;
    routeKey: string;
  } | null>(null);
  const purgeTrigger = useRef<HTMLElement | null>(null);
  if (purgeRequest && purgeRequest.routeKey !== routeKey) setPurgeRequest(null);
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
    weekAnchor,
    hideCompleted: userHidesCompleted,
    subtasksExpanded,
    setSubtasksExpanded,
    capture,
    setCapture,
  } = useWorkspaceSession();
  const [mobile, setMobile] = useState(
    () => window.matchMedia(mobileQuery).matches,
  );
  const [editor, setEditor] = useState<{
    task: Task;
    key: string;
    entry?: TaskComposerEntry;
  } | null>(null);
  const listKey = `${view}:${weekAnchor ?? ''}`;
  const [completingRows, setCompletingRows] = useState<
    Record<string, { task: Task; listKey: string }>
  >({});
  const scrollRef = useRef<HTMLElement>(null);
  const loggedItemsTrigger = useRef<HTMLButtonElement>(null);
  const [loggedItemsRoute, setLoggedItemsRoute] = useState<string | null>(null);
  const [newHeading, setNewHeading] = useState<{
    id: string;
    projectId: string;
    trigger: HTMLElement;
  } | null>(null);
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
  const creating = !creatingProject && capture?.view === view;
  const activeEditor = !creating && editor?.key === listKey ? editor : null;
  const [selection, setSelection] = useState<TaskSelection | null>(null);
  const composerRef = useRef<TaskComposerHandle>(null);
  const composerReturnFocus = useRef<{
    listKey: string;
    taskId?: string;
    fromCaptureButton: boolean;
  } | null>(null);
  const moveTrigger = useRef<HTMLElement | null>(null);
  const moveButtonRef = useRef<HTMLButtonElement>(null);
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
    const media = window.matchMedia(mobileQuery);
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
  const presentedTasks = listTasks.map((task) => {
    const pending = completingRows[task.id];
    return pending?.listKey === listKey ? pending.task : task;
  });
  const filtered = presentedTasks.filter((task) => {
    if (inArchive || creatingProject) return false;
    if (creating && task.id === capture.id) return false;
    if (task.id === linkedTaskId) return true;
    if (!isTaskListView(view))
      return !task.done && `project:${task.projectId}` === view;
    if (hideCompleted && task.done) return false;
    if (view !== 'logbook' && task.projectId && archivedIds.has(task.projectId))
      return false;
    return matchesTaskList(task, view, today, firstDate, lastDate);
  });
  if (view === 'today' || view === 'logbook' || view === 'upcoming')
    orderTaskList(filtered, view);
  const projectLog = currentProject
    ? presentedTasks.filter(
        (task) =>
          task.done &&
          task.projectId === currentProject.id &&
          (!creating || task.id !== capture.id),
      )
    : [];
  const showProjectLog =
    currentProject &&
    (loggedItemsRoute === routeKey || activeEditor?.task.done === true);
  orderTaskList(projectLog, 'logbook');
  const headingDraft =
    currentProject?.id === newHeading?.projectId ? newHeading : null;
  const headings = currentProject?.headings ?? [];
  const projectRows = new Map<string | null, Task[]>([
    [null, []],
    ...headings.map(({ id }): [string, Task[]] => [id, []]),
  ]);
  if (currentProject) {
    const unheaded = projectRows.get(null)!;
    for (const task of filtered)
      (projectRows.get(task.headingId ?? null) ?? unheaded).push(task);
  }
  const openTasks = headings.length
    ? [...projectRows.values()].flat()
    : filtered;
  const visibleTasks = showProjectLog
    ? [...openTasks, ...projectLog]
    : openTasks;
  const selectable = canAddTask && !creating && !activeEditor;
  const bulk = useTaskSelection(
    listKey,
    selectable ? visibleTasks.map((task) => task.id) : [],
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
    visibleTasks.filter((task) => bulk.ids.has(task.id)),
    bulk.selectAll,
    listKey,
  );
  const showSubtaskToggle = visibleTasks.some((task) =>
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
  const inProject = Boolean(currentProject);
  const complete = useCallback(
    async (task: Task) => {
      const completionToday = dayKey();
      const { start: rangeStart, end: rangeEnd } = upcomingRange(
        completionToday,
        weekAnchor,
      );
      const patch = {
        done: !task.done,
        completedAt: task.done ? null : Date.now(),
      };
      const row = `[data-task-id="${CSS.escape(task.id)}"]`;
      const main = scrollRef.current;
      const focused = document.activeElement;
      const focusedRow = focused?.closest(row);
      const restoreFocus =
        focusedRow && (inProject || focused?.matches(':focus-visible'));
      const href = window.location.href;
      const taskButtons =
        restoreFocus && !inProject && main
          ? Array.from(main.querySelectorAll<HTMLElement>('[data-task-main]'))
          : [];
      const position = taskButtons.findIndex((button) =>
        focusedRow?.contains(button),
      );
      const willLeave =
        inProject ||
        (hideCompleted && patch.done) ||
        (isTaskListView(view) &&
          !matchesTaskList(
            { ...task, ...patch },
            view,
            completionToday,
            rangeStart,
            rangeEnd,
          ));
      const animate =
        willLeave &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (animate)
        setCompletingRows((rows) => ({
          ...rows,
          [task.id]: { task, listKey },
        }));
      const feedback = animate
        ? new Promise<void>((resolve) => window.setTimeout(resolve, 380))
        : undefined;
      const saved = await updateTask(task.id, patch);
      if (animate) {
        if (saved) await feedback;
        setCompletingRows((rows) => {
          const next = { ...rows };
          delete next[task.id];
          return next;
        });
      }
      if (saved && restoreFocus) {
        requestAnimationFrame(() => {
          if (
            scrollRef.current !== main ||
            window.location.href !== href ||
            document.activeElement !== document.body
          )
            return;
          const taskButton = main?.querySelector<HTMLElement>(
            `${row} [data-task-main]`,
          );
          const fallback = inProject
            ? loggedItemsTrigger.current
            : [taskButtons[position + 1], taskButtons[position - 1]].find(
                (button) => button?.isConnected,
              );
          (taskButton ?? fallback ?? main)?.focus();
        });
      }
    },
    [inProject, hideCompleted, view, weekAnchor, listKey, updateTask],
  );
  const editTask = useCallback(
    (task: Task, animate = false) => {
      const row = animate
        ? scrollRef.current?.querySelector<HTMLElement>(
            `[data-task-id="${CSS.escape(task.id)}"]`,
          )
        : null;
      const bounds = row?.getBoundingClientRect();
      const titleBounds = row
        ?.querySelector('.task-name')
        ?.getBoundingClientRect();
      setMovingComposer(null);
      setSelection(null);
      clearBulk();
      setCapture(null);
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
    [clearBulk, listKey, setCapture],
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
  const addTask = useCallback(
    (event?: MouseEvent<HTMLButtonElement>) => {
      if (creatingProject) return;
      scrollRef.current?.scrollTo({ top: 0, behavior: 'instant' });
      if (creating) {
        document
          .querySelector<HTMLElement>('[data-new-task] textarea')
          ?.focus();
        return;
      }
      setMovingComposer(null);
      setSelection(null);
      clearBulk();
      setEditor(null);
      setCapture({
        view: historyView ? 'capture' : view,
        id: crypto.randomUUID(),
        animate: Boolean(event?.detail),
        fromButton: Boolean(event),
      });
      if (historyView) navigate('capture');
    },
    [
      clearBulk,
      creating,
      creatingProject,
      historyView,
      navigate,
      view,
      setCapture,
    ],
  );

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

  async function closeComposer(taskId?: string, restoreFocus = true) {
    const form = scrollRef.current?.querySelector<HTMLFormElement>(
      `form[data-task-editor="${CSS.escape(taskId ?? '')}"]`,
    );
    if (form) {
      if (form.inert) return;
      form.inert = true;
      await collapseComposer(form, taskId ? activeEditor?.entry?.height : 0);
      if (!form.isConnected) return;
    }
    composerReturnFocus.current = restoreFocus
      ? {
          listKey,
          taskId: taskId ?? capture?.id,
          fromCaptureButton: !taskId && Boolean(capture?.fromButton),
        }
      : null;
    setSelection((current) =>
      current?.inComposer && current.taskId === taskId ? null : current,
    );
    if (taskId)
      setEditor((current) => (current?.task.id === taskId ? null : current));
    else
      setCapture((current) => (current?.id === capture?.id ? null : current));
  }
  const editedTask = activeEditor?.task;
  const composerKey = creating
    ? `${listKey}:new`
    : editedTask && `${listKey}:${editedTask.id}`;
  useLayoutEffect(() => {
    const target = composerReturnFocus.current;
    composerReturnFocus.current = null;
    const main = scrollRef.current;
    if (
      !target ||
      !main ||
      composerKey ||
      target.listKey !== listKey ||
      document.activeElement !== document.body
    )
      return;

    const row = target.taskId
      ? main.querySelector<HTMLElement>(
          `[data-task-id="${CSS.escape(target.taskId)}"] [data-task-main]`,
        )
      : null;
    const captureButton =
      target.fromCaptureButton &&
      !row &&
      !useStore.getState().tasks.some(({ id }) => id === target.taskId)
        ? main.parentElement?.querySelector<HTMLElement>(
            '[data-task-capture-trigger]',
          )
        : null;
    const viewport = main.getBoundingClientRect();
    const bounds = row?.getBoundingClientRect();
    // A newly captured task can be at the far end of a long list.
    const visibleRow =
      bounds && bounds.top >= viewport.top && bounds.bottom <= viewport.bottom
        ? row
        : null;
    (visibleRow ?? captureButton ?? main).focus({ preventScroll: true });
  }, [composerKey, listKey]);
  const selectedTask = visibleTasks.find(
    (task) => task.id === selection?.taskId,
  );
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
  const deleteTarget =
    composerKey && !activeSelection?.inComposer ? null : activeSelection;
  const deleteTaskId = deleteTarget?.taskId ?? editedTask?.id;
  const deleteSubtaskId = deleteTarget?.subtaskId;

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
    // Checking a task is independent of selecting a target for the action bar.
    if (target.closest('.task-check')) return;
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

  function requestPermanentDelete(
    target: TaskPurge,
    label: string,
    trigger: HTMLElement,
  ) {
    if (trash.busy || purgeRequest) return;
    purgeTrigger.current = trigger;
    setPurgeRequest({ target, label, routeKey });
  }

  function requestTrashDelete(item: TrashItem, trigger: HTMLElement) {
    requestPermanentDelete(
      { source: 'trash', id: item.task.id, deletedAt: item.deletedAt },
      `“${item.task.title}”`,
      trigger,
    );
  }

  function requestFocusedDelete(focused: HTMLElement) {
    const trashId =
      focused.closest<HTMLElement>('[data-trash-task]')?.dataset.trashTask;
    if (inTrash) {
      const item = trash.items.find(({ task }) => task.id === trashId);
      if (!item) return false;
      requestTrashDelete(item, focused);
      return true;
    }
    const target = focused.closest('[data-task-delete-trigger]')
      ? deleteTarget
      : selectionFrom(focused);
    if (!target?.taskId || target.inComposer) return false;
    const parent = tasks.find(({ id }) => id === target.taskId);
    const task = target.subtaskId
      ? parent?.subtasks.find(({ id }) => id === target.subtaskId)
      : parent;
    if (!task) return false;
    requestPermanentDelete(
      { source: 'workspace', ids: [task.id] },
      `“${task.title}”`,
      focused,
    );
    return true;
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

    const activeElement = document.activeElement;
    const restoreFocus = () =>
      requestAnimationFrame(() => {
        if (
          document.activeElement !== activeElement &&
          document.activeElement !== document.body
        )
          return;
        document
          .querySelector<HTMLElement>('.workspace-content h1')
          ?.focus({ preventScroll: true });
      });
    const deletingComposer = taskId
      ? editedTask?.id === taskId
      : creating && (!target || target.inComposer);
    if (deletingComposer) {
      const composer = composerRef.current;
      if (!composer) return false;
      setSelection(null);
      void composer.deleteTask().then(async (removed) => {
        if (!removed) return;
        await closeComposer(taskId, !taskId);
        if (taskId) restoreFocus();
      });
      return true;
    }

    const task = useStore.getState().tasks.find((item) => item.id === taskId);
    if (!task) return false;
    setSelection(null);
    void removeTaskWithUndo(task).then(restoreFocus);
    return true;
  }

  const deleteLabel = deleteSubtaskId
    ? 'Delete subtask'
    : creating
      ? 'Delete draft'
      : 'Delete task';
  const deleteAction =
    creating || deleteTaskId || deleteSubtaskId ? (
      <Button
        key="delete-task"
        type="button"
        variant="ghost"
        className="h-7.5 w-full text-foreground hover:bg-sidebar-accent hover:text-destructive-foreground desktop:h-8"
        aria-label={deleteLabel}
        data-task-delete-trigger
        onClick={() => deleteSelection(deleteTarget)}
      >
        <Trash2 className="size-4.5" />
        <span>Delete</span>
      </Button>
    ) : undefined;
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
      const trigger = moveTrigger.current?.isConnected
        ? moveTrigger.current
        : moveButtonRef.current;
      trigger?.focus({ preventScroll: true });
    },
  };
  function openTrashMove(item: TrashItem, anchor: HTMLElement) {
    trashMoveTrigger.current = anchor;
    setSelectedTrashId(item.task.id);
    setMoveFromTrash(item);
  }
  const moveAction = (inTrash ? selectedTrash : composerKey) ? (
    <Button
      ref={moveButtonRef}
      type="button"
      variant="ghost"
      className="h-7.5 w-full text-foreground hover:bg-sidebar-accent desktop:h-8"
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
      {!mobile && <span>Move</span>}
    </Button>
  ) : undefined;
  const inlineEditor = editedTask
    ? {
        id: editedTask.id,
        element: (
          <TaskComposer
            key={editedTask.id}
            taskId={editedTask.id}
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
    dropHint,
    dropFeedback,
    sensors,
    collisionDetection,
    updateDropFeedback,
    cancelDrop,
    handleDragStart,
    clearDrag,
  } = useTaskDrag(view);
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
      if (event.ctrlKey || event.metaKey) return false;
      if (event.key === 'Delete') {
        if (
          !event.repeat &&
          event.shiftKey &&
          bulk.ids.size &&
          event.target instanceof HTMLElement
        ) {
          requestPermanentDelete(
            { source: 'workspace', ids: [...bulk.ids] },
            bulk.ids.size === 1
              ? 'the selected task'
              : `the ${bulk.ids.size} selected tasks`,
            event.target,
          );
        } else if (!event.repeat && !event.shiftKey) {
          selectedActions.remove();
        }
        return true;
      }
      if (event.shiftKey) return false;
      if (event.key === 'Escape') {
        finishTaskSelection();
        return true;
      }
      return false;
    },
    onDelete: (focused, permanent) =>
      permanent
        ? requestFocusedDelete(focused)
        : deleteSelection(
            focused.closest('[data-task-delete-trigger]')
              ? deleteTarget
              : selectionFrom(focused),
          ),
    openShortcuts,
  });
  const pageOptionsProps = {
    copyTasks: canAddTask ? visibleTasks : undefined,
    mobile,
    onAddHeading:
      currentProject &&
      !activeEditor &&
      !creating &&
      !headingDraft &&
      headings.length < maxProjectHeadings
        ? (trigger: HTMLElement) =>
            setNewHeading({
              id: crypto.randomUUID(),
              projectId: currentProject.id,
              trigger,
            })
        : undefined,
    onSelectTasks:
      selectable && visibleTasks.length ? startTaskSelection : undefined,
  };
  const onDuplicate = editedTask
    ? () => void composerRef.current?.duplicate()
    : undefined;
  const showPageShortcuts = mobile || sidebarCollapsed || inArchive;
  const pageOptions = (canAddTask || showPageShortcuts) && (
    <WorkspacePageOptions
      {...pageOptionsProps}
      onDuplicate={mobile ? undefined : onDuplicate}
      onShortcuts={showPageShortcuts ? openShortcuts : undefined}
    />
  );
  function cancelHeading(restoreFocus: boolean) {
    setNewHeading(null);
    if (restoreFocus) headingDraft?.trigger.focus({ preventScroll: true });
  }
  async function saveHeading(id: string, name: string, draft: boolean) {
    const store = useStore.getState();
    const project = store.projects.find(
      (item) => item.id === currentProject?.id,
    );
    if (!project) return false;
    const current = project.headings ?? [];
    const exists = current.some((heading) => heading.id === id);
    if (!exists && !draft) return true;
    if (!exists && current.length >= maxProjectHeadings) return false;
    if (current.some((heading) => heading.id === id && heading.name === name))
      return true;
    const next = exists
      ? current.map((heading) =>
          heading.id === id ? { ...heading, name } : heading,
        )
      : [...current, { id, name }];
    const saved = await store.saveProject({ ...project, headings: next });
    if (saved && draft)
      setNewHeading((item) => (item?.id === id ? null : item));
    return saved;
  }
  async function deleteHeading(id: string) {
    const store = useStore.getState();
    const project = store.projects.find(
      (item) => item.id === currentProject?.id,
    );
    if (!project?.headings) return;
    const saved = await store.saveProject({
      ...project,
      headings: project.headings.filter((heading) => heading.id !== id),
    });
    if (saved && document.activeElement === document.body)
      scrollRef.current?.querySelector<HTMLElement>('h1 input, h1')?.focus();
  }
  function renderTaskRows(rows: Task[], logged = false) {
    return (
      <ProjectTaskList
        tasks={rows}
        completingIds={completingRows}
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
        draggable={!historyView && !logged}
        dropHint={dropHint}
        subtasksExpanded={subtasksExpanded}
        hideCompletedSubtasks={hideCompleted}
        hideDate={view === 'today' || view === 'upcoming'}
        hideTodayIndicator={view === 'today'}
        showCompletionDate={logged || view === 'logbook'}
        hideProject={Boolean(currentProject)}
      />
    );
  }
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={handleDragStart}
      onDragMove={updateDropFeedback}
      onDragOver={updateDropFeedback}
      cancelDrop={cancelDrop}
      onDragCancel={clearDrag}
      onDragEnd={clearDrag}
      accessibility={{
        screenReaderInstructions: {
          draggable:
            'Press Space to pick up a task. Use Up or Down to reorder, then press Space or Enter to drop. Press Escape to cancel.',
        },
        announcements: {
          onDragStart: ({ active }) =>
            `Picked up ${active.data.current?.title ?? 'task'}.`,
          onDragOver: () => undefined,
          onDragEnd: ({ active }) =>
            `Dropped ${active.data.current?.title ?? 'task'}.`,
          onDragCancel: () => 'Drag cancelled.',
        },
      }}
    >
      <div
        data-task-dragging={Boolean(draggingId) || undefined}
        className={`app-shell workspace-frame flex h-dvh overflow-hidden ${sidebarCollapsed || mobile ? '' : '[--workspace-rail-offset:var(--workspace-rail-width)]'}`}
      >
        <Button
          asChild
          className="fixed start-3 top-3 z-50 -translate-y-20 focus-visible:translate-y-0"
        >
          <a
            href="#workspace-content"
            onClick={(event) => {
              event.preventDefault();
              scrollRef.current?.focus({ preventScroll: true });
            }}
          >
            Skip to tasks
          </a>
        </Button>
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
        <div
          className={`main-shell ms-(--workspace-rail-offset) flex min-w-0 flex-1 flex-col workspace-surface-transition ${creating || editedTask ? 'bg-(--workspace-editing-background)' : 'bg-background'}`}
        >
          <main
            ref={scrollRef}
            id="workspace-content"
            tabIndex={-1}
            onFocusCapture={(event) => {
              const { currentTarget, target } = event;
              // The row's click opens the editor after pointer focus lands.
              if (
                selecting ||
                !currentTarget.contains(target) ||
                target.matches('[data-task-main]:not(:focus-visible)')
              )
                return;
              selectFrom(target);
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
            className="workspace-content mb-(--workspace-action-height) min-h-0 flex-1 overflow-y-auto overscroll-y-contain bg-inherit scroll-pt-(--workspace-compact-height) max-mobile:mb-(--workspace-mobile-navigation-height)"
          >
            <WorkspaceHeader
              scrollRef={scrollRef}
              pageOptions={pageOptions}
              mobile={mobile}
              currentProject={currentProject}
              projectHeading={
                (creatingProject || currentProject) && (
                  <ProjectHeading
                    key={
                      creatingProject
                        ? routeKey
                        : createdProject?.id === currentProject?.id
                          ? createdProject?.key
                          : currentProject?.id
                    }
                    project={currentProject}
                    onCreated={(id) => {
                      setCreatedProject({ id, key: routeKey });
                      void navigateTo(workspaceHref(`project:${id}`), {
                        replace: true,
                      });
                    }}
                    onDelete={(trigger) => {
                      projectDeleteTrigger.current = trigger;
                      if (currentProject) setDeleteProject(currentProject);
                    }}
                  />
                )
              }
              title={creatingProject ? 'New project' : title}
              selectionAction={
                selecting && (
                  <div className="flex items-center gap-1.5 sm:gap-2.5">
                    <output className="whitespace-nowrap text-xs font-medium tabular-nums text-muted-foreground sm:text-sm">
                      {bulk.ids.size} selected
                    </output>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="max-mobile:h-10"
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
                  projects.some((project) => project.archived) ? (
                    'Archived projects stay out of active task lists.'
                  ) : null
                ) : completedToday > 0 ? (
                  <Link
                    to={workspaceHref('logbook')}
                    className="rounded-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:text-foreground focus-visible:underline focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    {completedToday} done today
                  </Link>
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

            <div
              hidden={creatingProject}
              className={`workspace-column min-w-0 pb-8 max-mobile:pb-20 ${view === 'upcoming' ? 'space-y-7 sm:space-y-8' : 'space-y-5'}`}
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
                    onDelete={requestTrashDelete}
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
                <div
                  data-new-task
                  data-composer-enter={capture.animate || undefined}
                >
                  <TaskComposer
                    key={capture.id}
                    taskId={capture.id}
                    ref={composerRef}
                    selectedSubtaskId={
                      activeSelection?.inComposer ? deleteSubtaskId : undefined
                    }
                    projectId={currentProject?.id}
                    defaultDate={taskDefaultDate}
                    defaultUndatedList={
                      view === 'inbox'
                        ? 'someday'
                        : view === 'anytime'
                          ? 'anytime'
                          : null
                    }
                    alignWithTaskRows={view === 'upcoming'}
                    projectMove={projectMove}
                    onProjectOpen={(id) => navigate(`project:${id}`)}
                    onClose={(restoreFocus) =>
                      closeComposer(undefined, restoreFocus)
                    }
                  />
                </div>
              )}
              {currentProject ? (
                <div className="space-y-5">
                  {Boolean(projectRows.get(null)?.length) &&
                    renderTaskRows(projectRows.get(null)!)}
                  {[
                    ...headings,
                    ...(headingDraft &&
                    !headings.some(({ id }) => id === headingDraft.id)
                      ? [{ id: headingDraft.id, name: '' }]
                      : []),
                  ].map((heading) => (
                    <ProjectTaskSection
                      key={heading.id}
                      projectId={currentProject.id}
                      heading={heading}
                      draft={!heading.name}
                      disabled={selecting || Boolean(composerKey)}
                      onRename={(name, allowCreate) =>
                        saveHeading(heading.id, name, allowCreate)
                      }
                      onCancel={cancelHeading}
                      onDelete={() => void deleteHeading(heading.id)}
                    >
                      {renderTaskRows(projectRows.get(heading.id) ?? [])}
                    </ProjectTaskSection>
                  ))}
                </div>
              ) : (
                [...groups].map(([group, rows]) => {
                  const contents = renderTaskRows(rows);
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
                })
              )}
              {projectLog.length > 0 && (
                <section aria-label="Project history" className="mt-5">
                  <button
                    ref={loggedItemsTrigger}
                    type="button"
                    className="min-h-9 cursor-pointer px-2 text-sm text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring max-mobile:min-h-11"
                    aria-expanded={showProjectLog}
                    aria-controls="project-logged-items"
                    onClick={() =>
                      setLoggedItemsRoute(showProjectLog ? null : routeKey)
                    }
                  >
                    {`${showProjectLog ? 'Hide' : 'Show'} ${projectLog.length} logged ${projectLog.length === 1 ? 'item' : 'items'}`}
                  </button>
                  <div id="project-logged-items" hidden={!showProjectLog}>
                    {showProjectLog && renderTaskRows(projectLog, true)}
                  </div>
                </section>
              )}
              {!inArchive &&
                projectLog.length === 0 &&
                headings.length === 0 &&
                !headingDraft &&
                (inTrash
                  ? !trash.items.length
                  : !filtered.length && !creating) && (
                  <div className="flex justify-center pt-12 text-foreground sm:pt-14">
                    <EmptyIcon
                      aria-hidden="true"
                      className={`size-20 opacity-10 ${view === 'today' ? 'text-(--task-list-today-icon)' : ''}`}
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
            <SelectedTaskActionBar
              selection={selectedActions}
              onExit={finishTaskSelection}
            />
          ) : mobile ? (
            <MobileNavigation
              onAdd={canAddTask ? addTask : undefined}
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
              onNavigate={navigate}
            />
          ) : (
            <WorkspaceActionBar
              onAdd={canAddTask ? addTask : undefined}
              editing={Boolean(composerKey)}
              moveAction={moveAction}
              deleteAction={deleteAction}
            >
              {pageOptions}
            </WorkspaceActionBar>
          )}
        </div>
        <ConfirmDialog
          open={deleteProject !== null}
          onOpenChange={(v) => !v && !deletingProject && setDeleteProject(null)}
          title="Delete this project?"
          description={`Tasks in ${deleteProject?.name || 'this project'} will still be available in All tasks.`}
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
          open={Boolean(purgeRequest)}
          onOpenChange={(open) => !open && !trash.busy && setPurgeRequest(null)}
          title="Delete permanently?"
          description={`Permanently delete ${purgeRequest?.label ?? 'the selected tasks'}, including any subtasks and attachments. This cannot be undone.`}
          cancelLabel="Keep"
          confirmLabel="Delete permanently"
          busy={trash.busy}
          onRestoreFocus={() => {
            const trigger = purgeTrigger.current;
            purgeTrigger.current = null;
            (trigger?.isConnected
              ? trigger
              : scrollRef.current?.querySelector('h1')
            )?.focus({
              preventScroll: true,
            });
          }}
          onConfirm={async () => {
            if (!purgeRequest || trash.busy) return;
            const { target } = purgeRequest;
            if (await trash.change({ kind: 'purge', target })) {
              setPurgeRequest(null);
              setSelection(null);
              if (target.source === 'trash') setSelectedTrashId(undefined);
              else clearBulk();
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
      <TaskDragOverlay />
      <output className="sr-only" aria-live="polite" aria-atomic="true">
        {dropFeedback}
      </output>
    </DndContext>
  );
}
