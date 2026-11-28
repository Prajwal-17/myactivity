import { formatDisplayTime } from '@/src/lib/display-time';
import { taskDropPlacement } from './drop-placement';
import type { DragStartEvent } from '@dnd-kit/core';
import { completionTimestamp } from '@myactivity/shared/domain/completion';
import { dateLabel } from '@myactivity/shared/domain/dates';
import {
  moveTaskHierarchy,
  type HierarchySource,
  type HierarchyTarget,
} from '@myactivity/shared/domain/task-hierarchy';
import { useStore } from '@/src/store';
import { useShallow } from 'zustand/react/shallow';
import { type Task } from '@myactivity/shared/domain';
import {
  closestCenter,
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
import { addMinutes } from '@/src/lib/end-time';
import { keyFromMinutes } from '@/src/features/calendar/time-grid';
import {
  allDayDroppableId,
  resolveGridDrop,
} from '@/src/features/calendar/useGridDrag';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

import type { View } from '@myactivity/shared/domain';
const mouseSensorOptions = { activationConstraint: { distance: 6 } };
const touchSensorOptions = {
  activationConstraint: { delay: 250, tolerance: 8 },
};
const keyboardSensorOptions = {
  coordinateGetter: sortableKeyboardCoordinates,
  keyboardCodes: {
    start: [KeyboardCode.Space],
    cancel: [KeyboardCode.Esc],
    end: [KeyboardCode.Space, KeyboardCode.Enter],
  },
};

/** Drop kinds that schedule a task rather than reorder it (plans/03 §8). */
const schedulingKinds = [
  'time-grid',
  'all-day',
  'week-column',
  'date',
] as const;
type SchedulingKind = (typeof schedulingKinds)[number];
const isSchedulingKind = (kind: unknown): kind is SchedulingKind =>
  schedulingKinds.includes(kind as SchedulingKind);

export function useTaskDrag({
  view,
  layout,
  showBoard,
  groupingActive,
  filtered,
  inView,
}: {
  view: View;
  layout: 'list' | 'board';
  showBoard: boolean;
  groupingActive: boolean;
  filtered: Task[];
  inView: (task: Task) => boolean;
}) {
  const { tasks, projects, commit, updateTask, reorderTasks } = useStore(
    useShallow((state) => ({
      tasks: state.tasks,
      projects: state.projects,
      commit: state.commit,
      updateTask: state.updateTask,
      reorderTasks: state.reorderTasks,
    })),
  );
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [draggingTitle, setDraggingTitle] = useState<string | null>(null);
  const [draggingWidth, setDraggingWidth] = useState<number | null>(null);
  const [draggingPreview, setDraggingPreview] = useState<HTMLElement | null>(
    null,
  );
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
    useSensor(MouseSensor, mouseSensorOptions),
    useSensor(TouchSensor, touchSensorOptions),
    useSensor(KeyboardSensor, keyboardSensorOptions),
  );
  const collisionDetection: CollisionDetection = (args) => {
    const droppableContainers = args.droppableContainers.filter(
      (container) => container.id !== args.active.id,
    );
    if (args.pointerCoordinates) {
      // Sticky all-day rows move independently of the grid while it scrolls.
      // Resolve their visible position from the DOM rather than stale drag rects.
      const allDayRow = document
        .elementsFromPoint(args.pointerCoordinates.x, args.pointerCoordinates.y)
        .map((element) => element.closest<HTMLElement>('[data-all-day-date]'))
        .find(Boolean);
      const allDayDate = allDayRow?.dataset.allDayDate;
      if (allDayDate) {
        const id = allDayDroppableId(allDayDate);
        if (droppableContainers.some((container) => container.id === id))
          return [{ id }];
      }
      const hits = pointerWithin({
        ...args,
        droppableContainers,
      });
      const kinds = [
        'subtask',
        'task',
        'all-day',
        'time-grid',
        'week-column',
        'project',
        'board',
        'date',
      ];
      for (const kind of kinds) {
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
          c.data.current?.kind === 'date' ||
          c.data.current?.kind === 'week-column' ||
          c.data.current?.kind === 'all-day' ||
          c.data.current?.kind === 'time-grid',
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
    if (kind === 'task' && event.active.data.current?.columnDate) {
      return {
        kind: 'task',
        taskId: String(over!.id),
        placement:
          point && point.y < over!.rect.top + over!.rect.height / 2
            ? 'before'
            : 'after',
      };
    }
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
    const rowRect = row?.getBoundingClientRect() ?? over!.rect;
    const heading = row
      ?.querySelector<HTMLElement>('.task-heading')
      ?.getBoundingClientRect();
    // Expanded children are not part of the parent title's drop zone.
    const rect = {
      left: over!.rect.left,
      top: over!.rect.top,
      width: over!.rect.width,
      height: heading
        ? Math.max(44, heading.bottom - rowRect.top + 8)
        : rowRect.height,
    };
    let placement = taskDropPlacement(point, rect);
    // Week card columns never nest: a body drop degrades to before/after so
    // the card stays a top-level row (plans/03 §2.5).
    if (event.active.data.current?.columnDate && placement === 'inside')
      placement =
        point && point.y < rect.top + rect.height / 2 ? 'before' : 'after';
    return { kind: 'task', taskId, placement };
  }
  function feedbackFor(
    event: DragMoveEvent | DragEndEvent,
    placement: HierarchyTarget | null,
  ) {
    const over = event.over;
    if (!over) return null;
    const kind = over.data.current?.kind;
    if (
      kind === 'task' &&
      event.active.data.current?.columnDate &&
      over.data.current?.columnDate &&
      event.active.data.current.columnDate !== over.data.current.columnDate
    )
      return `Move to ${dateLabel(String(over.data.current.columnDate))}`;
    if (placement?.kind === 'task') {
      const target = tasks.find((task) => task.id === placement.taskId);
      if (!target) return null;
      if (placement.placement === 'inside')
        return `Add as a subtask of ${target.title}`;
      const direction = placement.placement === 'before' ? 'Before' : 'After';
      const inBoard = view.startsWith('project:') ? layout === 'board' : false;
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
    if (kind === 'week-column')
      return `Move to ${dateLabel(String(over.data.current?.date))}`;
    if (kind === 'all-day')
      return `Move to ${dateLabel(String(over.data.current?.date))} (all day)`;
    if (kind === 'time-grid') {
      const drop = resolveGridDrop(
        over.data.current as never,
        over.rect,
        dragPoint(event)?.y ?? 0,
      );
      if (!drop)
        return `Schedule on ${dateLabel(String(over.data.current?.date))}`;
      return `Schedule ${formatDisplayTime(keyFromMinutes(drop.minutes))} on ${dateLabel(drop.date)}`;
    }
    if (kind === 'project') {
      const projectId = over.data.current?.projectId as string | null;
      return `Move to ${projects.find((project) => project.id === projectId)?.name || 'Inbox'}`;
    }
    return null;
  }
  function updateDropFeedback(event: DragMoveEvent | DragEndEvent) {
    const placement = placementFor(event);
    setDropHint(placement);
    setDropFeedback(feedbackFor(event, placement));
  }
  async function handleDragEnd(event: DragEndEvent) {
    setDraggingId(null);
    setDraggingTitle(null);
    setDraggingWidth(null);
    setDraggingPreview(null);
    setDropHint(null);
    setDropFeedback(null);
    const { active, over } = event;
    if (!over) return;
    const draggedId =
      (active.data.current?.taskId as string | undefined) ?? String(active.id);
    const dragged = tasks.find((task) => task.id === draggedId);
    const overKind = over.data.current?.kind;

    // Schedule drops (plans/03 §2.3, §8): one commit each, inheriting the
    // outbox's optimistic rollback.
    if (isSchedulingKind(overKind)) {
      if (!dragged) return;
      if (overKind === 'time-grid') {
        const drop = resolveGridDrop(
          over.data.current as never,
          over.rect,
          dragPoint(event)?.y ?? 0,
        );
        if (!drop) return;
        const time = keyFromMinutes(drop.minutes);
        const endTime = addMinutes(time, 30);
        if (
          await updateTask(dragged.id, {
            date: drop.date,
            time,
            end_time: endTime,
          })
        )
          toast.success(
            `Scheduled for ${formatDisplayTime(time)} · ${dateLabel(drop.date)}`,
          );
        return;
      }
      if (overKind === 'all-day') {
        if (
          dragged.date === over.data.current?.date &&
          !dragged.time &&
          !dragged.end_time
        )
          return;
        if (
          await updateTask(dragged.id, {
            date: String(over.data.current?.date),
            time: null,
            end_time: null,
          })
        )
          toast.success(
            `Moved to ${dateLabel(String(over.data.current?.date))}`,
          );
        return;
      }
      if (overKind === 'week-column' || overKind === 'date') {
        const date = String(over.data.current?.date);
        if (dragged.date !== date && (await updateTask(dragged.id, { date })))
          toast.success(`Moved to ${dateLabel(date)}`);
        return;
      }
      return;
    }

    // Cross-column card moves in the week view keep the list rank: a date
    // change only, mirroring the old day-rail drops.
    const activeColumn = active.data.current?.columnDate as string | undefined;
    const overColumn = over.data.current?.columnDate as string | undefined;
    if (
      activeColumn &&
      overColumn &&
      activeColumn !== overColumn &&
      overKind === 'task' &&
      dragged
    ) {
      if (await updateTask(dragged.id, { date: overColumn }))
        toast.success(`Moved to ${dateLabel(overColumn)}`);
      return;
    }

    const source: HierarchySource | null =
      active.data.current?.kind === 'subtask'
        ? {
            kind: 'subtask',
            taskId: String(active.data.current.taskId),
            subtaskId: String(active.data.current.subtaskId),
          }
        : active.data.current?.kind === 'task'
          ? { kind: 'task', taskId: draggedId }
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
          await commit(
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
      if (next) await commit({ projects, tasks: next }, dragged.id);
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
        await updateTask(dragged.id, { projectId });
        return;
      }
    }
    if (boardStatus && dragged) {
      await updateTask(dragged.id, {
        done: boardStatus === 'done',
        completedAt: completionTimestamp(
          boardStatus === 'done',
          dragged.done,
          dragged.completedAt,
        ),
      });
      if (target && dragged.id !== target.id)
        await reorderTasks(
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
        (await updateTask(task.id, { projectId }))
      )
        toast.success(
          `Moved to ${projects.find((p) => p.id === projectId)?.name || 'Inbox'}`,
        );
    } else if (dragged && active.id !== over.id) {
      if (
        await reorderTasks(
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

  function handleDragStart({ active }: DragStartEvent) {
    if (active.data.current?.kind) dragPointer.current = null;
    setDraggingId(String(active.id));
    setDraggingTitle(String(active.data.current?.title || 'Task'));
    setDraggingWidth(active.rect.current.initial?.width ?? null);
    const id = CSS.escape(String(active.data.current?.subtaskId ?? active.id));
    const source = document.querySelector<HTMLElement>(
      `[data-week-card="${id}"], [data-task-id="${id}"], [data-subtask-id="${id}"], [data-all-day-chip="${id}"], [data-block-id="${id}"], [data-month-chip="${id}"]`,
    );
    if (source) {
      const preview = source.cloneNode(true) as HTMLElement;
      preview
        .querySelectorAll('[id]')
        .forEach((node) => node.removeAttribute('id'));
      preview.removeAttribute('id');
      preview.style.position = 'relative';
      preview.style.inset = 'auto';
      preview.style.width = '100%';
      preview.style.transform = 'none';
      preview.style.opacity = '1';
      preview.style.margin = '0';
      setDraggingPreview(preview);
    } else setDraggingPreview(null);
  }
  function handleDragCancel() {
    setDraggingId(null);
    setDraggingTitle(null);
    setDraggingWidth(null);
    setDraggingPreview(null);
    setDropHint(null);
    setDropFeedback(null);
  }
  return {
    draggingId,
    draggingTitle,
    draggingWidth,
    draggingPreview,
    dropHint,
    dropFeedback,
    sensors,
    collisionDetection,
    updateDropFeedback,
    handleDragEnd,
    handleDragStart,
    handleDragCancel,
  };
}
