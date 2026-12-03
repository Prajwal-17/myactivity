import {
  CalendarBlank,
  CalendarCheck,
  CalendarDays,
  X,
} from '@/src/components/ui/icons';
import {
  calendarDate,
  calendarDayKey,
  dayKey,
  shiftDay,
  weekStart,
} from '@myactivity/shared/domain/dates';
import { useStore } from '@/src/store';
import type { Task } from '@myactivity/shared/domain';
import {
  createContext,
  useCallback,
  useContext,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { Slot } from 'radix-ui';
import { toast } from 'sonner';
import { updateTasks } from './task-actions';
import { Button } from './ui/button';
import { Calendar } from './ui/calendar';
import { Popover, PopoverAnchor, PopoverContent } from './ui/popover';
import { Sheet, SheetContent, SheetTitle, SheetDescription } from './ui/sheet';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';

const mobileQuery = '(max-width: 760px)';
function subscribeMobile(listener: () => void) {
  const query = window.matchMedia(mobileQuery);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}
const getMobile = () => window.matchMedia(mobileQuery).matches;
const serverMobile = () => false;

type ScheduleRequest = {
  date: string | undefined;
  title: string;
  label: string;
  saveDate: (date: string) => Promise<boolean>;
  successMessage: (date: string) => string;
  anchor: HTMLElement;
  rect: DOMRect;
  key: number;
};
const ScheduleContext = createContext<
  ((request: ScheduleRequest) => void) | null
>(null);

export function TaskScheduleProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<ScheduleRequest | null>(null);
  return (
    <ScheduleContext.Provider value={setRequest}>
      {children}
      {request && (
        <SchedulePanel
          key={request.key}
          request={request}
          onClose={() => setRequest(null)}
        />
      )}
    </ScheduleContext.Provider>
  );
}

export function useOpenTaskSchedule() {
  const openSchedule = useContext(ScheduleContext);
  return useCallback(
    (target: Task | Task[], anchor: HTMLElement) => {
      const tasks = Array.isArray(target) ? target : [target];
      const task = tasks[0];
      if (!task) return;
      const count = tasks.length;
      const title = count === 1 ? 'Schedule task' : `Schedule ${count} tasks`;
      openSchedule?.({
        date: tasks.every((item) => item.date === task.date)
          ? (task.date ?? '')
          : undefined,
        title,
        label: count === 1 ? `Schedule ${task.title}` : title,
        saveDate(date) {
          const patch = { date: date || null, ...(date ? {} : { time: null }) };
          return count === 1
            ? useStore.getState().updateTask(task.id, patch)
            : updateTasks(new Set(tasks.map(({ id }) => id)), (item) => ({
                ...item,
                ...patch,
              }));
        },
        successMessage(date) {
          if (count === 1)
            return date ? 'Task rescheduled' : 'Task date removed';
          return date
            ? `${count} tasks rescheduled`
            : `Dates removed from ${count} tasks`;
        },
        anchor,
        rect: anchor.getBoundingClientRect(),
        key: Date.now(),
      });
    },
    [openSchedule],
  );
}

export function TaskSchedule({
  task,
  children,
}: {
  task: Task;
  children: ReactNode;
}) {
  const openSchedule = useOpenTaskSchedule();
  return (
    <Slot.Root
      aria-haspopup="dialog"
      onClick={(event) => {
        openSchedule(task, event.currentTarget as HTMLElement);
      }}
    >
      {children}
    </Slot.Root>
  );
}

