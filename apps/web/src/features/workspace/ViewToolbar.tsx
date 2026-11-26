import type { ReactNode } from 'react';
import { WeeklyNotes } from '@/src/components/WeeklyNotes';
import { Button } from '@/src/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/src/components/ui/tooltip';
import {
  ChevronLeft,
  ChevronRight,
  PanelRight,
  SquareCheck,
} from '@/src/components/ui/icons';
import { Kbd } from '@/src/components/ui/kbd';
import {
  APP_TIME_ZONE,
  dateObject,
  shiftDay,
  startOfMonthKey,
  weekNumber,
  weekStart,
} from '@myactivity/shared/domain/dates';
import { cn } from '@/src/lib/utils';
import {
  stepCalendarDate,
  type CalendarView,
} from '@/src/features/calendar/view-state';

/* View toolbar (plans/02 §1): Today + period stepping on the left, the period
 * label center-left, and the D W M A view switcher, Tasks panel toggle and
 * hide-completed toggle on the right. Canvas plane, above the main content. */

const viewSwitcher: Array<{ view: CalendarView; label: string; hint: string }> =
  [
    { view: 'day', label: 'D', hint: 'Day view' },
    { view: 'week', label: 'W', hint: 'Week view' },
    { view: 'month', label: 'M', hint: 'Month view' },
    { view: 'agenda', label: 'A', hint: 'Agenda view' },
  ];

export function ViewToolbar({
  controls,
  boardPage = false,
  mobile,
  view,
  date,
  todayKey,
  onView,
  onDate,
  hideCompleted,
  setHideCompleted,
  tasksPanelOpen,
  toggleTasksPanel,
}: {
  controls: ReactNode;
  boardPage?: boolean;
  mobile: boolean;
  view: CalendarView;
  date: string;
  todayKey: string;
  onView: (view: CalendarView) => void;
  onDate: (date: string) => void;
  hideCompleted: boolean;
  setHideCompleted: (hidden: boolean) => void;
  tasksPanelOpen: boolean;
  toggleTasksPanel: () => void;
}) {
  const weekStartDate = weekStart(date);
  const weekEndDate = shiftDay(weekStartDate, 6);
  const format = (key: string, options: Intl.DateTimeFormatOptions) =>
    dateObject(key).toLocaleDateString('en-US', {
      ...options,
      timeZone: APP_TIME_ZONE,
    });
  const label =
    view === 'day'
      ? format(date, { weekday: 'long', month: 'long', day: 'numeric' })
      : view === 'week'
        ? `${format(weekStartDate, { month: 'short', day: 'numeric' })} – ${format(
            weekEndDate,
            {
              month:
                weekStartDate.slice(0, 7) === weekEndDate.slice(0, 7)
                  ? undefined
                  : 'short',
              day: 'numeric',
            },
          )}`
        : view === 'month'
          ? format(startOfMonthKey(date), {
              month: 'long',
              year: 'numeric',
            })
          : 'Coming up';
  const atToday =
    view === 'week'
      ? todayKey >= weekStartDate && todayKey <= weekEndDate
      : date === todayKey;
  return (
    <div
      data-view-toolbar
      className="flex flex-wrap items-center gap-2 px-4 py-3 max-[760px]:px-3 max-[760px]:py-2"
    >
      <Button
        variant="ghost"
        className={cn(
          'h-8 rounded-full border border-border px-3.5 text-[13px] font-medium text-foreground hover:bg-accent',
          atToday && 'border-transparent bg-muted',
        )}
        onClick={() => onDate(todayKey)}
        aria-label={view === 'week' ? 'Jump to this week' : 'Go to today'}
      >
        Today
      </Button>
      <span className="flex items-center">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="size-8 rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
              aria-label="Previous period"
              onClick={() => onDate(stepCalendarDate(view, date, -1))}
            >
              <ChevronLeft className="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" sideOffset={6}>
            Previous (K)
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="size-8 rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
              aria-label="Next period"
              onClick={() => onDate(stepCalendarDate(view, date, 1))}
            >
              <ChevronRight className="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" sideOffset={6}>
            Next (J)
          </TooltipContent>
        </Tooltip>
      </span>
      <h1 className="min-w-0 truncate text-[20px] font-semibold leading-[1.25] tracking-[-0.3px] text-foreground">
        {boardPage && 'Next 7 days · '}
        {label}
      </h1>
      {view === 'week' && (
        <>
          <span
            className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground"
            aria-label={`Week ${weekNumber(date)}`}
          >
            W{weekNumber(date)}
          </span>
          <WeeklyNotes
            key={weekStartDate}
            weekStart={weekStartDate}
            weekLabel={`Week ${weekNumber(date)}`}
          />
        </>
      )}
      <div className="ms-auto flex items-center gap-1">
        {!boardPage && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-8 rounded-full text-muted-foreground hover:bg-accent hover:text-foreground data-[state=closed]:text-muted-foreground"
                aria-label={
                  tasksPanelOpen ? 'Close Tasks panel' : 'Open Tasks panel'
                }
                aria-pressed={tasksPanelOpen}
                onClick={toggleTasksPanel}
              >
                <PanelRight className="size-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={6}>
              Tasks panel (Alt T)
            </TooltipContent>
          </Tooltip>
        )}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="size-8 rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
              aria-label={
                hideCompleted ? 'Show completed tasks' : 'Hide completed tasks'
              }
              aria-pressed={hideCompleted}
              onClick={() => setHideCompleted(!hideCompleted)}
            >
              <SquareCheck className="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" sideOffset={6}>
            {hideCompleted ? 'Show completed' : 'Hide completed'}
          </TooltipContent>
        </Tooltip>
        {!mobile && !boardPage && (
          <nav
            className="flex items-center gap-0.5 rounded-full bg-muted p-0.5"
            aria-label="Calendar view"
          >
            {viewSwitcher.map(({ view: itemView, label: itemLabel, hint }) => (
              <Button
                key={itemView}
                variant="ghost"
                className={cn(
                  'h-7 w-7 rounded-full p-0 text-[12px] font-medium text-muted-foreground hover:text-foreground',
                  view === itemView &&
                    'bg-background text-foreground shadow-xs hover:bg-background',
                )}
                aria-label={hint}
                aria-pressed={view === itemView}
                onClick={() => onView(itemView)}
              >
                {itemLabel}
              </Button>
            ))}
          </nav>
        )}
        {controls}
        <Kbd className="sr-only">D W M A switch views</Kbd>
      </div>
    </div>
  );
}
