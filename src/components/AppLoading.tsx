import { useSyncExternalStore } from 'react';
import {
  CalendarDays,
  FolderKanban,
  Inbox,
  PanelLeftOpen,
  Search,
} from '@/src/components/ui/icons';
import { dayKey, weekNumber, weekStart, shiftDay } from '@/src/lib/dates';

const rowWidths = ['w-[46%]', 'w-[63%]', 'w-[38%]', 'w-[54%]'];

const subscribe = () => () => {};
const serverDay = () => '';

export function AppLoading() {
  const today = useSyncExternalStore(subscribe, dayKey, serverDay);
  const week = today ? weekNumber(today) : '';
  const monday = today ? weekStart(today) : '';
  return (
    <div className="min-h-dvh bg-background" data-testid="workspace-loading">
      <output className="sr-only" aria-live="polite" aria-busy="true">
        Loading your workspace…
      </output>
      <div aria-hidden="true">
        <main className="mx-auto w-full max-w-[840px] px-10 pt-8 max-[1050px]:px-7 max-[760px]:px-4 max-[760px]:pt-5">
          <div className="flex h-8 items-center gap-3">
            <div className="grid size-8 place-items-center rounded-md bg-secondary text-muted-foreground max-[760px]:hidden">
              <PanelLeftOpen className="size-4" />
            </div>
            <CalendarDays className="size-6 text-muted-foreground max-[760px]:hidden" />
            <h1 className="text-[26px] font-[650] tracking-[-0.7px]">
              Week {week}
            </h1>
            <div className="ml-1 h-7 w-28 rounded-md bg-muted max-[400px]:w-20" />
            <div className="ml-auto size-8 rounded-md bg-muted" />
          </div>
          <div className="mt-6 grid grid-cols-7 border-y border-border py-3">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(
              (day, index) => {
                const date = monday ? shiftDay(monday, index) : '';
                return (
                  <div
                    key={day}
                    className="relative flex flex-col items-center gap-1 text-muted-foreground"
                  >
                    <span className="text-[10px] font-medium uppercase tracking-wide">
                      {day}
                    </span>
                    <span className="text-base font-medium tabular-nums">
                      {date ? Number(date.slice(-2)) : '–'}
                    </span>
                    {date && date === today && (
                      <span className="absolute -bottom-3 h-px w-8 bg-muted-foreground" />
                    )}
                  </div>
                );
              },
            )}
          </div>
          <div className="mt-5 h-2.5 w-20 rounded bg-muted" />
          <div className="motion-safe:animate-pulse">
            {rowWidths.map((width) => (
              <div
                key={width}
                className="flex h-14 items-center gap-3 border-b border-border/50 px-1"
              >
                <span className="size-4 rounded-[4px] border border-border" />
                <span className={`h-2.5 rounded bg-muted ${width}`} />
              </div>
            ))}
          </div>
          <p className="mt-6 text-center text-xs text-muted-foreground">
            Opening your workspace…
          </p>
        </main>
        <div className="fixed inset-x-0 bottom-0 hidden grid-cols-4 border-t border-border bg-background px-1 pb-[max(8px,env(safe-area-inset-bottom))] pt-2 max-[760px]:grid">
          {[
            { label: 'Someday', icon: Inbox },
            { label: 'Week', icon: CalendarDays },
            { label: 'Search', icon: Search },
            { label: 'Projects', icon: FolderKanban },
          ].map(({ label, icon: Icon }) => (
            <div
              key={label}
              className={`flex h-12 flex-col items-center justify-center gap-1 text-[11px] ${label === 'Week' ? 'text-foreground' : 'text-muted-foreground'}`}
            >
              <Icon className="size-5" />
              <span>{label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
