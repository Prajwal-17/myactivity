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

export function useTaskDrag({
  view,
  layout,
  upcomingLayout,
  showBoard,
  groupingActive,
  hideCompleted,
  filtered,
  inView,
}: {
  view: View;
  layout: 'list' | 'board';
  upcomingLayout: 'list' | 'board';
  showBoard: boolean;
  groupingActive: boolean;
  hideCompleted: boolean;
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
    const placement = taskDropPlacement(point, rect);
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
        const date =
          view === 'upcoming'
            ? over.data.current?.date || target?.date
            : undefined;
        await updateTask(dragged.id, {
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
          await updateTask(dragged.id, { date });
        } else if (target && dragged.id !== target.id) {
          await reorderTasks(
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
          `Moved to ${projects.find((p) => p.id === projectId)?.name || 'Someday'}`,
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
  }
  function handleDragCancel() {
    setDraggingId(null);
    setDraggingTitle(null);
    setDraggingWidth(null);
    setDropHint(null);
    setDropFeedback(null);
  }
  return {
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
  };
}
