import { useDroppable } from '@dnd-kit/core';
import { MINUTE_HEIGHT, minutesFromGridPoint } from './time-grid';

/** Grid drag & drop plumbing (plans/03 §8): the day column, the all-day row
 *  and the week card columns register as droppables in the workspace's one
 *  DndContext; a pointerWithin variant resolves (date, minutes-from-Y) and
 *  the drop data carries it to useTaskDrag's commit. List reordering keeps
 *  its own machinery in useTaskDrag. */

export type GridDropData =
  | { kind: 'time-grid'; date: string }
  | { kind: 'all-day'; date: string }
  | { kind: 'week-column'; date: string }
  | { kind: 'panel' };

export const gridDroppableId = (date: string) => `time-grid:${date}`;
export const allDayDroppableId = (date: string) => `all-day:${date}`;
export const weekColumnDroppableId = (date: string) => `week-column:${date}`;
export const panelDroppableId = 'tasks-panel';

/** The day column: one droppable for the whole scrollable grid body; the
 *  pointer's Y decides the slot, so (column, minutes) resolves to a single
 *  column here. */
export function useGridDroppable(date: string, disabled = false) {
  return useDroppable({
    id: gridDroppableId(date),
    data: { kind: 'time-grid', date } satisfies GridDropData,
    disabled,
  });
}

export function useAllDayDroppable(date: string, disabled = false) {
  return useDroppable({
    id: allDayDroppableId(date),
    data: { kind: 'all-day', date } satisfies GridDropData,
    disabled,
  });
}

export function useWeekColumnDroppable(date: string, disabled = false) {
  return useDroppable({
    id: weekColumnDroppableId(date),
    data: { kind: 'week-column', date } satisfies GridDropData,
    disabled,
  });
}

export function usePanelDroppable(disabled = false) {
  return useDroppable({
    id: panelDroppableId,
    data: { kind: 'panel' } satisfies GridDropData,
    disabled,
  });
}

/** Resolves the snapped start minutes for a pointer over the grid body. The
 *  droppable's measured rect is the grid content itself, so the math is one
 *  subtraction plus the 15-minute snap. */
export function resolveGridDrop(
  data: GridDropData | undefined,
  rect: { top: number } | null,
  pointerY: number,
): { kind: 'time-grid'; date: string; minutes: number } | null {
  if (data?.kind !== 'time-grid' || !rect) return null;
  return {
    kind: 'time-grid',
    date: data.date,
    minutes: minutesFromGridPoint(pointerY, rect.top),
  };
}

export const GRID_PX = { MINUTE_HEIGHT };
