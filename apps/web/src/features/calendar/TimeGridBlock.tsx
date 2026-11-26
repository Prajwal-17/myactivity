import { projectFill } from '@/src/lib/project-colors';
import { formatTime } from '@myactivity/shared/domain/dates';
import type { Project, Task } from '@myactivity/shared/domain';
import { ListChecks } from '@/src/components/ui/icons';
import { cn } from '@/src/lib/utils';
import {
  MINUTE_HEIGHT,
  BLOCK_GAP_PX,
  BLOCK_MIN_HEIGHT_PX,
  formatSpanLabel,
  gridYFromMinutes,
  keyFromMinutes,
  resizeSpanEnd,
  shiftSpan,
  type GridSpan,
} from './time-grid';
import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { createPortal } from 'react-dom';

/** A timed task block on the Day grid (plans/03 §2.2, §2.4): hue bar, one-line
 *  title, live move/resize gestures on pointer math, and selection. Drops
 *  commit through the workspace store, so rollback and retry stay engine
 *  behavior rather than bespoke calendar logic. */

const MOVE_THRESHOLD_PX = 4;

type Gesture = {
  mode: 'move' | 'resize';
  originY: number;
  originX: number;
  base: GridSpan;
  /** Minutes under the pointer when the gesture started. */
  pointerMinutes: number;
  moved: boolean;
};

