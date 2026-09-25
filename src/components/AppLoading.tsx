import {
  CalendarCheck,
  CalendarDays,
  FolderKanban,
  Inbox,
  Search,
  SpinnerGap,
} from '@/src/components/ui/icons';
import { dayKey, weekNumber } from '@/src/lib/dates';
import { Logo } from './Auth';

const rows = ['68%', '52%', '79%', '61%', '46%'];

export function AppLoading() {
  const week = weekNumber(dayKey());
  const navigation = [
    { label: 'Someday', icon: Inbox },
    { label: 'Today', icon: CalendarCheck },
    { label: `Week ${week}`, icon: CalendarDays },
  ];

  return (
    <div className="app-shell flex min-h-[100dvh] [--sidebar-width:248px] max-[1050px]:[--sidebar-width:232px] min-[1500px]:[--sidebar-width:260px] max-[760px]:[--sidebar-width:0px]">
      <output className="sr-only" aria-live="polite" aria-busy="true">
        Loading your workspace…
      </output>
      <div className="contents" aria-hidden="true">
        <aside className="fixed inset-y-0 left-0 hidden w-[var(--sidebar-width)] border-r border-[var(--sidebar-border)] bg-[var(--sidebar)] px-2.5 py-3 min-[761px]:block">
          <div className="flex h-full flex-col">
            <div className="flex h-10 items-center px-1">
              <Logo small />
            </div>
            <div className="loading-shape mt-2 h-9 rounded-md bg-[var(--secondary)]" />
            <div className="mt-1 flex h-9 items-center gap-2.5 px-2.5 text-[14px] text-muted-foreground">
              <Search className="size-[17px]" />
              Search
            </div>
            <nav className="mt-3 space-y-0.5">
              {navigation.map((item, index) => (
                <div
                  key={item.label}
                  className={`flex h-9 items-center gap-2.5 rounded-md px-2.5 text-[14px] ${index === 0 ? 'bg-accent text-foreground' : 'text-[color:var(--sidebar-foreground)]'}`}
                >
                  <item.icon className="size-[18px]" />
                  {item.label}
                </div>
              ))}
            </nav>
            <div className="mt-5 flex h-7 items-center gap-1.5 px-2 text-[11px] font-medium text-muted-foreground">
              <FolderKanban className="size-3.5" />
              Projects
            </div>
            <div className="mt-1 space-y-1 px-2.5">
              <span className="loading-shape h-4 w-[72%] rounded" />
              <span className="loading-shape h-4 w-[55%] rounded" />
              <span className="loading-shape h-4 w-[64%] rounded" />
            </div>
            <div className="mt-auto border-t border-[var(--sidebar-border)] pt-3">
              <span className="loading-shape h-8 w-full rounded-md" />
            </div>
          </div>
        </aside>

        <div className="ml-[var(--sidebar-width)] min-w-0 w-[calc(100%_-_var(--sidebar-width))] max-[760px]:ml-0 max-[760px]:w-full">
          <main className="mx-auto flex min-h-dvh w-full max-w-[960px] flex-col px-10 pb-8 pt-8 max-[1050px]:px-7 max-[760px]:px-4 max-[760px]:pb-32 max-[760px]:pt-5">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Inbox className="size-6 text-[color:var(--primary-text)] max-[760px]:hidden" />
                <h1 className="text-[26px] font-[650] tracking-[-0.7px]">
                  Someday
                </h1>
              </div>
              <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
                <SpinnerGap className="size-4 animate-spin" />
                <span className="max-[420px]:hidden">Loading workspace</span>
              </div>
            </div>

            <section className="mt-5">
              <div className="flex h-9 items-center border-b border-border text-[13px] text-muted-foreground">
                Tasks
              </div>
              {rows.map((width, index) => (
                <div
                  key={`${width}-${index}`}
                  className="flex min-h-12 items-center gap-3 border-b border-border"
                >
                  <span className="size-[18px] shrink-0 rounded-full border border-input" />
                  <span
                    className="loading-shape h-3.5 max-w-[460px] rounded"
                    style={{ width }}
                  />
                </div>
              ))}
            </section>
          </main>
        </div>

        <nav className="fixed inset-x-0 bottom-0 hidden grid-cols-5 border-t border-border bg-background px-1 pb-[max(8px,env(safe-area-inset-bottom))] pt-2 max-[760px]:grid">
          {[
            ...navigation,
            { label: 'Search', icon: Search },
            { label: 'Projects', icon: FolderKanban },
          ].map((item, index) => (
            <div
              key={item.label}
              className={`flex h-12 flex-col items-center justify-center gap-1 text-[11px] ${index === 0 ? 'text-[color:var(--primary-text)]' : 'text-muted-foreground'}`}
            >
              <item.icon className="size-5" />
              <span>{item.label}</span>
            </div>
          ))}
        </nav>
      </div>
    </div>
  );
}
