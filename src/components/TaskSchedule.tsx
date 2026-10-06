import {
  CalendarBlank,
  CalendarCheck,
  CalendarDays,
  Clock,
  X,
} from '@/src/components/ui/icons';
import {
  calendarDate,
  calendarDayKey,
  dateLabel,
  dayKey,
  shiftDay,
  weekStart,
} from '@/src/lib/dates';
import { useStore } from '@/src/store';
import type { Task } from '@/src/types';
import {
  createContext,
  useContext,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { Slot } from 'radix-ui';
import { toast } from 'sonner';
import { Button } from './ui/button';
import { Calendar } from './ui/calendar';
import { Popover, PopoverAnchor, PopoverContent } from './ui/popover';
import { Sheet, SheetContent, SheetTitle, SheetDescription } from './ui/sheet';
import { TimePicker } from './TimePicker';

const mobileQuery = '(max-width: 760px)';
function subscribeMobile(listener: () => void) {
  const query = window.matchMedia(mobileQuery);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}
const getMobile = () => window.matchMedia(mobileQuery).matches;
const serverMobile = () => false;

type ScheduleRequest = {
  task: Task;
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

export function TaskSchedule({
  task,
  children,
}: {
  task: Task;
  children: ReactNode;
}) {
  const openSchedule = useContext(ScheduleContext);
  return (
    <Slot.Root
      aria-haspopup="dialog"
      onClick={(event) => {
        const anchor = event.currentTarget as HTMLElement;
        openSchedule?.({
          task,
          anchor,
          rect: anchor.getBoundingClientRect(),
          key: Date.now(),
        });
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
  const { task } = request;
  const [virtualAnchor] = useState(() => ({
    current: { getBoundingClientRect: () => request.rect },
  }));
  const mobile = useSyncExternalStore(subscribeMobile, getMobile, serverMobile);
  const updateTask = useStore((state) => state.updateTask);
  const [open, setOpen] = useState(true);
  const [date, setDate] = useState(task.date ?? '');
  const [time, setTime] = useState(task.time ?? '');
  const [month, setMonth] = useState(() => calendarDate(task.date || dayKey()));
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
      setDate(task.date ?? '');
      setTime(task.time ?? '');
      setMonth(calendarDate(task.date || today));
      setError(false);
    }
    setOpen(next);
    if (!next) onClose();
  }
  function chooseDate(next: string) {
    setDate(next);
    if (next) setMonth(calendarDate(next));
    else setTime('');
    setError(false);
  }
  async function save() {
    if (saving) return;
    setSaving(true);
    setError(false);
    const saved = await updateTask(task.id, {
      date: date || null,
      time: date ? time || null : null,
    });
    setSaving(false);
    if (saved) {
      setOpen(false);
      onClose();
      toast.success(date ? 'Task rescheduled' : 'Task date removed');
    } else setError(true);
  }
  function restoreFocus(event: Event) {
    event.preventDefault();
    const target = request.anchor.isConnected
      ? request.anchor
      : document.querySelector<HTMLElement>('[aria-label="More page options"]');
    target?.focus({ preventScroll: true });
  }
  const content = (
    <>
      <header className="flex shrink-0 items-center gap-3 px-4 py-3 max-[760px]:px-5 max-[760px]:pt-4">
        <div className="min-w-0 flex-1">
          {mobile ? (
            <SheetTitle className="text-sm font-semibold">
              Schedule task
            </SheetTitle>
          ) : (
            <h2 className="text-sm font-semibold">Schedule task</h2>
          )}
          {mobile ? (
            <SheetDescription
              role={error ? 'alert' : undefined}
              className={`mt-0.5 truncate text-xs ${error ? 'text-destructive-foreground' : 'text-muted-foreground'}`}
            >
              {error
                ? 'Save failed. Your selection is kept—try again.'
                : task.title}
            </SheetDescription>
          ) : (
            <p
              role={error ? 'alert' : undefined}
              className={`mt-0.5 truncate text-xs ${error ? 'text-destructive-foreground' : 'text-muted-foreground'}`}
            >
              {error
                ? 'Save failed. Your selection is kept—try again.'
                : task.title}
            </p>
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
        <div className="grid grid-cols-[136px_minmax(0,1fr)] border-y border-border max-[760px]:grid-cols-1">
          <fieldset
            aria-label="Quick dates"
            className="flex flex-col gap-1 bg-secondary/30 p-2 max-[760px]:flex-row max-[760px]:gap-2 max-[760px]:bg-transparent max-[760px]:px-5 max-[760px]:pt-3 max-[760px]:pb-0"
          >
            {shortcuts.map(({ label, value, icon: Icon }) => (
              <Button
                key={label}
                type="button"
                variant="ghost"
                aria-pressed={date === value}
                onClick={() => chooseDate(value)}
                className={`h-10 justify-start gap-2 rounded-md px-2 text-xs font-normal max-[760px]:h-9 max-[760px]:flex-1 max-[760px]:justify-center max-[760px]:px-1 ${date === value ? 'bg-primary-soft text-primary-text hover:bg-primary-soft' : 'text-muted-foreground hover:text-foreground'}`}
              >
                <Icon className="size-4 max-[380px]:hidden" />
                {label}
              </Button>
            ))}
            <div className="mt-auto px-2 pb-2 pt-6 max-[760px]:hidden">
              <span className="text-[11px] text-muted-foreground">
                Selected date
              </span>
              <p className="mt-1 text-xs font-medium">
                {date ? dateLabel(date) : 'Not scheduled'}
              </p>
            </div>
          </fieldset>
          <div className="min-w-0 border-l border-border max-[760px]:border-l-0">
            <Calendar
              mode="single"
              weekStartsOn={1}
              fixedWeeks
              selected={date ? calendarDate(date) : undefined}
              month={month}
              onMonthChange={setMonth}
              onSelect={(next) => next && chooseDate(calendarDayKey(next))}
              today={calendarDate(today)}
              className="mx-auto bg-transparent p-3 [--cell-size:32px] max-[760px]:[--cell-size:36px] max-[350px]:[--cell-size:32px]"
              classNames={{
                month: 'flex w-full flex-col gap-2',
                week: 'mt-0.5 flex w-full',
                weekday:
                  'flex-1 py-1 text-[11px] font-medium text-muted-foreground',
              }}
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 max-[760px]:px-5">
          <span className="flex items-center gap-2 text-xs text-muted-foreground">
            <Clock className="size-4" />
            Time
          </span>
          <TimePicker value={time} onChange={setTime} disabled={!date} />
        </div>
      </div>
      <footer className="flex shrink-0 items-center gap-2 border-t border-border bg-secondary/30 px-4 py-3 max-[760px]:px-5 max-[760px]:pb-[max(12px,env(safe-area-inset-bottom))]">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="mr-auto px-2 text-xs text-muted-foreground"
          disabled={saving || !date}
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
          disabled={saving}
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
          aria-label={`Schedule ${task.title}`}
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
        side="left"
        onCloseAutoFocus={restoreFocus}
        align="center"
        sideOffset={10}
        collisionPadding={12}
        className="flex max-h-[min(600px,var(--radix-popover-content-available-height))] w-[432px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-xl p-0"
        aria-label={`Schedule ${task.title}`}
      >
        {content}
      </PopoverContent>
    </Popover>
  );
}
