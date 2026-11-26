import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { toast } from 'sonner';
import { useStore } from '@/src/store';
import { useWorkspaceSession } from '@/src/features/workspace/WorkspaceSession';
import type { Task } from '@myactivity/shared/domain';
import {
  dateLabel,
  dateObject,
  dayKey as todayKey,
  formatTime,
} from '@myactivity/shared/domain/dates';
import { cn } from '@/src/lib/utils';
import { AllDayRow } from './AllDayRow';
import { QuickCreatePopover } from './QuickCreatePopover';
import { TimeGridBlock } from './TimeGridBlock';
import { TodayHeader } from './TodayHeader';
import { AddTaskBar } from './AddTaskBar';
import { useCalendarUI } from './calendar-ui';
import { useGridDroppable } from './useGridDrag';
import { packOverlaps } from './layout';
import {
  DEFAULT_SCROLL_MINUTES,
  HOUR_HEIGHT,
  MINUTE_HEIGHT,
  blockSpan,
  formatSpanLabel,
  gridYFromMinutes,
  keyFromMinutes,
  minutesFromGridPoint,
} from './time-grid';

/** Day view — the GCal-style time grid (plans/03 §2.1–2.4). Custom grid: a
 *  static DOM of hairlines and half-hour slots, absolutely-positioned blocks
 *  packed by `layout.ts`, a now-line on a minute interval, click + drag-span
 *  creation, and drop-to-schedule from the Tasks panel. */

const GUTTER_CLASS = 'w-14'; // 56px time gutter
const SLOTS = 48; // half-hour slots per day

export type NewTaskPrefill = {
  date: string;
  time: string;
  end_time: string;
};

