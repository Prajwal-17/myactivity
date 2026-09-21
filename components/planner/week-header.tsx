'use client';
import { Calendar } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { monday, parseDate, shiftWeek } from '@/lib/tasks';
import { cn } from '@/lib/utils';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  UserRound,
} from 'lucide-react';
import { useEffect, useState } from 'react';

function weekNumber(week: string) {
  const d = parseDate(week);
  d.setDate(d.getDate() + 3);
  const first = new Date(d.getFullYear(), 0, 4, 12);
  return (
    1 +
    Math.round(
      (parseDate(monday(d)).getTime() - parseDate(monday(first)).getTime()) /
        604800000,
    )
  );
}
function weekRange(week: string) {
  const start = parseDate(week),
    end = parseDate(shiftWeek(week, 1));
  end.setDate(end.getDate() - 1);
  const month = (d: Date) => d.toLocaleDateString('en', { month: 'short' });
  return `${start.getDate()}${start.getMonth() === end.getMonth() ? '' : ' ' + month(start)}–${end.getDate()} ${month(end)}`;
}
export function WeekHeader({
  week,
  navigate,
  email,
  hideCompleted,
  setHideCompleted,
  signOut,
  view,
  setView,
}: {
  week: string;
  navigate: (week: string) => void;
  email: string;
  hideCompleted: boolean;
  setHideCompleted: React.Dispatch<React.SetStateAction<boolean>>;
  signOut: () => void;
  view: 'attention' | 'calendar';
  setView: (view: 'attention' | 'calendar') => void;
}) {
  const [accountOpen, setAccountOpen] = useState(false);
  const [weekPickerOpen, setWeekPickerOpen] = useState(false);
  const [runningWeek, setRunningWeek] = useState(() => monday());
  useEffect(() => {
    const refresh = () => setRunningWeek(monday());
    const timer = setInterval(refresh, 60_000);
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, []);
  return (
    <header className={cn('week-header')}>
      <div className={cn('week-heading')}>
        <h1 className={cn('font-semibold tracking-tight')}>
          {view === 'attention' ? (
            'Current'
          ) : (
            <Popover open={weekPickerOpen} onOpenChange={setWeekPickerOpen}>
              <PopoverTrigger
                aria-label="Choose a week"
                className="month-picker-trigger"
                title={`Week ${weekNumber(week)}`}
              >
                <span className="month-label-wide">
                  {parseDate(week).toLocaleDateString('en', {
                    month: 'long',
                    year: 'numeric',
                  })}
                </span>
                <span className="month-label-compact">
                  {parseDate(week).toLocaleDateString('en', {
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
              </PopoverTrigger>
              <PopoverContent
                align="start"
                className="w-auto p-2 bg-popover border-border"
              >
                <Calendar
                  mode="single"
                  weekStartsOn={1}
                  selected={parseDate(week)}
                  defaultMonth={parseDate(week)}
                  onSelect={(date) => {
                    if (date) {
                      navigate(monday(date));
                      setWeekPickerOpen(false);
                    }
                  }}
                />
              </PopoverContent>
            </Popover>
          )}
        </h1>
        {view === 'calendar' && (
          <p className="selected-week-number">Week {weekNumber(week)}</p>
        )}
      </div>
      <nav className={cn('week-navigation')} aria-label="Week navigation">
        <div className="planner-view-switch" aria-label="Planner view">
          <button
            className={view === 'attention' ? 'selected' : ''}
            onClick={() => setView('attention')}
          >
            Current
          </button>
          <button
            className={view === 'calendar' ? 'selected' : ''}
            onClick={() => setView('calendar')}
          >
            Dates
          </button>
        </div>
        {view === 'calendar' && (
          <button
            className={cn(
              'icon-button today-button',
              week === runningWeek && 'is-current',
            )}
            aria-label={`Back to current week, W-${weekNumber(runningWeek)}`}
            title={`Back to this week · Week ${weekNumber(runningWeek)} · ${weekRange(runningWeek)}`}
            onClick={() => navigate(runningWeek)}
          >
            <span className="current-week-icon" aria-hidden="true">
              <CalendarIcon size={24} strokeWidth={1.6} />
              <span className="current-week-number">
                {weekNumber(runningWeek)}
              </span>
            </span>
          </button>
        )}
        <Popover open={accountOpen} onOpenChange={setAccountOpen}>
          <PopoverTrigger
            className="icon-button account-button"
            aria-label="Account"
          >
            <UserRound size={21} strokeWidth={1.8} />
          </PopoverTrigger>
          <PopoverContent align="end" className={cn('account-menu')}>
            <span>{email}</span>
            {view === 'calendar' && (
              <button onClick={() => setHideCompleted((v) => !v)}>
                {hideCompleted ? 'Show completed' : 'Hide completed'}
              </button>
            )}
            <button
              onClick={() => {
                signOut();
              }}
            >
              Sign out
            </button>
          </PopoverContent>
        </Popover>
        {view === 'calendar' && (
          <>
            <button
              className="icon-button"
              aria-label="Previous week"
              onClick={() => navigate(shiftWeek(week, -1))}
            >
              <ChevronLeft size={21} />
            </button>
            <button
              className="icon-button"
              aria-label="Next week"
              onClick={() => navigate(shiftWeek(week, 1))}
            >
              <ChevronRight size={21} />
            </button>
          </>
        )}
      </nav>
    </header>
  );
}
