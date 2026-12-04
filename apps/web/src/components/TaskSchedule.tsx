import { mobileQuery } from '@/src/lib/responsive';
import { useStore } from '@/src/store';
import type { Task } from '@myactivity/shared/domain';
import {
  undatedTaskList,
  type UndatedTaskList,
} from '@myactivity/shared/domain/task-lists';
import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { Slot } from 'radix-ui';
import { updateTasks } from './task-actions';
import { Popover, PopoverAnchor } from './ui/popover';
import {
  DatePickerContent,
  DatePickerPopoverContent,
} from './DatePickerContent';
import { Sheet, SheetContent, SheetTitle, SheetDescription } from './ui/sheet';

function subscribeMobile(listener: () => void) {
  const query = window.matchMedia(mobileQuery);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}
const getMobile = () => window.matchMedia(mobileQuery).matches;
const serverMobile = () => false;

type ScheduleRequest = {
  date: string | undefined;
  label: string;
  noDateList: UndatedTaskList | null;
  saveDate: (date: string) => Promise<boolean>;
  anchor: HTMLElement;
  rect: DOMRect;
  menuItemRect?: DOMRect;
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
    (target: Task | Task[], anchor: HTMLElement, menuItemRect?: DOMRect) => {
      const tasks = Array.isArray(target) ? target : [target];
      const task = tasks[0];
      if (!task) return;
      const count = tasks.length;
      const title = count === 1 ? 'Schedule task' : `Schedule ${count} tasks`;
      const undatedList = undatedTaskList(task);
      openSchedule?.({
        date: tasks.every((item) => item.date === task.date)
          ? (task.date ?? '')
          : undefined,
        label: count === 1 ? `Schedule ${task.title}` : title,
        noDateList: tasks.every((item) => undatedTaskList(item) === undatedList)
          ? undatedList
          : null,
        saveDate(date) {
          const patch = { date: date || null, ...(date ? {} : { time: null }) };
          return count === 1
            ? useStore.getState().updateTask(task.id, patch)
            : updateTasks(new Set(tasks.map(({ id }) => id)), (item) => ({
                ...item,
                ...patch,
              }));
        },
        anchor,
        rect: anchor.getBoundingClientRect(),
        menuItemRect,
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
    current: {
      getBoundingClientRect: () =>
        request.menuItemRect ??
        (request.anchor.isConnected
          ? request.anchor.getBoundingClientRect()
          : request.rect),
      contextElement: request.anchor.isConnected ? request.anchor : undefined,
    },
  }));
  const mobile = useSyncExternalStore(subscribeMobile, getMobile, serverMobile);
  const [open, setOpen] = useState(true);
  const [date, setDate] = useState(request.date);
  const inFlight = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  function changeOpen(next: boolean) {
    if (saving) return;
    if (next) {
      setDate(request.date);
      setError(false);
    }
    setOpen(next);
    if (!next) onClose();
  }
  async function chooseDate(next: string) {
    if (inFlight.current) return;
    inFlight.current = true;
    setDate(next);
    setSaving(true);
    setError(false);
    let saved = false;
    try {
      saved = await request.saveDate(next);
    } catch {
      // Keep the attempted date selected if the local write could not queue.
    }
    inFlight.current = false;
    setSaving(false);
    if (saved) {
      setOpen(false);
      onClose();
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
    <DatePickerContent
      value={date}
      onChange={(date) => void chooseDate(date)}
      onClose={() => changeOpen(false)}
      disabled={saving}
      noDateList={request.noDateList}
      title={
        mobile ? (
          <SheetTitle className="text-sm font-semibold">When</SheetTitle>
        ) : undefined
      }
    >
      {mobile && (
        <SheetDescription className="sr-only">
          Choose a date for the selected tasks, or leave them without a date.
        </SheetDescription>
      )}
      {error && (
        <p
          role="alert"
          className="px-3 pb-2 text-xs text-destructive-foreground"
        >
          Couldn’t change the date. Choose a date to try again.
        </p>
      )}
    </DatePickerContent>
  );
  if (mobile)
    return (
      <Sheet open={open} onOpenChange={changeOpen}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          onCloseAutoFocus={restoreFocus}
          aria-label={request.label}
          aria-labelledby={undefined}
          className="max-h-[calc(100dvh-24px)] gap-0 overflow-hidden border-0 bg-(--ui-surface) p-0 pb-[env(safe-area-inset-bottom)]"
        >
          {content}
        </SheetContent>
      </Sheet>
    );
  return (
    <Popover open={open} onOpenChange={changeOpen}>
      <PopoverAnchor virtualRef={virtualAnchor} />
      <DatePickerPopoverContent
        align={request.menuItemRect ? 'start' : 'end'}
        onCloseAutoFocus={restoreFocus}
        aria-label={request.label}
      >
        {content}
      </DatePickerPopoverContent>
    </Popover>
  );
}
