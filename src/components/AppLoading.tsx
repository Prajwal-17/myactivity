import {
  CalendarCheck,
  CalendarDays,
  FolderKanban,
  Inbox,
  Search,
} from 'lucide-react';
import { Logo } from './Auth';

const taskWidths = ['72%', '54%', '81%', '63%', '46%', '76%'];

export function AppLoading() {
  return (
    <div
      className="app-shell flex min-h-[100dvh] [--sidebar-width:232px] max-[1050px]:[--sidebar-width:220px] min-[1500px]:[--sidebar-width:264px] max-[760px]:[--sidebar-width:0px]"
      role="status"
      aria-live="polite"
      aria-label="Loading your workspace"
      aria-busy="true"
    >
      <span className="sr-only">Loading your workspace…</span>
      <div className="contents" aria-hidden="true">
        <aside className="fixed inset-y-0 left-0 z-[20] hidden w-[var(--sidebar-width)] overflow-hidden border-r border-[var(--sidebar-border)] bg-[var(--sidebar)] min-[761px]:block">
          <div className="flex h-dvh flex-col gap-0 overflow-hidden p-[22px_12px_16px]">
            <div className="flex min-h-[54px] items-center px-[6px] pb-[24px]">
              <Logo small />
            </div>
            <div className="loading-shape h-[40px] rounded-[8px] bg-[var(--primary-soft)]" />
            <div className="loading-shape mt-[8px] h-[40px] rounded-[8px]" />
            <nav className="mt-[18px] flex flex-col gap-[2px]">
              {[
                { label: 'Inbox', icon: Inbox, active: true },
                { label: 'Today', icon: CalendarCheck, active: false },
                { label: 'Upcoming', icon: CalendarDays, active: false },
              ].map((item) => (
                <div
                  key={item.label}
                  className={
                    item.active
                      ? 'flex min-h-[40px] items-center gap-[11px] rounded-[8px] bg-[var(--primary-soft)] px-[11px] text-[14px] text-[color:var(--primary-text)]'
                      : 'flex min-h-[40px] items-center gap-[11px] rounded-[8px] px-[11px] text-[14px] text-[var(--sidebar-foreground)]'
                  }
                >
                  <item.icon size={18} strokeWidth={1.7} />
                  <span>{item.label}</span>
                </div>
              ))}
            </nav>
            <div className="mt-[25px] flex items-center justify-between px-[8px]">
              <span className="text-[11px] font-medium uppercase tracking-[0.09em] text-muted-foreground">
                Projects
              </span>
              <FolderKanban size={15} className="text-muted-foreground" />
            </div>
            <div className="mt-[16px] flex flex-col gap-[16px] px-[9px]">
              <span className="loading-shape h-[12px] w-[72%] rounded-[4px]" />
              <span className="loading-shape h-[12px] w-[58%] rounded-[4px]" />
              <span className="loading-shape h-[12px] w-[67%] rounded-[4px]" />
            </div>
          </div>
        </aside>

        <div className="ml-[var(--sidebar-width)] w-[calc(100%_-_var(--sidebar-width))] min-w-0 max-[760px]:ml-0 max-[760px]:w-full">
          <main className="mx-auto flex min-h-dvh w-full max-w-[960px] flex-col px-10 pb-8 pt-8 max-[1050px]:px-7 max-[760px]:px-4 max-[760px]:pb-40 max-[760px]:pt-5">
            <div className="flex items-center justify-between gap-4">
              <div className="flex min-h-[36px] items-center gap-[13px]">
                <Inbox
                  className="text-[color:var(--primary-text)] max-[760px]:hidden"
                  size={25}
                  strokeWidth={1.6}
                />
                <h1 className="text-[26px] font-[650] tracking-[-0.7px] max-[760px]:text-[25px]">
                  Inbox
                </h1>
              </div>
              <div className="flex items-center gap-2">
                <span className="loading-shape h-[32px] w-[82px] rounded-[7px]" />
                <span className="loading-shape size-[32px] rounded-[8px] max-[760px]:hidden" />
              </div>
            </div>

            <section className="mt-5" aria-hidden="true">
              <div className="flex items-center justify-between border-b border-border pb-2 text-muted-foreground">
                <div className="flex items-center gap-2">
                  <h2 className="text-[14px] font-medium">Tasks</h2>
                  <span className="loading-shape h-[19px] w-[24px] rounded-[5px]" />
                </div>
                <Search size={15} className="opacity-60" />
              </div>
              <div className="flex flex-col">
                {taskWidths.map((width, index) => (
                  <div
                    key={width}
                    className="flex min-h-[44px] items-start gap-[11px] border-b border-border py-[14px] pl-[1px]"
                  >
                    <span className="mt-[2px] size-[17px] shrink-0 rounded-full border border-input" />
                    <span
                      className="loading-shape mt-[4px] h-[13px] max-w-[420px] rounded-[4px]"
                      style={{ width }}
                    />
                  </div>
                ))}
              </div>
              <div className="mt-[20px] flex items-center gap-[11px] pl-[28px]">
                <span className="size-[14px] rounded-full bg-[var(--primary-soft)]" />
                <span className="loading-shape h-[12px] w-[84px] rounded-[4px]" />
              </div>
            </section>
          </main>
        </div>

        <div className="fixed bottom-[calc(88px_+_env(safe-area-inset-bottom))] right-[20px] z-[34] hidden size-[52px] items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_6px_20px_oklch(0.05_0_0_/_0.4)] max-[760px]:flex">
          <span className="text-[28px] leading-none">+</span>
        </div>
        <nav className="fixed inset-x-0 bottom-0 z-[35] hidden grid-cols-5 border-t border-border bg-background p-[8px_5px_max(9px,_env(safe-area-inset-bottom))] max-[760px]:grid">
          {[
            { label: 'Inbox', icon: Inbox, active: true },
            { label: 'Today', icon: CalendarCheck, active: false },
            { label: 'Upcoming', icon: CalendarDays, active: false },
            { label: 'Search', icon: Search, active: false },
            { label: 'Projects', icon: FolderKanban, active: false },
          ].map((item) => (
            <div
              key={item.label}
              className={
                item.active
                  ? 'flex h-[54px] flex-col items-center justify-center gap-[5px] rounded-[9px] bg-[var(--accent)] text-[12px] text-[color:var(--primary-text)]'
                  : 'flex h-[54px] flex-col items-center justify-center gap-[5px] rounded-[9px] text-[12px] text-muted-foreground'
              }
            >
              <item.icon size={21} strokeWidth={1.8} />
              <span>{item.label}</span>
            </div>
          ))}
        </nav>
      </div>
    </div>
  );
}
