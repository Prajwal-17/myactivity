'use client';
import { OfflineStatus } from '@/components/offline-status';
import { DragPreview, TaskSection } from '@/components/task-list';
import {
  SelectionToolbar,
  TaskSelectionContext,
  useTaskSelection,
} from '@/components/task-selection';
import { useIsMobile } from '@/hooks/use-mobile';
import { usePlanner } from '@/hooks/use-planner';
import { haptic } from '@/lib/haptics';
import { materialize, readOffline, watchOffline } from '@/lib/offline';
import {
  groupPositions,
  outlineRows,
  projectDayDrop,
  selectionRoots,
  selectionSubtree,
  type DropPlan,
} from '@/lib/task-tree';
import {
  calendarDate,
  dateKey,
  descendants,
  monday,
  nextPosition,
  parseDate,
  type Task,
  type Attention,
} from '@/lib/tasks';
import { useUI } from '@/lib/ui-store';
import { cn } from '@/lib/utils';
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
  type DragEndEvent,
  type DragMoveEvent,
  type DragOverEvent,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { LoaderCircle } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

import { useScrollToToday } from '@/hooks/use-scroll-to-today';
import { usePlannerTools } from '@/hooks/use-planner-tools';
import { TaskDialog } from './task-dialog';
import { WeekHeader } from './week-header';
import { AttentionBoard } from './attention-board';
export function Planner({
  email,
  signOut,
}: {
  email: string;
  signOut: () => void;
}) {
  const { week, selected, setWeek, select } = useUI();
  const isMobile = useIsMobile();
  const planner = usePlanner(week),
    {
      tasks,
      create,
      paste: pasteOutline,
      patch,
      remove,
      loading,
      error,
    } = planner;
  const pasteTasks = useCallback(
    (
      text: string,
      parentId: string | null = null,
      targetWeek?: string,
      date: string | null = null,
    ) => {
      try {
        return pasteOutline(text, parentId, targetWeek, date).length > 0;
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : 'Could not paste tasks.',
        );
        return false;
      }
    },
    [pasteOutline],
  );
  const afterSave = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (planner.saving || error || !afterSave.current) return;
    const action = afterSave.current;
    afterSave.current = null;
    action();
  }, [planner.saving, error]);
  const [active, setActive] = useState<string | null>(null),
    [dropPlan, setDropPlan] = useState<DropPlan | null>(null),
    [optionsOpen, setOptionsOpen] = useState(false),
    [calendarOpen, setCalendarOpen] = useState(false),
    [drawerNotice, setDrawerNotice] = useState<{
      message: string;
      action: string;
    } | null>(null);
  const [hideCompleted, setHideCompleted] = useState(false);
  const [view, setView] = useState<'attention' | 'calendar'>('attention');
  const [imageTaskIds, setImageTaskIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    let alive = true;
    const refresh = () => {
      void readOffline()
        .then((state) => {
          if (alive)
            setImageTaskIds(
              new Set(materialize(state).images.map((i) => i.taskId)),
            );
        })
        .catch(() => {});
    };
    refresh();
    const unwatch = watchOffline(refresh);
    return () => {
      alive = false;
      unwatch();
    };
  }, []);
  const dates = Array.from({ length: 7 }, (_, i) => {
    const d = parseDate(week);
    d.setDate(d.getDate() + i);
    return dateKey(d);
  });
  const current = tasks.find((t) => t.id === selected),
    dragged = tasks.find((t) => t.id === active);
  const selectionOrder = current
    ? outlineRows(descendants(tasks, current.id), current.id).map(
        (r) => r.task.id,
      )
    : [
        ...dates.flatMap((date) =>
          outlineRows(
            tasks.filter(
              (t) => t.week === week && !t.parentId && t.assignedDate === date,
            ),
          ),
        ),
        ...outlineRows(
          tasks.filter((t) => t.week === 'someday' && !t.parentId),
        ),
      ].map((r) => r.task.id);
  const selection = useTaskSelection(
    selectionOrder,
    current ? `editor:${current.id}` : week,
    (ids) => {
      planner.batch(() =>
        selectionRoots(planner.tasksRef.current, ids).forEach((task) =>
          remove(task.id),
        ),
      );
    },
    planner.undo,
    !isMobile,
  );
  useEffect(() => {
    const paste = (event: ClipboardEvent) => {
      const target = event.target;
      if (
        loading ||
        event.defaultPrevented ||
        event.clipboardData?.files.length
      )
        return;
      if (
        target instanceof Element &&
        target.closest(
          'input, textarea, [contenteditable="true"], [role="textbox"], [data-slot="popover-content"]',
        )
      )
        return;
      // Don't create tasks behind an image viewer or another nested modal.
      if (
        document.querySelectorAll('[role="dialog"]').length > (current ? 1 : 0)
      )
        return;
      const text = event.clipboardData?.getData('text/plain');
      if (!text?.trim()) return;
      event.preventDefault();
      pasteTasks(
        text,
        current ? (current.parentId ?? current.id) : null,
        current?.week ?? 'someday',
        current?.assignedDate ?? null,
      );
    };
    window.addEventListener('paste', paste);
    return () => window.removeEventListener('paste', paste);
  }, [current, week, loading, pasteTasks]);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 200, tolerance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  const dragRoots = selectionRoots(
    tasks,
    active ? (selection.ids.includes(active) ? selection.ids : [active]) : [],
  );
  const draggedIds = selectionSubtree(
    tasks,
    dragRoots.map((t) => t.id),
  );
  const collisions: CollisionDetection = (args) => {
    const valid = args.droppableContainers.filter(
      (c) => !draggedIds.has(String(c.id)),
    );
    if (args.pointerCoordinates) {
      const hits = pointerWithin({ ...args, droppableContainers: valid });
      const rows = hits.filter((h) => !String(h.id).startsWith('section:'));
      if (rows.length) return rows;
      if (pointerWithin(args).some((hit) => draggedIds.has(String(hit.id))))
        return [];
      return hits;
    }
    const rows = args.droppableContainers.filter(
      (c) =>
        !String(c.id).startsWith('section:') &&
        (!draggedIds.has(String(c.id)) || c.id === active),
    );
    return closestCenter({
      ...args,
      droppableContainers: rows.length ? rows : valid,
    });
  };
  const toggle = useCallback(
    (t: Task) => {
      haptic();
      setCalendarOpen(false);
      patch(t.id, {
        completed: !t.completedAt,
        completedDate: dateKey(new Date()),
      });
    },
    [patch],
  );
  const navigate = (value: string) => {
    if (planner.hasPending()) {
      afterSave.current = () => setWeek(value);
      return;
    }
    setWeek(value);
  };
  const open = (id: string) => {
    setDrawerNotice(null);
    setOptionsOpen(false);
    select(id);
  };
  const deleteTask = (id: string) => {
    const isSubtask = Boolean(
      planner.tasksRef.current.find((t) => t.id === id)?.parentId,
    );
    const action = remove(id);
    haptic();
    if (id === selected) {
      select(null);
      setDrawerNotice(null);
    }
    if (current && id !== selected)
      setDrawerNotice({ message: 'Subtask deleted', action });
    else
      toast(isSubtask ? 'Subtask deleted' : 'Task deleted', {
        id: 'task-delete',
        duration: 6000,
        action: {
          label: 'Undo',
          onClick: () => {
            void planner
              .undo(action)
              .catch(() => toast.error('Could not undo deletion.'));
          },
        },
      });
  };
  useEffect(() => {
    if (!drawerNotice) return;
    const timer = setTimeout(() => setDrawerNotice(null), 6000);
    return () => clearTimeout(timer);
  }, [drawerNotice]);
  usePlannerTools(tasks, week);
  useScrollToToday(week, loading || view !== 'calendar', Boolean(current));
  function setAttention(task: Task, attention: Attention) {
    planner.batch(() => {
      const source = planner.tasksRef.current;
      const parent = task.parentId
        ? source.find((item) => item.id === task.parentId)
        : null;
      const root = parent ?? task;
      if (attention === 'now') {
        for (const other of source.filter(
          (item) =>
            item.attention === 'now' &&
            item.id !== root.id &&
            item.id !== task.id,
        ))
          patch(other.id, { attention: 'next' });
        patch(root.id, {
          attention: 'now',
          snoozedUntil: null,
          ...(root.week !== week ? { week, assignedDate: null } : {}),
        });
        if (parent) patch(task.id, { attention: 'now', snoozedUntil: null });
      } else {
        if (
          parent &&
          attention === 'next' &&
          (root.week !== week || root.attention === 'parked')
        )
          patch(root.id, {
            week,
            ...(root.week !== week ? { assignedDate: null } : {}),
            attention: 'next',
            snoozedUntil: null,
          });
        patch(task.id, {
          attention,
          snoozedUntil: null,
          ...(!parent && attention === 'next' && root.week !== week
            ? { week, assignedDate: null }
            : {}),
        });
        if (!parent && attention === 'parked')
          for (const child of source.filter(
            (item) => item.parentId === task.id && item.attention === 'now',
          ))
            patch(child.id, { attention: 'next' });
      }
    });
  }
  function move(
    task: Task,
    target: string,
    parentId: string | null = null,
    position?: number,
    assignedDate: string | null = null,
  ) {
    patch(task.id, {
      week: target,
      ...(target === 'someday'
        ? { attention: 'parked' as const }
        : task.week === 'someday'
          ? { attention: 'next' as const }
          : {}),
      parentId,
      position:
        position ??
        nextPosition(
          tasks.filter((t) => t.week === target),
          parentId,
        ),
      assignedDate,
    });
  }
  function projection(event: DragMoveEvent | DragOverEvent | DragEndEvent) {
    if (!event.over || (event.delta.x === 0 && event.delta.y === 0))
      return null;
    const rect = event.active.rect.current.translated;
    const activator = event.activatorEvent;
    const startY =
      'clientY' in activator
        ? Number(activator.clientY)
        : 'touches' in activator
          ? (activator as TouchEvent).touches[0]?.clientY
          : undefined;
    const y =
      startY !== undefined
        ? startY + event.delta.y
        : rect
          ? rect.top + rect.height / 2
          : 0;
    const after = y >= event.over.rect.top + event.over.rect.height / 2;
    return projectDayDrop(
      tasks.filter((t) => !t.parentId),
      dragRoots.find((t) =>
        descendants(tasks, t.id).some((child) => child.id === event.active.id),
      )?.id || String(event.active.id),
      String(event.over.id),
      after,
      draggedIds,
    );
  }
  function dragEnd(event: DragEndEvent) {
    const destination = projection(event);
    setActive(null);
    setDropPlan(null);
    if (destination)
      planner.batch(() => {
        for (const { task, position } of groupPositions(
          tasks,
          dragRoots,
          destination,
        ))
          move(
            task,
            destination.week,
            destination.parentId,
            position,
            destination.assignedDate,
          );
      });
  }
  function assignDate(value: string) {
    if (!current) return;
    haptic();
    setOptionsOpen(false);
    setCalendarOpen(false);
    if (!value) {
      patch(current.id, { assignedDate: null });
      return;
    }
    const target = monday(parseDate(value));
    if (current.parentId && target !== current.week) {
      toast.error('Choose a day in this feature’s week.');
      return;
    }
    patch(current.id, {
      assignedDate: value,
      ...(current.week === 'someday' ? { attention: 'next' as const } : {}),
      ...(target !== current.week ? { week: target, parentId: null } : {}),
    });
    if (target !== week) {
      select(null);
      toast(`Moved to the week of ${calendarDate(parseDate(target))}.`);
    }
  }
  return (
    <TaskSelectionContext.Provider value={selection}>
      <main
        data-dragging={Boolean(active)}
        className={cn(
          'planner-shell',
          view === 'attention' && 'view-attention',
        )}
      >
        <WeekHeader
          week={week}
          navigate={navigate}
          email={email}
          hideCompleted={hideCompleted}
          view={view}
          setView={setView}
          setHideCompleted={setHideCompleted}
          signOut={() => {
            if (planner.hasPending()) afterSave.current = signOut;
            else signOut();
          }}
        />
        <OfflineStatus />
        {!current && <SelectionToolbar />}
        {error && (
          <div
            className={cn(
              'error-banner flex items-center justify-between gap-4 rounded-lg bg-[#251719] text-[#f0b5b5] text-sm py-3 px-3.75 mb-4.5 [&_button]:underline',
            )}
            role="alert"
          >
            <span>{error}</span>
            <button onClick={planner.retry}>Retry</button>
          </div>
        )}
        {!loading && view === 'attention' && (
          <AttentionBoard
            key={week}
            week={week}
            tasks={tasks}
            create={(title) => create(null, undefined, title, week, null)}
            patch={patch}
            setAttention={setAttention}
            open={open}
            toggle={toggle}
          />
        )}
        {view === 'calendar' && (
          <DndContext
            sensors={sensors}
            collisionDetection={collisions}
            onDragStart={(e) => {
              if (!selection.ids.includes(String(e.active.id)))
                selection.clear();
              setActive(String(e.active.id));
              setDropPlan(null);
            }}
            onDragMove={(e) => setDropPlan(projection(e))}
            onDragOver={(e) => setDropPlan(projection(e))}
            onDragEnd={dragEnd}
            onDragCancel={() => {
              setActive(null);
              setDropPlan(null);
            }}
          >
            {loading ? (
              <div
                className={cn(
                  'week-loading h-44 flex items-center justify-center gap-2.5 text-sm text-muted-foreground',
                )}
              >
                <LoaderCircle size={19} className={cn('spin animate-spin')} />
                <span>Opening your week…</span>
              </div>
            ) : (
              <>
                <div className="week-grid">
                  {dates.slice(0, 5).map((date) => (
                    <TaskSection
                      key={date}
                      week={week}
                      date={date}
                      tasks={tasks}
                      onAdd={(title) =>
                        create(null, undefined, title, week, date)
                      }
                      onPasteTasks={(text) =>
                        pasteTasks(text, null, week, date)
                      }
                      {...{
                        toggle,
                        open,
                        draggedIds,
                        imageTaskIds,
                        hideCompleted,
                      }}
                      plan={dropPlan}
                    />
                  ))}
                  <div className="weekend">
                    {dates.slice(5).map((date) => (
                      <TaskSection
                        key={date}
                        week={week}
                        date={date}
                        tasks={tasks}
                        onAdd={(title) =>
                          create(null, undefined, title, week, date)
                        }
                        onPasteTasks={(text) =>
                          pasteTasks(text, null, week, date)
                        }
                        {...{
                          toggle,
                          open,
                          draggedIds,
                          imageTaskIds,
                          hideCompleted,
                        }}
                        plan={dropPlan}
                      />
                    ))}
                  </div>
                </div>
                <TaskSection
                  week="someday"
                  someday
                  tasks={tasks}
                  onAdd={(title) => create(null, undefined, title, 'someday')}
                  onPasteTasks={(text) => pasteTasks(text, null, 'someday')}
                  {...{ toggle, open, draggedIds, imageTaskIds, hideCompleted }}
                  plan={dropPlan}
                />
              </>
            )}
            <DragOverlay dropAnimation={null}>
              {dragged && (
                <DragPreview task={dragged} count={dragRoots.length} />
              )}
            </DragOverlay>
          </DndContext>
        )}
        <TaskDialog
          current={current}
          select={select}
          calendarOpen={calendarOpen}
          setCalendarOpen={setCalendarOpen}
          optionsOpen={optionsOpen}
          setOptionsOpen={setOptionsOpen}
          open={open}
          assignDate={assignDate}
          deleteTask={deleteTask}
          move={move}
          planner={planner}
          isMobile={isMobile}
          selectionOrder={selectionOrder}
          selection={selection}
          toggle={toggle}
          setAttention={setAttention}
          pasteTasks={pasteTasks}
          drawerNotice={drawerNotice}
          setDrawerNotice={setDrawerNotice}
        />
      </main>
    </TaskSelectionContext.Provider>
  );
}