export function TimeGridBlock({
  task,
  span,
  column,
  columns,
  selected,
  project,
  onSelect,
  onOpen,
  onMove,
  onResize,
  maxSingleWidth,
}: {
  task: Task;
  span: GridSpan;
  column: number;
  columns: number;
  selected: boolean;
  project: Project | null;
  onSelect: () => void;
  onOpen: () => void;
  onMove: (start: number, targetDate?: string) => void;
  onResize: (end: number) => void;
  maxSingleWidth?: number;
}) {
  const [gesture, setGesture] = useState<Gesture | null>(null);
  const [preview, setPreview] = useState<GridSpan | null>(null);
  const [pointer, setPointer] = useState({ x: 0, y: 0 });
  // Gesture and preview live in refs too so event handlers always finish
  // with the latest values, never a stale closure.
  const gestureRef = useRef<Gesture | null>(null);
  const previewRef = useRef<GridSpan | null>(null);
  const suppressClick = useRef(false);
  const commitRef = useRef<
    ((state: Gesture, next: GridSpan, targetDate?: string) => void) | null
  >(null);
  const node = useRef<HTMLButtonElement>(null);

  const shown = preview ?? span;
  const top = Math.min(
    gridYFromMinutes(shown.start) + BLOCK_GAP_PX / 2,
    24 * 60 * MINUTE_HEIGHT - 1,
  );
  const height = Math.min(
    Math.max(
      BLOCK_MIN_HEIGHT_PX,
      (shown.end - shown.start) * MINUTE_HEIGHT - BLOCK_GAP_PX,
    ),
    24 * 60 * MINUTE_HEIGHT - top,
  );
  const timeLabel = shown.end - shown.start >= 45;
  const hue = project
    ? projectFill[project.color as keyof typeof projectFill]
    : undefined;

  // The commit routing updates on every render (refs inside effects only).
  useEffect(() => {
    commitRef.current = (state, next, targetDate) => {
      if (state.mode === 'move') onMove(next.start, targetDate);
      else onResize(next.end);
    };
  });

  // Escape cancels a live gesture even without keyboard focus on the block.
  useEffect(() => {
    if (!gesture) return;
    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (gestureRef.current?.moved) suppressClick.current = true;
      gestureRef.current = null;
      previewRef.current = null;
      setGesture(null);
      setPreview(null);
    };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [gesture]);

  function minutesAt(clientY: number) {
    const rect = node.current?.getBoundingClientRect();
    if (!rect) return 0;
    return (clientY - (rect.top - top)) / MINUTE_HEIGHT;
  }

  function begin(mode: 'move' | 'resize', event: ReactPointerEvent) {
    if (event.button !== 0) return;
    const next: Gesture = {
      mode,
      originY: event.clientY,
      originX: event.clientX,
      base: span,
      pointerMinutes: minutesAt(event.clientY),
      moved: false,
    };
    gestureRef.current = next;
    setGesture(next);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Capture is best-effort; the window pointerup listener still tracks.
    }
  }

  function track(event: ReactPointerEvent) {
    const state = gestureRef.current;
    if (!state) return;
    const delta = event.clientY - state.originY;
    if (
      !state.moved &&
      Math.abs(delta) < MOVE_THRESHOLD_PX &&
      Math.abs(event.clientX - state.originX) < MOVE_THRESHOLD_PX
    )
      return;
    state.moved = true;
    const next =
      state.mode === 'move'
        ? shiftSpan(state.base, delta / MINUTE_HEIGHT)
        : resizeSpanEnd(
            state.base,
            state.pointerMinutes + delta / MINUTE_HEIGHT,
          );
    previewRef.current = next;
    setPointer({ x: event.clientX, y: event.clientY });
    setPreview(next);
  }

  function finish(event: ReactPointerEvent) {
    const state = gestureRef.current;
    const next = previewRef.current;
    gestureRef.current = null;
    previewRef.current = null;
    setGesture(null);
    setPreview(null);
    if (!state || !state.moved || !next) return;
    // The release click must not select or open after a drag.
    suppressClick.current = true;
    const targetDate = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLElement>('[data-week-grid-date]')?.dataset.weekGridDate;
    commitRef.current?.(state, next, targetDate);
  }

  function cancel() {
    gestureRef.current = null;
    previewRef.current = null;
    setGesture(null);
    setPreview(null);
  }

  return (
    <>
      <button
        ref={node}
        type="button"
        data-block-id={task.id}
        data-block-title={task.title}
        // A block is a gridcell of the canvas grid; the a11y linter's td/th
        // suggestion does not apply to a time canvas.
        /* eslint-disable-next-line jsx-a11y/prefer-tag-over-role */
        role="gridcell"
        aria-selected={selected}
        aria-label={[
          formatSpanLabel(shown),
          task.title,
          project ? project.name : 'Someday',
          task.done ? 'completed' : '',
        ]
          .filter(Boolean)
          .join(', ')}
        className={cn(
          'group absolute min-w-0 cursor-grab touch-none select-none overflow-hidden rounded-md text-left transition-[top,height,transform,box-shadow]',
          project
            ? 'text-white dark:text-background'
            : 'bg-secondary text-foreground hover:bg-accent',
          selected && 'ring-2 ring-primary/60',
          gesture && 'z-30 cursor-grabbing shadow-floating',
        )}
        style={{
          top,
          height,
          backgroundColor: project
            ? `var(--project-${project.color})`
            : undefined,
          left: `calc(${(column / columns) * 100}% + 2px)`,
          width: `calc(${(1 / columns) * 100}% - 4px)`,
          maxWidth: columns === 1 ? maxSingleWidth : undefined,
          transform: gesture ? 'scale(1.02)' : undefined,
          transitionDuration: gesture ? '0ms' : '150ms',
        }}
        onPointerDown={(event) => begin('move', event)}
        onPointerMove={track}
        onPointerUp={finish}
        onLostPointerCapture={finish}
        onPointerCancel={cancel}
        onClick={(event) => {
          if (suppressClick.current) {
            suppressClick.current = false;
            return;
          }
          if (event.shiftKey || event.metaKey || event.ctrlKey) return;
          if (selected) onOpen();
          else onSelect();
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.metaKey && !event.ctrlKey) {
            event.preventDefault();
            onOpen();
          }
          if (event.key === 'Escape') cancel();
        }}
      >
        <span
          aria-hidden="true"
          className={cn(
            'absolute inset-y-0 left-0 w-[3px] rounded-l-md',
            hue ?? 'bg-muted-foreground/60',
          )}
        />
        <span className="pointer-events-none flex min-w-0 flex-col gap-0.5 py-[3px] pl-2 pr-1">
          {timeLabel && (
            <span className="truncate text-[11px] leading-none text-inherit opacity-80">
              {formatTime(keyFromMinutes(shown.start))}
            </span>
          )}
          <span
            className={cn(
              'truncate text-[12px] font-medium leading-[1.35]',
              task.done && 'line-through',
            )}
          >
            {task.title}
          </span>
          {task.subtasks.length > 0 && (
            <span className="inline-flex items-center gap-0.5 text-[10px] leading-none text-inherit opacity-80">
              <ListChecks className="size-2.5" aria-hidden="true" />
              <span className="tabular-nums">{task.subtasks.length}</span>
            </span>
          )}
        </span>
        <span
          aria-hidden="true"
          data-resize-handle
          className="absolute inset-x-0 bottom-0 flex h-2 cursor-ns-resize touch-none items-end justify-center pb-px"
          onPointerDown={(event) => {
            event.stopPropagation();
            begin('resize', event);
          }}
        >
          <span className="h-0.5 w-8 max-w-[50%] rounded-full bg-current opacity-45 transition-opacity group-hover:opacity-80" />
        </span>
      </button>
      {preview &&
        gesture &&
        createPortal(
          <output
            aria-live="polite"
            data-time-drag-feedback
            className="pointer-events-none fixed z-[100] rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs font-medium tabular-nums text-popover-foreground shadow-floating"
            style={{
              left: Math.max(
                8,
                Math.min(pointer.x + 14, window.innerWidth - 175),
              ),
              top: Math.max(
                8,
                Math.min(pointer.y - 42, window.innerHeight - 40),
              ),
            }}
          >
            {gesture.mode === 'move' ? 'Move' : 'Resize'} ·{' '}
            {formatSpanLabel(preview)}
          </output>,
          document.body,
        )}
    </>
  );
}
