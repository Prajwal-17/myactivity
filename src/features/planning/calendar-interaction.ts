import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { shiftDay, weekStart } from '@/src/lib/dates';
import {
  dayDistance,
  normalizeRange,
  rangeOf,
  shiftRange,
  type AnchorKind,
  type PlanRange,
  type PlanningItem,
} from './domain';

export type SelectionState =
  | { mode: 'idle' }
  | {
      mode: 'selecting';
      anchorKind: AnchorKind;
      origin: string;
      target: string;
    }
  | { mode: 'composing'; range: PlanRange };
export type BoxInteraction =
  | { mode: 'idle' }
  | {
      mode: 'moving' | 'resizing';
      item: PlanningItem;
      edge?: 'start' | 'end';
      range: PlanRange;
      active: boolean;
    };
type Gesture = {
  pointerId: number;
  x: number;
  y: number;
  origin: string;
  anchorKind: AnchorKind;
  kind: 'select' | 'move' | 'start' | 'end';
  item?: PlanningItem;
  target: string;
};
function hitDate(x: number, y: number, anchorKind: AnchorKind) {
  const element = document.elementFromPoint(x, y);
  const row = element?.closest<HTMLElement>('[data-week-row]');
  if (anchorKind === 'weeks')
    return (
      row?.dataset.weekRow ??
      element?.closest<HTMLElement>('[data-calendar-week]')?.dataset
        .calendarWeek
    );
  const direct = element?.closest<HTMLElement>('[data-calendar-date]')?.dataset
    .calendarDate;
  if (direct) return direct;
  // Boxes and empty lanes cover the date cells. Snap their horizontal position
  // to that row's day columns, including when a box begins off-screen.
  return Array.from(
    row?.querySelectorAll<HTMLElement>('[data-calendar-date]') ?? [],
  ).find((cell) => {
    const rect = cell.getBoundingClientRect();
    return x >= rect.left && x < rect.right;
  })?.dataset.calendarDate;
}
export function useCalendarInteraction(
  onRangeChange: (
    item: PlanningItem,
    range: PlanRange,
    action: 'move' | 'resize',
  ) => void,
  onDay: (date: string) => void,
) {
  const [selection, setSelection] = useState<SelectionState>({ mode: 'idle' });
  const [box, setBox] = useState<BoxInteraction>({ mode: 'idle' });
  const [touchSelecting, setTouchSelecting] = useState(false);
  const gesture = useRef<Gesture | null>(null),
    selectionRef = useRef<SelectionState>(selection),
    boxRef = useRef(box);
  const callbacks = useRef({ onRangeChange, onDay });
  useEffect(() => {
    callbacks.current = { onRangeChange, onDay };
  }, [onRangeChange, onDay]);
  const updateSelection = (next: SelectionState) => {
    selectionRef.current = next;
    setSelection(next);
  };
  const updateBox = (next: BoxInteraction) => {
    boxRef.current = next;
    setBox(next);
  };
  const cancel = () => {
    gesture.current = null;
    updateSelection({ mode: 'idle' });
    updateBox({ mode: 'idle' });
    setTouchSelecting(false);
  };
  useEffect(() => {
    const move = (event: PointerEvent) => {
      const active = gesture.current;
      if (!active || active.pointerId !== event.pointerId) return;
      event.preventDefault();
      const date = hitDate(event.clientX, event.clientY, active.anchorKind);
      if (date) active.target = date;
      if (active.kind === 'select')
        updateSelection({
          mode: 'selecting',
          anchorKind: active.anchorKind,
          origin: active.origin,
          target: active.target,
        });
      else if (
        Math.hypot(event.clientX - active.x, event.clientY - active.y) >= 6 &&
        active.item
      ) {
        const range = rangeOf(active.item)!;
        let preview: PlanRange;
        if (active.kind === 'move')
          preview = shiftRange(
            range,
            dayDistance(active.origin, active.target),
          );
        else if (active.kind === 'start')
          preview = {
            ...range,
            start:
              active.target > range.end
                ? range.anchorKind === 'weeks'
                  ? weekStart(range.end)
                  : range.end
                : active.target,
          };
        else
          preview = {
            ...range,
            end:
              active.target < range.start
                ? range.anchorKind === 'weeks'
                  ? shiftDay(range.start, 6)
                  : range.start
                : range.anchorKind === 'weeks'
                  ? shiftDay(active.target, 6)
                  : active.target,
          };
        updateBox({
          mode: active.kind === 'move' ? 'moving' : 'resizing',
          item: active.item,
          edge: active.kind === 'move' ? undefined : active.kind,
          range: preview,
          active: true,
        });
      }
      if (event.clientY < 56) window.scrollBy(0, -12);
      if (event.clientY > window.innerHeight - 72) window.scrollBy(0, 12);
    };
    const finish = (event: PointerEvent) => {
      const active = gesture.current;
      if (!active || active.pointerId !== event.pointerId) return;
      gesture.current = null;
      if (active.kind === 'select') {
        const range = normalizeRange(
          active.origin,
          active.target,
          active.anchorKind,
        );
        callbacks.current.onDay(range.start);
        updateSelection({ mode: 'composing', range });
      } else if (
        boxRef.current.mode !== 'idle' &&
        boxRef.current.active &&
        active.item
      )
        callbacks.current.onRangeChange(
          active.item,
          boxRef.current.range,
          active.kind === 'move' ? 'move' : 'resize',
        );
      updateBox({ mode: 'idle' });
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') cancel();
    };
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', key);
      gesture.current = null;
    };
  }, []);
  function beginSelection(
    event: ReactPointerEvent,
    date: string,
    anchorKind: AnchorKind = 'dates',
  ) {
    if (
      event.button !== 0 ||
      event.pointerType === 'touch' ||
      selectionRef.current.mode === 'composing' ||
      boxRef.current.mode !== 'idle'
    )
      return;
    event.preventDefault();
    if (event.currentTarget instanceof HTMLElement) event.currentTarget.focus();
    gesture.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      origin: date,
      target: date,
      anchorKind,
      kind: 'select',
    };
    updateSelection({
      mode: 'selecting',
      origin: date,
      target: date,
      anchorKind,
    });
  }
  function beginBox(
    event: ReactPointerEvent,
    item: PlanningItem,
    kind: 'move' | 'start' | 'end',
  ) {
    if (
      event.button !== 0 ||
      event.pointerType === 'touch' ||
      item.disposition !== 'open'
    )
      return;
    const range = rangeOf(item);
    if (!range) return;
    event.preventDefault();
    event.stopPropagation();
    updateSelection({ mode: 'idle' });
    const origin =
      kind === 'move'
        ? (hitDate(event.clientX, event.clientY, range.anchorKind) ??
          range.start)
        : kind === 'end'
          ? range.anchorKind === 'weeks'
            ? weekStart(range.end)
            : range.end
          : range.start;
    gesture.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      origin,
      target: origin,
      anchorKind: range.anchorKind,
      kind,
      item,
    };
    updateBox({
      mode: kind === 'move' ? 'moving' : 'resizing',
      item,
      edge: kind === 'move' ? undefined : kind,
      range,
      active: false,
    });
  }
  function chooseDate(date: string, anchorKind: AnchorKind = 'dates') {
    onDay(date);
    if (touchSelecting) {
      const current = selectionRef.current;
      if (current.mode === 'selecting' && current.anchorKind === anchorKind) {
        updateSelection({
          mode: 'composing',
          range: normalizeRange(current.origin, date, anchorKind),
        });
        setTouchSelecting(false);
      } else
        updateSelection({
          mode: 'selecting',
          origin: date,
          target: date,
          anchorKind,
        });
    } else if (anchorKind === 'weeks')
      updateSelection({
        mode: 'composing',
        range: normalizeRange(date, date, 'weeks'),
      });
  }
  function dateKey(event: ReactKeyboardEvent, date: string) {
    const offsets: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
    };
    if (event.key in offsets) {
      event.preventDefault();
      const base =
        event.shiftKey && selectionRef.current.mode === 'selecting'
          ? selectionRef.current.target
          : date;
      const target = shiftDay(base, offsets[event.key]);
      if (event.shiftKey) {
        const current = selectionRef.current;
        updateSelection({
          mode: 'selecting',
          origin: current.mode === 'selecting' ? current.origin : date,
          target,
          anchorKind: 'dates',
        });
      } else {
        updateSelection({ mode: 'idle' });
        onDay(target);
      }
      document
        .querySelector<HTMLElement>(`[data-calendar-date="${target}"]`)
        ?.focus();
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      const current = selectionRef.current;
      updateSelection({
        mode: 'composing',
        range:
          current.mode === 'selecting'
            ? normalizeRange(current.origin, current.target, current.anchorKind)
            : normalizeRange(date, date),
      });
    }
  }
  return {
    selection,
    box,
    touchSelecting,
    cancel,
    beginSelection,
    beginBox,
    chooseDate,
    dateKey,
    selectDates: () => {
      cancel();
      setTouchSelecting(true);
    },
    compose: (range: PlanRange) => {
      updateBox({ mode: 'idle' });
      updateSelection({ mode: 'composing', range });
    },
    highlighted:
      box.mode !== 'idle' && box.active
        ? box.range
        : selection.mode === 'selecting'
          ? normalizeRange(
              selection.origin,
              selection.target,
              selection.anchorKind,
            )
          : selection.mode === 'composing'
            ? selection.range
            : null,
  };
}
export type CalendarInteraction = ReturnType<typeof useCalendarInteraction>;