export function TimeGridView({
  date,
  mobile,
  onEdit,
  onMoreOptions,
}: {
  date: string;
  mobile: boolean;
  onEdit: (task: Task) => void;
  onMoreOptions: (prefill: NewTaskPrefill) => void;
}) {
  const tasks = useStore((state) => state.tasks);
  const updateTask = useStore((state) => state.updateTask);
  const removeTask = useStore((state) => state.removeTask);
  const addTask = useStore((state) => state.addTask);
  const projects = useStore((state) => state.projects);
  const { hiddenProjects, hideCompleted } = useWorkspaceSession();
  const { selection, select, quickCreate, closeQuickCreate, openQuickCreate } =
    useCalendarUI();
  const scroll = useRef<HTMLDivElement>(null);
  const gridBody = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(() => new Date());
  const spanCreate = useRef<{
    originY: number;
    startMinutes: number;
    moved: boolean;
  } | null>(null);
  const [spanPreview, setSpanPreview] = useState<{
    start: number;
    end: number;
  } | null>(null);
  const [spanGesture, setSpanGesture] = useState(false);
  const suppressClick = useRef(false);
  const lastPointer = useRef({ x: 0, y: 0 });
  const { setNodeRef } = useGridDroppable(date);

  // The drag-span gesture tracks on the window so a pointer that leaves the
  // grid still finishes or cancels the phantom block.
  useEffect(() => {
    if (!spanGesture) return;
    const finish = (event: PointerEvent) => {
      const state = spanCreate.current;
      spanCreate.current = null;
      setSpanGesture(false);
      if (!state) return;
      const rect = gridBody.current?.getBoundingClientRect();
      const current = rect
        ? minutesFromGridPoint(event.clientY, rect.top)
        : state.startMinutes;
      setSpanPreview(null);
      if (!state.moved) return;
      suppressClick.current = true;
      const start = Math.min(state.startMinutes, current);
      const end = Math.max(current, state.startMinutes + 15);
      openQuickCreate({ date, start, end: Math.max(end, start + 15) });
    };
    const move = (event: PointerEvent) => {
      const state = spanCreate.current;
      if (!state) return;
      const delta = event.clientY - state.originY;
      if (!state.moved && Math.abs(delta) < 4) return;
      state.moved = true;
      const rect = gridBody.current?.getBoundingClientRect();
      const current = rect
        ? minutesFromGridPoint(event.clientY, rect.top)
        : state.startMinutes;
      const start = Math.min(state.startMinutes, current);
      const end = Math.max(current, state.startMinutes + 15);
      setSpanPreview({ start, end });
    };
    const cancel = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      spanCreate.current = null;
      setSpanGesture(false);
      setSpanPreview(null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', finish);
    window.addEventListener('keydown', cancel);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('keydown', cancel);
    };
  }, [spanGesture, date, openQuickCreate]);

  // Visible tasks for this day: top-level rows on the date, respecting the
  // per-account project filters and the hide-completed toggle.
  const dayTasks = useMemo(
    () =>
      tasks.filter(
        (task) =>
          task.date === date &&
          !hiddenProjects.includes(task.projectId ?? '') &&
          (!hideCompleted || !task.done),
      ),
    [tasks, date, hiddenProjects, hideCompleted],
  );
  const allDayTasks = useMemo(
    () => dayTasks.filter((task) => !task.time),
    [dayTasks],
  );
  const timedTasks = useMemo(() => {
    const spanned = dayTasks.flatMap((task) => {
      const span = blockSpan(task);
      return span ? [{ task, span }] : [];
    });
    return packOverlaps(
      spanned.map(({ task, span }) => ({
        id: task.id,
        start: span.start,
        end: span.end,
      })),
    ).map((packed) => {
      const found = spanned.find((item) => item.task.id === packed.id)!;
      return {
        task: found.task,
        span: found.span,
        column: packed.column,
        columns: packed.columns,
      };
    });
  }, [dayTasks]);

  // The now-line repositions every minute without animation (plans/03 §2.1).
  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(interval);
  }, []);

  // Track the pointer so a keyboard-opened popover can still anchor sanely.
  useEffect(() => {
    const track = (event: PointerEvent) => {
      lastPointer.current = { x: event.clientX, y: event.clientY };
    };
    window.addEventListener('pointermove', track, true);
    return () => window.removeEventListener('pointermove', track, true);
  }, []);

  // Open on ~7 AM (GCal's empty-grid position) whenever the date changes.
  useEffect(() => {
    const container = scroll.current;
    const body = gridBody.current;
    if (!container || !body) return;
    container.scrollTop =
      body.offsetTop + gridYFromMinutes(DEFAULT_SCROLL_MINUTES) - 8;
  }, [date]);

  const nowMinutes = useMemo(() => {
    const label = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(now);
    const [hour, minute] = label.split(':').map(Number);
    return hour * 60 + minute;
  }, [now]);

  const openSlotCreate = useCallback(
    (start: number, keyboard = false) => {
      openQuickCreate({
        date,
        start,
        end: Math.min(24 * 60, start + 30),
        keyboard,
      });
    },
    [date, openQuickCreate],
  );

  function pointerMinutes(event: ReactPointerEvent) {
    const rect = gridBody.current?.getBoundingClientRect();
    if (!rect) return 0;
    return minutesFromGridPoint(event.clientY, rect.top);
  }

  function onColumnPointerDown(event: ReactPointerEvent) {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement;
    if (target.closest('[data-block-id]')) return;
    spanCreate.current = {
      originY: event.clientY,
      startMinutes: pointerMinutes(event),
      moved: false,
    };
    setSpanGesture(true);
  }

  function cancelSpan() {
    spanCreate.current = null;
    setSpanGesture(false);
    setSpanPreview(null);
  }

  async function deleteTask(task: Task) {
    select(null);
    if (await removeTask(task.id)) {
      toast('Task deleted', {
        action: {
          label: 'Undo',
          onClick: () => {
            const state = useStore.getState();
            void state.commit({
              projects: state.projects,
              tasks: [
                ...state.tasks,
                {
                  ...task,
                  projectId: state.projects.some(
                    (item) => item.id === task.projectId,
                  )
                    ? task.projectId
                    : null,
                },
              ],
            });
          },
        },
      });
    }
  }

  function commitMove(task: Task, start: number) {
    const span = blockSpan(task);
    if (!span || start === span.start) return;
    void updateTask(task.id, {
      time: keyFromMinutes(start),
      // A stored span moves with the block; a stub stays a stub.
      end_time: task.end_time
        ? keyFromMinutes(span.end + (start - span.start))
        : null,
    });
  }

  function commitResize(task: Task, end: number) {
    const span = blockSpan(task);
    if (!span || end === span.end) return;
    // Spans shorter than the stub fall back to the fixed 30-minute stub.
    void updateTask(task.id, {
      end_time: end - span.start >= 30 ? keyFromMinutes(end) : null,
    });
  }

  function onGridKeyDown(event: React.KeyboardEvent) {
    const slotButtons = Array.from(
      gridBody.current?.querySelectorAll<HTMLButtonElement>('[data-slot]') ??
        [],
    );
    const currentIndex = slotButtons.findIndex(
      (button) => button === document.activeElement,
    );
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      const next =
        slotButtons[
          Math.max(
            0,
            Math.min(
              slotButtons.length - 1,
              currentIndex < 0
                ? 0
                : currentIndex + (event.key === 'ArrowDown' ? 1 : -1),
            ),
          )
        ];
      next?.focus();
      return;
    }
    if (event.key === 'Delete' || event.key === 'Backspace') {
      if (selection?.kind === 'block') {
        event.preventDefault();
        const task = tasks.find((item) => item.id === selection.id);
        if (task) void deleteTask(task);
      }
      return;
    }
    if (event.key === 'Escape') {
      if (selection) {
        event.preventDefault();
        select(null);
      }
      closeQuickCreate();
    }
  }

  // Leaving the day view must not leave a stale popover behind.
  const closeQuickCreateRef = useRef(closeQuickCreate);
  useEffect(() => {
    closeQuickCreateRef.current = closeQuickCreate;
  });
  useEffect(() => () => closeQuickCreateRef.current(), []);

  const isToday = date === todayKey();

  return (
    <div
      className="flex min-h-0 flex-1 flex-col"
      data-time-grid
      data-calendar-date={date}
    >
      {isToday && <TodayHeader date={date} />}
      <div
        ref={scroll}
        className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        <div className="sticky top-0 z-20 bg-background">
          <div className="flex border-b border-border">
            <div className={cn(GUTTER_CLASS, 'shrink-0')}>
              <span className="block px-1 pt-0.5 text-[9px] font-medium text-text-tertiary">
                GMT+5:30
              </span>
            </div>
            <div className="flex min-w-0 flex-1 items-baseline gap-1.5 px-2 py-1">
              <span className="text-[11px] font-medium uppercase tracking-[0.6px] text-muted-foreground">
                {dateObject(date).toLocaleDateString('en-US', {
                  weekday: 'short',
                  timeZone: 'Asia/Kolkata',
                })}
              </span>
              {isToday ? (
                <span
                  className="grid size-[22px] place-items-center rounded-full bg-primary text-[14px] font-medium leading-none text-primary-foreground tabular-nums"
                  aria-current="date"
                >
                  {Number(date.slice(-2))}
                </span>
              ) : (
                <span className="text-[14px] leading-none tabular-nums text-foreground">
                  {Number(date.slice(-2))}
                </span>
              )}
              <span className="text-[12px] text-muted-foreground">
                {dateObject(date).toLocaleDateString('en-US', {
                  month: 'short',
                  timeZone: 'Asia/Kolkata',
                })}
              </span>
            </div>
          </div>
          <AllDayRow
            date={date}
            tasks={allDayTasks}
            onOpenTask={onEdit}
            onAdd={() => openSlotCreate(0)}
          />
        </div>
        <div
          ref={(element) => {
            gridBody.current = element;
            setNodeRef(element);
          }}
          role="grid"
          aria-label={`Day view for ${dateLabel(date)}`}
          aria-rowcount={SLOTS}
          tabIndex={0}
          className="time-grid-lines relative flex"
          style={{ height: 24 * HOUR_HEIGHT }}
          onKeyDown={onGridKeyDown}
          onPointerDown={onColumnPointerDown}
          onPointerCancel={cancelSpan}
        >
          {/* Time gutter: labels centered on the hour line (plans/03 §2.1). */}
          <div
            className={cn(GUTTER_CLASS, 'relative z-10 shrink-0 bg-background')}
          >
            {Array.from({ length: 24 }, (_, hour) => (
              <span
                key={hour}
                aria-hidden="true"
                className="absolute right-1.5 -translate-y-1/2 text-[11px] font-medium tabular-nums text-muted-foreground"
                style={{ top: hour * HOUR_HEIGHT }}
              >
                {hour === 0
                  ? ''
                  : formatTime(`${String(hour).padStart(2, '0')}:00`)}
              </span>
            ))}
          </div>
          <div className="relative min-w-0 flex-1 border-l border-border">
            {/* Half-hour slots: the roving keyboard surface + click targets. */}
            {Array.from({ length: SLOTS }, (_, slot) => {
              const minutes = slot * 30;
              return (
                <button
                  key={slot}
                  type="button"
                  data-slot={minutes}
                  // The canvas grid is a real aria grid, not a table; cells
                  // must stay buttons for roving focus.
                  /* eslint-disable-next-line jsx-a11y/prefer-tag-over-role */
                  role="gridcell"
                  aria-label={`${formatTime(keyFromMinutes(minutes))}, ${dateLabel(date)}`}
                  className="absolute inset-x-0 cursor-pointer focus-visible:z-20 focus-visible:bg-primary/10 focus-visible:outline-none"
                  style={{
                    top: minutes * MINUTE_HEIGHT,
                    height: 30 * MINUTE_HEIGHT,
                  }}
                  onClick={() => {
                    if (suppressClick.current) {
                      suppressClick.current = false;
                      return;
                    }
                    select({ kind: 'slot', date, minutes });
                    openSlotCreate(minutes);
                  }}
                />
              );
            })}
            {/* Blocks: transforms only; lanes packed by layout.ts. */}
            {timedTasks.map(({ task, span, column, columns }) => (
              <TimeGridBlock
                key={task.id}
                task={task}
                span={span}
                column={column}
                columns={columns}
                selected={
                  selection?.kind === 'block' && selection.id === task.id
                }
                project={
                  projects.find((item) => item.id === task.projectId) ?? null
                }
                onSelect={() => select({ kind: 'block', id: task.id })}
                onOpen={() => onEdit(task)}
                onMove={(start) => commitMove(task, start)}
                onResize={(end) => commitResize(task, end)}
              />
            ))}
            {/* Drag-span phantom with a live time tooltip (GCal signature). */}
            {spanPreview && (
              <div
                data-span-preview
                aria-hidden="true"
                className="pointer-events-none absolute z-20 rounded-md [border:1px_solid_color-mix(in_oklab,var(--primary)_24%,transparent)] bg-primary/5"
                style={{
                  top: gridYFromMinutes(spanPreview.start),
                  height: Math.max(
                    4,
                    (spanPreview.end - spanPreview.start) * MINUTE_HEIGHT,
                  ),
                  left: 4,
                  right: 4,
                }}
              >
                <span className="absolute -top-6 left-0 whitespace-nowrap rounded-md bg-popover px-1.5 py-0.5 text-[11px] font-medium text-foreground shadow-subtle">
                  {formatSpanLabel(spanPreview)}
                </span>
              </div>
            )}
            {/* Now-line: 2px accent + gutter dot, aria-hidden (plans/03 §2.1). */}
            {isToday && (
              <div
                data-now-line
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 z-10"
                style={{ top: nowMinutes * MINUTE_HEIGHT }}
              >
                <span className="absolute -left-[5px] top-[-4px] size-2.5 rounded-full bg-now-line" />
                <span className="absolute inset-x-0 top-0 h-[2px] bg-now-line" />
              </div>
            )}
          </div>
        </div>
      </div>
      <AddTaskBar
        key={date}
        date={date}
        mobile={mobile}
        onCreate={async (title) => addTask({ title, date })}
      />
      {quickCreate && quickCreate.date === date && (
        <QuickCreatePopover
          request={quickCreate}
          getAnchorRect={() => {
            // Keyboard-opened requests anchor at their slot; pointer ones at
            // the release point.
            const slot =
              quickCreate.keyboard &&
              gridBody.current?.querySelector<HTMLElement>(
                `[data-slot="${quickCreate.start}"]`,
              );
            if (slot) {
              const rect = slot.getBoundingClientRect();
              return new DOMRect(rect.left, rect.top, rect.width, 2);
            }
            const point = lastPointer.current;
            return new DOMRect(point.x - 8, point.y - 8, 16, 16);
          }}
          onClose={() => {
            closeQuickCreate();
            select(null);
          }}
          onMoreOptions={() => {
            const request = quickCreate;
            closeQuickCreate();
            onMoreOptions({
              date: request.date,
              time: keyFromMinutes(request.start),
              end_time:
                request.end - request.start === 30
                  ? ''
                  : keyFromMinutes(request.end),
            });
          }}
        />
      )}
    </div>
  );
}
