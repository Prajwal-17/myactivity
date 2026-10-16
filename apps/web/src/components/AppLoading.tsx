import { useSyncExternalStore } from 'react';
import {
  ArrowsInLineVertical,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  FlagBanner,
  Folder,
  Hash,
  Inbox,
  MoreHorizontal,
  Notebook,
  PanelLeftOpen,
  Plus,
  UserRound,
} from '@/src/components/ui/icons';
import {
  APP_TIME_ZONE,
  dateObject,
  dayKey,
  shiftDay,
  weekNumber,
  weekStart,
} from '@myactivity/shared/domain/dates';
import { cn } from '@/src/lib/utils';

const rowWidths = [
  'w-[46%]',
  'w-[63%]',
  'w-[38%]',
  'w-[54%]',
  'w-[42%]',
  'w-[58%]',
];
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const subscribe = () => () => {};
const serverDay = () => '';

function LoadingBar({ className = '' }: { className?: string }) {
  return (
    <span
      className={cn('block h-2.5 rounded-sm bg-muted-foreground/15', className)}
    />
  );
}

export function AppLoading({ selectedDate }: { selectedDate?: string }) {
  const currentDay = useSyncExternalStore(subscribe, dayKey, serverDay);
  const today = selectedDate ?? currentDay;
  const week = today ? weekNumber(today) : '';
  const monday = today ? weekStart(today) : '';
  const sunday = monday ? shiftDay(monday, 6) : '';
  const range = monday
    ? `${dateObject(monday).toLocaleDateString('en-US', { month: 'short', timeZone: APP_TIME_ZONE })} ${Number(monday.slice(-2))}–${monday.slice(0, 7) === sunday.slice(0, 7) ? Number(sunday.slice(-2)) : dateObject(sunday).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: APP_TIME_ZONE })}`
    : '';

  return (
    <div className="min-h-dvh bg-background" data-testid="workspace-loading">
      <output className="sr-only" aria-live="polite" aria-busy="true">
        Loading your workspace…
      </output>
      <div aria-hidden="true">
        <main className="mx-auto flex min-h-dvh w-full max-w-[840px] flex-col px-10 pb-8 pt-8 max-[1050px]:px-7 max-[760px]:px-4 max-[760px]:pb-32 max-[760px]:pt-5">
          <div
            data-loading-header
            className="flex items-center justify-between gap-4 pb-6 max-[760px]:gap-2 max-[760px]:pb-4"
          >
            <div className="flex min-w-0 items-center gap-[13px] max-[760px]:gap-1.5">
              <span className="-ml-1 grid size-8 shrink-0 place-items-center rounded-md bg-secondary text-muted-foreground max-[760px]:hidden">
                <PanelLeftOpen size={18} />
              </span>
              <CalendarDays className="size-[26px] shrink-0 text-primary-text max-[760px]:hidden" />
              <h1
                data-loading-week={week || undefined}
                className="shrink-0 whitespace-nowrap text-[26px] font-[650] leading-[1.3] tracking-[-0.7px] max-[760px]:text-[25px] max-[350px]:text-[23px]"
              >
                Week{' '}
                {week || (
                  <LoadingBar className="inline-block h-5 w-[2ch] align-middle" />
                )}
              </h1>
              <div
                data-loading-week-navigator
                className="flex h-8 shrink-0 items-center gap-0.5 rounded-lg border border-border bg-card p-0.5 max-[760px]:hidden"
              >
                <span className="grid size-6 place-items-center text-muted-foreground">
                  <ChevronLeft className="size-3.5" />
                </span>
                <span className="flex h-6 items-center px-2 text-[11px] font-medium tabular-nums text-primary-text">
                  {range || <LoadingBar className="w-12" />}
                </span>
                <span className="grid size-6 place-items-center text-muted-foreground">
                  <ChevronRight className="size-3.5" />
                </span>
              </div>
              <div className="ml-0.5 flex shrink-0 gap-0.5 text-muted-foreground">
                {[FlagBanner, Notebook].map((Icon, index) => (
                  <span
                    key={index}
                    className="grid size-8 place-items-center max-[760px]:size-7 max-[350px]:size-[26px]"
                  >
                    <Icon className="size-[17px]" />
                  </span>
                ))}
              </div>
            </div>
            <div className="flex shrink-0 gap-2 text-muted-foreground max-[760px]:gap-1">
              {[ArrowsInLineVertical, MoreHorizontal].map((Icon, index) => (
                <span
                  key={index}
                  className="grid size-8 place-items-center rounded-lg border border-border/60 bg-secondary/50 max-[760px]:size-9 max-[350px]:size-8"
                >
                  <Icon size={19} />
                </span>
              ))}
            </div>
          </div>
          <div className="min-w-0 min-[761px]:grid min-[761px]:grid-cols-[104px_minmax(0,1fr)] min-[761px]:items-start min-[761px]:gap-8 min-[761px]:border-t min-[761px]:border-border min-[761px]:pt-6">
            <div className="relative overflow-hidden border-y border-border max-[760px]:mx-1 min-[761px]:border-0 min-[761px]:overflow-visible">
              <div
                data-loading-days
                className="grid min-w-0 grid-cols-7 gap-1.5 py-2 max-[760px]:gap-0.5 max-[760px]:py-1.5 max-[390px]:gap-0 min-[761px]:grid-cols-1 min-[761px]:gap-2 min-[761px]:py-0"
              >
                {weekdays.map((day, index) => {
                  const date = monday ? shiftDay(monday, index) : '';
                  const selected = Boolean(date && date === today);
                  return (
                    <div
                      key={day}
                      data-loading-date={date || undefined}
                      data-selected={selected || undefined}
                      className={`relative flex h-[46px] min-h-10 min-w-0 flex-col items-center justify-center rounded-lg px-1 py-1 max-[760px]:h-11 min-[761px]:h-12 min-[761px]:flex-row min-[761px]:justify-between min-[761px]:gap-2 min-[761px]:px-3 ${selected ? 'text-primary-text min-[761px]:bg-primary-soft' : 'text-muted-foreground'}`}
                    >
                      <span className="text-[9px] font-[650] uppercase leading-[14px] tracking-[0.09em] min-[761px]:text-[11px] min-[761px]:font-medium min-[761px]:tracking-[0.025em]">
                        {day}
                      </span>
                      <span
                        className={`block pt-1 text-[16px] leading-5 tabular-nums max-[760px]:pt-0.5 min-[761px]:pt-0 min-[761px]:text-[17px] ${selected ? 'font-[700]' : 'font-[550]'}`}
                      >
                        {date ? (
                          Number(date.slice(-2))
                        ) : (
                          <LoadingBar className="my-1 h-3 w-3" />
                        )}
                      </span>
                      {selected && (
                        <span className="absolute -bottom-[7px] left-[30%] right-[30%] h-0.5 bg-primary-text min-[761px]:hidden" />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
            <div data-loading-tasks className="min-w-0">
              <h2 className="px-1 pb-4 text-[22px] font-semibold leading-[30px] tracking-[-0.025em] max-[760px]:hidden">
                {today ? (
                  dateObject(today).toLocaleDateString('en-US', {
                    weekday: 'long',
                    month: 'long',
                    day: 'numeric',
                    timeZone: APP_TIME_ZONE,
                  })
                ) : (
                  <LoadingBar className="my-2 h-3.5 w-52" />
                )}
              </h2>
              <div className="mt-3 motion-safe:animate-pulse min-[761px]:mt-0">
                <div className="flex items-center gap-1.5 px-1 pb-1 text-muted-foreground min-[761px]:pb-2">
                  <Hash className="size-3" />
                  <span className="flex h-[18px] items-center min-[761px]:h-[19.5px]">
                    <LoadingBar className="h-2 w-14" />
                  </span>
                </div>
                <div className="pl-2">
                  {rowWidths.map((width) => (
                    <div
                      key={width}
                      data-loading-task-row
                      className="grid h-[49px] grid-cols-[18px_18px_minmax(0,1fr)] items-start gap-1.5 border-b border-border py-2 last:border-b-transparent max-[760px]:h-[53px] max-[760px]:grid-cols-[16px_18px_minmax(0,1fr)] max-[760px]:py-2.5"
                    >
                      <span />
                      <span className="mt-[7px] size-[18px] rounded-[4px] border border-control-border" />
                      <span
                        data-loading-task-heading
                        className="flex h-8 min-w-0 items-center"
                      >
                        <LoadingBar className={width} />
                      </span>
                    </div>
                  ))}
                </div>
                <div
                  data-loading-inline-add
                  className="mt-7 flex items-center gap-2 px-2 text-muted-foreground max-[760px]:hidden"
                >
                  <Plus className="size-4" />
                  <LoadingBar className="w-16" />
                </div>
              </div>
            </div>
          </div>
        </main>
        <div
          data-loading-fab
          className="fixed bottom-[calc(72px_+_env(safe-area-inset-bottom))] right-4 hidden size-12 place-items-center rounded-full bg-muted-foreground/15 text-muted-foreground max-[760px]:grid"
        >
          <Plus size={23} />
        </div>
        <div
          data-loading-mobile-nav
          className="fixed inset-x-0 bottom-0 hidden grid-cols-4 border-t border-border bg-sidebar px-1 pb-[max(7px,env(safe-area-inset-bottom))] pt-1.5 max-[760px]:grid"
        >
          {[
            { label: 'Someday', icon: Inbox },
            { label: `Week ${week}`, icon: CalendarDays },
            { label: 'Projects', icon: Folder },
            { label: 'Profile', icon: UserRound },
          ].map(({ label, icon: Icon }, index) => (
            <div
              key={index}
              data-loading-nav-item
              className={`flex h-12 flex-col items-center justify-center gap-1 rounded-md text-[11px] font-medium ${index === 1 ? 'bg-accent text-primary-text' : 'text-muted-foreground'}`}
            >
              <Icon size={20} />
              <span>{label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
