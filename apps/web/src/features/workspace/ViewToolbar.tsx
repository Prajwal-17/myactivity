import type { ReactNode } from 'react';
import { Button } from '@/src/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/src/components/ui/tooltip';
import {
  ChevronLeft,
  ChevronRight,
  Columns3,
  List,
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
  isCurrentCalendarPeriod,
  stepCalendarDate,
  type CalendarView,
  type WeekLayout,
} from '@/src/features/calendar/view-state';

/* View toolbar (plans/02 §1): Today + period stepping on the left, the period
 * label center-left, and the D W M A view switcher and hide-completed toggle on the right. Canvas plane, above the main content. */

const viewSwitcher: Array<{ view: CalendarView; label: string; hint: string }> =
  [
    { view: 'day', label: 'D', hint: 'Day view' },
    { view: 'week', label: 'W', hint: 'Week view' },
    { view: 'month', label: 'M', hint: 'Month view' },
    { view: 'agenda', label: 'A', hint: 'Agenda view' },
  ];

export function ViewToolbar({
  controls,
  leading,
  boardPage = false,
  mobile,
  view,
  date,
  todayKey,
  onView,
  onDate,
  hideCompleted,
  setHideCompleted,
  weekLayout,
  onWeekLayout,
}: {
  controls: ReactNode;
  leading?: ReactNode;
  boardPage?: boolean;
  mobile: boolean;
  view: CalendarView;
  date: string;
  todayKey: string;
  onView: (view: CalendarView) => void;
  onDate: (date: string) => void;
  hideCompleted: boolean;
  setHideCompleted: (hidden: boolean) => void;
  weekLayout?: WeekLayout;
  onWeekLayout?: (layout: WeekLayout) => void;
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
  const atToday = isCurrentCalendarPeriod(view, date, todayKey);
  return (
    <div
      data-view-toolbar
      className="flex min-h-[56px] shrink-0 flex-wrap items-center gap-2 px-4 py-2 max-[760px]:px-3"
    >
      {leading}
      <span className="flex items-center">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="size-8 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground max-[760px]:size-11"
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
              className="size-8 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground max-[760px]:size-11"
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
      <h1 className="min-w-0 truncate text-[15px] font-semibold leading-5 text-foreground">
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
        </>
      )}
      {!atToday && (
        <Button
          variant="secondary"
          size="sm"
          className="h-7 px-2.5 text-xs"
          onClick={() => onDate(todayKey)}
          aria-label={view === 'week' ? 'Jump to this week' : 'Go to today'}
        >
          Today
        </Button>
      )}
      <div className="ms-auto flex items-center gap-1">
        {boardPage && weekLayout && onWeekLayout && (
          <nav
            className="flex items-center gap-0.5 rounded-md bg-muted/70 p-0.5"
            aria-label="Week task layout"
          >
            {(
              [
                { value: 'board', label: 'Board view', Icon: Columns3 },
                { value: 'list', label: 'List view', Icon: List },
              ] as const
            ).map(({ value, label: layoutLabel, Icon }) => (
              <Button
                key={value}
                variant="ghost"
                size="icon-sm"
                className={cn(
                  'size-8 text-muted-foreground max-[760px]:size-11',
                  weekLayout === value &&
                    'bg-secondary text-foreground hover:bg-secondary',
                )}
                aria-label={layoutLabel}
                aria-pressed={weekLayout === value}
                onClick={() => onWeekLayout(value)}
              >
                <Icon className="size-4" />
              </Button>
            ))}
          </nav>
        )}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="size-8 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground max-[760px]:size-11"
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
            className="flex items-center gap-0.5 rounded-md bg-muted/70 p-0.5"
            aria-label="Calendar view"
          >
            {viewSwitcher.map(({ view: itemView, label: itemLabel, hint }) => (
              <Button
                key={itemView}
                variant="ghost"
                className={cn(
                  'h-7 w-7 rounded-sm p-0 text-[12px] font-medium text-muted-foreground hover:text-foreground',
                  view === itemView &&
                    'bg-secondary text-foreground hover:bg-secondary',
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