function SchedulePanel({
  request,
  onClose,
}: {
  request: ScheduleRequest;
  onClose: () => void;
}) {
  const [virtualAnchor] = useState(() => ({
    current: { getBoundingClientRect: () => request.rect },
  }));
  const mobile = useSyncExternalStore(subscribeMobile, getMobile, serverMobile);
  const [open, setOpen] = useState(true);
  const [date, setDate] = useState(request.date);
  const [month, setMonth] = useState(() =>
    calendarDate(request.date || dayKey()),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const today = dayKey();
  const shortcuts = [
    { label: 'Today', value: today, icon: CalendarCheck },
    { label: 'Tomorrow', value: shiftDay(today, 1), icon: CalendarDays },
    {
      label: 'This Sunday',
      value: shiftDay(weekStart(today), 6),
      icon: CalendarBlank,
    },
  ];
  function changeOpen(next: boolean) {
    if (saving) return;
    if (next) {
      setDate(request.date);
      setMonth(calendarDate(request.date || today));
      setError(false);
    }
    setOpen(next);
    if (!next) onClose();
  }
  function chooseDate(next: string) {
    setDate(next);
    if (next) setMonth(calendarDate(next));
    setError(false);
  }
  async function save() {
    if (saving || date === undefined) return;
    setSaving(true);
    setError(false);
    const saved = await request.saveDate(date);
    setSaving(false);
    if (saved) {
      setOpen(false);
      onClose();
      toast.success(request.successMessage(date));
    } else setError(true);
  }
  function restoreFocus(event: Event) {
    event.preventDefault();
    const target = request.anchor.isConnected
      ? request.anchor
      : document.querySelector<HTMLElement>('.workspace-content h1');
    target?.focus({ preventScroll: true });
  }
  const content = (
    <>
      <header className="flex shrink-0 items-center gap-3 px-3 py-2 max-[760px]:px-4 max-[760px]:pt-3">
        <div className="min-w-0 flex-1">
          {mobile ? (
            <SheetTitle className="text-sm font-semibold">
              {request.title}
            </SheetTitle>
          ) : (
            <h2 className="text-sm font-semibold">{request.title}</h2>
          )}
          {mobile && (
            <SheetDescription className="sr-only">
              Choose a date for the selected tasks.
            </SheetDescription>
          )}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8 text-muted-foreground"
          aria-label="Close schedule"
          disabled={saving}
          onClick={() => changeOpen(false)}
        >
          <X className="size-4" />
        </Button>
      </header>
      <div
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
        inert={saving}
      >
        <div className="border-y border-border">
          <fieldset
            aria-label="Quick dates"
            className="flex items-center justify-center gap-2 px-3 pt-2"
          >
            {shortcuts.map(({ label, value, icon: Icon }) => (
              <Tooltip key={label}>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={label}
                    title={label}
                    aria-pressed={date === value}
                    onClick={() => chooseDate(value)}
                    className={`size-8 rounded-md max-[760px]:size-10 ${date === value ? 'bg-primary-soft text-primary-text hover:bg-primary-soft' : 'text-muted-foreground hover:text-foreground'}`}
                  >
                    <Icon className="size-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{label}</TooltipContent>
              </Tooltip>
            ))}
          </fieldset>
          <div className="min-w-0">
            <Calendar
              mode="single"
              weekStartsOn={1}
              fixedWeeks
              selected={date ? calendarDate(date) : undefined}
              month={month}
              onMonthChange={setMonth}
              onSelect={(next) => next && chooseDate(calendarDayKey(next))}
              today={calendarDate(today)}
              className="mx-auto bg-transparent p-2 [--cell-size:32px] max-[760px]:[--cell-size:36px] max-[350px]:[--cell-size:32px]"
              classNames={{
                month: 'flex w-full flex-col gap-2',
                week: 'mt-0.5 flex w-full',
                weekday:
                  'flex-1 py-1 text-[11px] font-medium text-muted-foreground',
              }}
            />
          </div>
        </div>
      </div>
      {error && (
        <p
          role="alert"
          className="px-3 pb-2 text-xs text-destructive-foreground"
        >
          Save failed. Your selection is kept—try again.
        </p>
      )}
      <footer className="flex shrink-0 items-center gap-2 border-t border-border bg-secondary/30 px-3 py-2 max-[760px]:px-4 max-[760px]:pb-[max(12px,env(safe-area-inset-bottom))]">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="mr-auto px-2 text-xs text-muted-foreground"
          disabled={saving || date === ''}
          onClick={() => chooseDate('')}
        >
          Remove date
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={saving}
          onClick={() => changeOpen(false)}
        >
          Cancel
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={saving || date === undefined}
          onClick={() => void save()}
        >
          {saving ? 'Saving…' : 'Save'}
        </Button>
      </footer>
    </>
  );
  if (mobile)
    return (
      <Sheet open={open} onOpenChange={changeOpen}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          onCloseAutoFocus={restoreFocus}
          aria-label={request.label}
          className="max-h-[92dvh] gap-0 overflow-hidden rounded-t-2xl border-x-0 border-b-0 p-0"
        >
          {content}
        </SheetContent>
      </Sheet>
    );
  return (
    <Popover open={open} onOpenChange={changeOpen}>
      <PopoverAnchor virtualRef={virtualAnchor} />
      <PopoverContent
        side="bottom"
        onCloseAutoFocus={restoreFocus}
        align="end"
        sideOffset={7}
        collisionPadding={12}
        sticky="always"
        className="flex max-h-[min(600px,var(--radix-popover-content-available-height))] w-[320px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-xl p-0"
        aria-label={request.label}
      >
        {content}
      </PopoverContent>
    </Popover>
  );
}
