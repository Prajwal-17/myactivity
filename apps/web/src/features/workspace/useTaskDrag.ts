import { taskDropPlacement } from './drop-placement';
import type { DragStartEvent } from '@dnd-kit/core';
import { dateLabel } from '@myactivity/shared/domain/dates';
import type { Task } from '@myactivity/shared/domain';
import {
  moveToUndatedList,
  undatedTaskList,
} from '@myactivity/shared/domain/task-lists';
import {
  moveTaskHierarchy,
  type HierarchySource,
  type HierarchyTarget,
} from '@myactivity/shared/domain/task-hierarchy';
import { useStore } from '@/src/store';
import { useShallow } from 'zustand/react/shallow';
import {
  KeyboardCode,
  KeyboardSensor,
  MouseSensor,
  pointerWithin,
  TouchSensor,
  useSensor,
  useSensors,
  type Active,
  type CollisionDetection,
  type DroppableContainer,
  type DragEndEvent,
  type DragMoveEvent,
  type KeyboardCoordinateGetter,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

import type { WorkspaceView } from './routes';
const mouseSensorOptions = { activationConstraint: { distance: 6 } };
const touchSensorOptions = {
  activationConstraint: { delay: 250, tolerance: 8 },
};

function isCurrentDestination(task: Task, projectId: string | null) {
  return (
    task.projectId === projectId &&
    (projectId !== null || (!task.date && undatedTaskList(task) === 'someday'))
  );
}

function keyboardPeer(container: DroppableContainer, active: Active) {
  const row = container.data.current;
  const source = active.data.current;
  return (
    row?.kind === source?.kind &&
    (row?.kind === 'task' ||
      (row?.kind === 'subtask' && row.taskId === source?.taskId))
  );
}

const keyboardCoordinates: KeyboardCoordinateGetter = (event, { context }) => {
  const direction =
    event.code === KeyboardCode.Down
      ? 1
      : event.code === KeyboardCode.Up
        ? -1
        : 0;
  const { active, over, droppableContainers, droppableRects } = context;
  if (!direction || !active) return;
  event.preventDefault();
  const rows = droppableContainers
    .getEnabled()
    .flatMap((row) => {
      const rect = droppableRects.get(row.id);
      return rect && keyboardPeer(row, active) ? [{ id: row.id, rect }] : [];
    })
    .sort((a, b) => a.rect.top - b.rect.top);
  const index = rows.findIndex((row) => row.id === (over?.id ?? active.id));
  if (index === -1) return;
  const rect = rows[index + direction]?.rect;
  if (rect) return { x: rect.left, y: rect.top };
};

const keyboardSensorOptions = {
  coordinateGetter: keyboardCoordinates,
  scrollBehavior: 'auto' as const,
  keyboardCodes: {
    start: [KeyboardCode.Space],
    cancel: [KeyboardCode.Esc],
    end: [KeyboardCode.Space, KeyboardCode.Enter],
  },
};

export function useTaskDrag(view: WorkspaceView) {
  const { tasks, projects, commit, updateTask } = useStore(
    useShallow((state) => ({
      tasks: state.tasks,
      projects: state.projects,
      commit: state.commit,
      updateTask: state.updateTask,
    })),
  );
  const [draggingId, setDraggingId] = useState<string | null>(null);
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
    if (!args.pointerCoordinates) {
      // Align to the candidate's top edge even when an expanded row is taller than its preview.
      let nearest: UniqueIdentifier | undefined;
      let distance = Infinity;
      for (const container of args.droppableContainers) {
        const rect = args.droppableRects.get(container.id);
        if (!rect || !keyboardPeer(container, args.active)) continue;
        const offset = Math.abs(rect.top - args.collisionRect.top);
        if (offset < distance) {
          nearest = container.id;
          distance = offset;
        }
      }
      return nearest === undefined ? [] : [{ id: nearest }];
    }
    const source = args.active.data.current;
    const containers = new Map(
      args.droppableContainers.map((container) => [
        container.id,
        container.data.current,
      ]),
    );
    const hits = pointerWithin(args);
    for (const kind of ['subtask', 'task', 'heading', 'project', 'date']) {
      const preferred = hits.find(
        ({ id }) => containers.get(id)?.kind === kind,
      );
      if (!preferred) continue;
      if (source?.kind === 'task' && kind === 'subtask') continue;
      const target = containers.get(preferred.id);
      if (
        preferred.id === args.active.id ||
        (source?.kind === 'task' && target?.taskId === args.active.id) ||
        (source?.kind === 'subtask' &&
          (kind === 'heading' || kind === 'project' || kind === 'date'))
      )
        return [];
      if (kind === 'project' || kind === 'date') {
        const task = tasks.find((item) => item.id === args.active.id);
        if (!task || (kind === 'date' && task.date === target?.date)) return [];
        if (kind === 'project' && isCurrentDestination(task, target?.projectId))
          return [];
      }
      if (kind === 'heading') {
        const task = tasks.find((item) => item.id === args.active.id);
        if (
          !task ||
          task.projectId !== target?.projectId ||
          task.headingId === target?.headingId
        )
          return [];
      }
      return [preferred];
    }
    return [];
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
    if (
      !over ||
      over.id === event.active.id ||
      (kind !== 'task' && kind !== 'subtask')
    )
      return null;
    const keyboard = event.activatorEvent instanceof KeyboardEvent;
    const point = keyboard ? null : dragPoint(event);
    const edge = event.delta.y < 0 ? 'before' : 'after';
    const taskId =
      kind === 'task' ? String(over.id) : String(over.data.current?.taskId);
    const orderedByDifferentDates =
      view === 'today' &&
      event.active.data.current?.kind === 'task' &&
      tasks.find((task) => task.id === String(event.active.id))?.date !==
        tasks.find((task) => task.id === taskId)?.date;
    if (kind === 'subtask') {
      const rect = over.rect;
      const side = point
        ? point.y < rect.top + rect.height / 2
          ? 'before'
          : 'after'
        : edge;
      return {
        kind: 'subtask',
        taskId,
        subtaskId: String(over.data.current?.subtaskId),
        placement: point && point.x < rect.left + 30 ? `${side}-parent` : side,
      };
    }
    if (keyboard)
      return orderedByDifferentDates
        ? null
        : { kind: 'task', taskId, placement: edge };
    const row = document.querySelector<HTMLElement>(
      `[data-task-id="${CSS.escape(taskId)}"] > .task-row`,
    );
    const rowRect = row?.getBoundingClientRect() ?? over.rect;
    const heading = row
      ?.querySelector<HTMLElement>('.task-heading')
      ?.getBoundingClientRect();
    // Expanded children are not part of the parent title's drop zone.
    const rect = {
      left: over.rect.left,
      top: over.rect.top,
      width: over.rect.width,
      height: heading
        ? Math.min(
            rowRect.height,
            Math.max(44, heading.bottom - rowRect.top + 8),
          )
        : rowRect.height,
    };
    const placement = taskDropPlacement(
      point,
      rect,
      event.active.data.current?.kind === 'subtask',
    );
    if (orderedByDifferentDates && placement !== 'inside') return null;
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
    if (
      !placement &&
      view === 'today' &&
      event.active.data.current?.kind === 'task' &&
      kind === 'task' &&
      sourceTask?.date !==
        tasks.find((task) => task.id === String(over.id))?.date
    )
      return 'Tasks are ordered by date';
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
      return `${direction} ${target.title}`;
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
    if (kind === 'date')
      return `Move to ${dateLabel(String(over.data.current?.date))}`;
    if (kind === 'heading') return `Move to ${over.data.current?.title}`;
    if (kind === 'project') {
      const projectId = over.data.current?.projectId as string | null;
      return `Move to ${projects.find((project) => project.id === projectId)?.name || 'Someday'}`;
    }
    return null;
  }
  function updateDropFeedback(event: DragMoveEvent | DragEndEvent) {
    const placement = placementFor(event);
    setDropHint((current) =>
      current?.kind === placement?.kind &&
      current?.taskId === placement?.taskId &&
      current?.placement === placement?.placement &&
      (current?.kind !== 'subtask' ||
        (placement?.kind === 'subtask' &&
          current.subtaskId === placement.subtaskId))
        ? current
        : placement,
    );
    setDropFeedback(feedbackFor(event, placement));
  }
  // Wait for the local write so the overlay settles on the row's committed position.
  async function cancelDrop(event: DragEndEvent): Promise<boolean> {
    const { active, over } = event;
    if (!over || active.id === over.id) return true;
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
      const next = moveTaskHierarchy(tasks, source, placement);
      if (!next) {
        toast.error(
          'This task cannot be placed here. Check that the target has room for its subtasks.',
        );
        return true;
      }
      const moved = await commit(
        { projects, tasks: next },
        source.kind === 'subtask' ? source.subtaskId : source.taskId,
      );

      return !moved;
    }
    const dragged = tasks.find((t) => t.id === String(active.id));
    const target = tasks.find((t) => t.id === String(over.id));
    if (dragged && target && placement?.kind === 'task') {
      const scheduled = tasks.map((task) =>
        task.id === dragged.id
          ? {
              ...task,
              date: view === 'upcoming' ? target.date : task.date,
              ...(view === `project:${task.projectId}` &&
                target.projectId === task.projectId && {
                  headingId: target.headingId ?? null,
                }),
            }
          : task,
      );
      const next = moveTaskHierarchy(
        scheduled,
        { kind: 'task', taskId: dragged.id },
        placement,
      );
      return !next || !(await commit({ projects, tasks: next }, dragged.id));
    }
    if (dragged && over.data.current?.kind === 'heading') {
      const { projectId, headingId } = over.data.current;
      if (dragged.projectId !== projectId || dragged.headingId === headingId)
        return true;
      return !(await updateTask(dragged.id, { headingId: String(headingId) }));
    }
    if (view === 'upcoming' && dragged && over.data.current?.kind === 'date') {
      const date = over.data.current.date as string | undefined;
      return (
        !date ||
        date === dragged.date ||
        !(await updateTask(dragged.id, { date }))
      );
    }
    if (over.data.current?.kind === 'project') {
      const projectId = over.data.current.projectId as string | null;
      if (!dragged || isCurrentDestination(dragged, projectId)) return true;
      const moved = await updateTask(
        dragged.id,
        projectId === null
          ? moveToUndatedList('someday')
          : { projectId, undatedList: null },
      );

      return !moved;
    }
    return true;
  }

  function handleDragStart({ active }: DragStartEvent) {
    if (active.data.current?.kind) dragPointer.current = null;
    setDraggingId(String(active.id));
  }
  function clearDrag() {
    setDraggingId(null);
    setDropHint(null);
    setDropFeedback(null);
  }
  return {
    draggingId,
    dropHint,
    dropFeedback,
    sensors,
    collisionDetection,
    updateDropFeedback,
    cancelDrop,
    handleDragStart,
    clearDrag,
  };
}
