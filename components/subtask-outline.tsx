'use client';
import { useSelection } from './task-selection';
import { useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { haptic } from '@/lib/haptics';
import { createPortal } from 'react-dom';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  pointerWithin,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragMoveEvent,
  type DragEndEvent,
  type KeyboardCoordinateGetter,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CheckboxMark } from './ui/checkbox';
import { cn } from '@/lib/utils';
import { TaskRow, TaskInput, DropGuide } from './task-list';
import { descendants, type Task, type TaskPatch } from '@/lib/tasks';
import {
  outlineRows,
  selectionRoots,
  selectionSubtree,
  groupPositions,
  projectDrop,
  type DropPlan,
} from '@/lib/task-tree';

export function SubtaskOutline({
  tasks,
  parent,
  toggle,
  open,
  remove,
  patch,
  batch,
  add,
  paste,
}: {
  tasks: Task[];
  parent: Task;
  toggle: (task: Task) => void;
  open: (id: string) => void;
  remove: (id: string) => void;
  patch: (id: string, patch: TaskPatch) => void;
  batch: <T>(action: () => T) => T;
  add: (title: string) => void;
  paste: (text: string) => boolean;
}) {
  // Scope the projection to this editor's descendants. A root drop stays a child of the open task.
  const scoped = descendants(tasks, parent.id)
    .filter((t) => t.id !== parent.id)
    .map((t) => (t.parentId === parent.id ? { ...t, parentId: null } : t));
  const rows = outlineRows(scoped);
  const selection = useSelection();
  const reducedMotion = useReducedMotion();
  const [active, setActive] = useState<string | null>(null),
    [plan, setPlan] = useState<DropPlan | null>(null);
  const roots = selectionRoots(
    scoped,
    active ? (selection?.ids.includes(active) ? selection.ids : [active]) : [],
  );
  const excluded = selectionSubtree(
    scoped,
    roots.map((t) => t.id),
  );
  const indent = () => (window.innerWidth <= 700 ? 20 : 24);
  const coordinates: KeyboardCoordinateGetter = (event, args) => {
    if (event.code === 'ArrowRight' || event.code === 'ArrowLeft') {
      event.preventDefault();
      return {
        ...args.currentCoordinates,
        x:
          args.currentCoordinates.x +
          (event.code === 'ArrowRight' ? indent() : -indent()),
      };
    }
    const next = sortableKeyboardCoordinates(event, args);
    return next ? { ...next, x: args.currentCoordinates.x } : undefined;
  };
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 200, tolerance: 6 },
    }),
    useSensor(KeyboardSensor, { coordinateGetter: coordinates }),
  );
  const collisionDetection: CollisionDetection = (args) => {
    const valid = args.droppableContainers.filter(
      (c) => !excluded.has(String(c.id)),
    );
    if (args.pointerCoordinates)
      return pointerWithin({ ...args, droppableContainers: valid });
    return closestCenter({
      ...args,
      droppableContainers: args.droppableContainers.filter(
        (c) => !excluded.has(String(c.id)) || c.id === active,
      ),
    });
  };
  function projection(event: DragMoveEvent | DragEndEvent) {
    if (!event.over) return null;
    const activator = event.activatorEvent;
    const start =
      'clientY' in activator
        ? Number(activator.clientY)
        : 'touches' in activator
          ? (activator as TouchEvent).touches[0]?.clientY
          : undefined;
    const rect = event.active.rect.current.translated;
    const y =
      start !== undefined
        ? start + event.delta.y
        : rect
          ? rect.top + rect.height / 2
          : 0;
    const after =
      activator.type === 'keydown'
        ? rows.findIndex((r) => r.task.id === event.over!.id) >
          rows.findIndex((r) => r.task.id === event.active.id)
        : y >= event.over.rect.top + event.over.rect.height / 2;
    return projectDrop(
      scoped,
      roots.find((t) =>
        descendants(scoped, t.id).some((child) => child.id === event.active.id),
      )?.id || String(event.active.id),
      String(event.over.id),
      after,
      event.delta.x,
      indent(),
      excluded,
    );
  }
  function finish(event: DragEndEvent) {
    const next = projection(event);
    if (next) {
      haptic();
      batch(() => {
        for (const { task, position } of groupPositions(scoped, roots, next))
          patch(task.id, { parentId: next.parentId ?? parent.id, position });
      });
    }
    setActive(null);
    setPlan(null);
  }
  return (
    <div
      data-dragging={Boolean(active)}
      className="drawer-subtasks ml-6 mt-3 min-w-0 max-[700px]:ml-5"
    >
      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        onDragStart={(e) => {
          haptic();
          if (!selection?.ids.includes(String(e.active.id))) selection?.clear();
          setActive(String(e.active.id));
        }}
        onDragMove={(e) => setPlan(projection(e))}
        onDragOver={(e) => setPlan(projection(e))}
        onDragEnd={finish}
        onDragCancel={() => {
          setActive(null);
          setPlan(null);
        }}
        accessibility={{
          screenReaderInstructions: {
            draggable:
              'Press Space to move a subtask. Use up and down to reorder, left and right to change nesting. Press Space to drop or Escape to cancel.',
          },
        }}
      >
        <SortableContext
          items={rows.map((r) => r.task.id)}
          strategy={verticalListSortingStrategy}
        >
          {rows.map(({ task, depth }, index) => (
            <div
              key={task.id}
              className={cn(
                'relative',
                depth === 0 && index > 0 && rows[index - 1].depth > 0 && 'mt-2',
              )}
            >
              {plan?.beforeId === task.id && (
                <DropGuide plan={plan} rootLabel="Subtask" />
              )}
              <TaskRow
                task={task}
                depth={depth}
                toggle={toggle}
                open={open}
                ghost={excluded.has(task.id)}
                onDelete={remove}
                hasChildren={tasks.some((t) => t.parentId === task.id)}
              />
            </div>
          ))}
        </SortableContext>
        <div className="relative">
          {plan && !plan.beforeId && (
            <DropGuide plan={plan} rootLabel="Subtask" />
          )}
          <TaskInput
            label="New subtask"
            placeholder="Add a subtask…"
            onAdd={add}
            onPasteTasks={paste}
          />
        </div>
        {createPortal(
          <DragOverlay
            zIndex={100}
            dropAnimation={
              reducedMotion ? null : { duration: 140, easing: 'ease-out' }
            }
          >
            {active && (
              <div className="flex items-start gap-2 max-w-100 rounded-sm bg-popover px-3 py-2 text-[15px] leading-[22px] text-foreground shadow-xl whitespace-pre-wrap wrap-anywhere">
                <CheckboxMark
                  checked={Boolean(
                    tasks.find((t) => t.id === active)?.completedAt,
                  )}
                />
                {tasks.find((t) => t.id === active)?.title}
                {excluded.size > 1 && (
                  <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                    {excluded.size} tasks
                  </span>
                )}
              </div>
            )}
          </DragOverlay>,
          document.body,
        )}
      </DndContext>
    </div>
  );
}
