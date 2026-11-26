import { formatDisplayTime } from '@/src/lib/display-time';
import type { QuickCreateRequest } from './calendar-ui';
import { keyFromMinutes } from './time-grid';
import { useStore } from '@/src/store';
import { ProjectPicker } from '@/src/components/ProjectPicker';
import { TimePicker } from '@/src/components/TimePicker';
import { Button } from '@/src/components/ui/button';
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from '@/src/components/ui/popover';
import { isValidSpan, pairEndTime } from '@/src/lib/end-time';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

/** The grid creation popover (plans/03 §2.3): anchored at the click or the
 *  span, prefilled with date + rounded time. Enter saves and closes; Esc
 *  discards; "More options" hands the draft to the full editor. */

export function QuickCreatePopover({
  request,
  getAnchorRect,
  onClose,
  onMoreOptions,
}: {
  request: QuickCreateRequest;
  /** Measured lazily by the popover, so it may read refs/event state. */
  getAnchorRect: () => DOMRect;
  onClose: () => void;
  onMoreOptions: () => void;
}) {
  const addTask = useStore((state) => state.addTask);
  const projects = useStore((state) => state.projects);
  const [title, setTitle] = useState('');
  const [project, setProject] = useState<string | null>(
    () => projects[0]?.id ?? null,
  );
  const [time, setTime] = useState(() => keyFromMinutes(request.start));
  const [endTime, setEndTime] = useState(() => keyFromMinutes(request.end));
  const input = useRef<HTMLInputElement>(null);
  const [virtualAnchor] = useState(() => ({
    current: { getBoundingClientRect: getAnchorRect },
  }));

  useEffect(() => {
    input.current?.focus({ preventScroll: true });
  }, []);

  function changeTime(next: string) {
    setTime(next);
    if (!next) setEndTime('');
    else
      setEndTime((current) =>
        current ? (pairEndTime(next, current) ?? '') : '',
      );
  }

  async function save() {
    const trimmed = title.trim();
    if (!trimmed) return;
    const start = time || null;
    if (
      await addTask({
        title: trimmed,
        projectId: project,
        date: request.date,
        time: start,
        end_time: start && isValidSpan(start, endTime) ? endTime : null,
      })
    ) {
      toast.success('Task added');
      onClose();
    }
  }

  return (
    <Popover open onOpenChange={(next) => !next && onClose()}>
      <PopoverAnchor virtualRef={virtualAnchor} />
      <PopoverContent
        side="bottom"
        align="start"
        sideOffset={8}
        collisionPadding={12}
        data-quick-create
        aria-label="Quick create task"
        className="w-[min(320px,calc(100vw-24px))] p-0"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          input.current?.focus({ preventScroll: true });
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.stopPropagation();
            onClose();
          }
        }}
      >
        <form
          className="flex flex-col gap-2 p-3"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <input
            ref={input}
            data-quick-create-title
            className="min-h-9 w-full rounded-md border-0 bg-transparent px-1.5 text-[14px] font-medium shadow-none outline-none placeholder:text-muted-foreground"
            placeholder="Add a task…"
            value={title}
            maxLength={300}
            autoComplete="off"
            spellCheck
            data-1p-ignore
            data-lpignore="true"
            onChange={(event) => setTitle(event.target.value)}
          />
          <div className="flex min-w-0 flex-col items-start gap-2">
            <ProjectPicker
              value={project}
              onChange={setProject}
              side="right"
              className="h-8 max-w-full gap-2 border-transparent bg-secondary px-2 text-[12px] font-normal shadow-none"
            />
            <div className="flex max-w-full flex-wrap items-center gap-2">
              <TimePicker
                value={time}
                onChange={changeTime}
                compact
                className="h-8"
                label="Task time"
              />
              <TimePicker
                value={endTime}
                onChange={setEndTime}
                compact
                className="h-8"
                label="End time"
              />
            </div>
          </div>
          <div className="flex items-center gap-1">
            <span
              className="truncate text-[11px] tabular-nums text-muted-foreground"
              aria-live="polite"
            >
              {formatDisplayTime(time)}
              {isValidSpan(time, endTime)
                ? ` – ${formatDisplayTime(endTime)}`
                : ''}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="ml-auto text-[12px] text-muted-foreground"
              onClick={onMoreOptions}
            >
              More options
            </Button>
            <Button type="submit" size="sm" disabled={!title.trim()}>
              Save
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );
}
