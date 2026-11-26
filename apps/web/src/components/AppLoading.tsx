import { PanelLeftOpen, Plus, UserRound } from '@/src/components/ui/icons';
import { cn } from '@/src/lib/utils';

/* Cold-boot skeleton shaped like the calendar shell (plans/01, plans/02 §1):
   the chrome "L" (top bar + sidebar) on the sunken rail, a view toolbar, and a
   week time-grid on the canvas. Loading only ever appears here — view switches
   render instantly from the local snapshot. */

function Bar({ className = '' }: { className?: string }) {
  return (
    <span
      className={cn('block h-2.5 rounded-full bg-muted', className)}
      aria-hidden="true"
    />
  );
}

const navRows = [
  { active: true, width: 'w-16' },
  { active: false, width: 'w-20' },
  { active: false, width: 'w-14' },
  { active: false, width: 'w-[72px]' },
  { active: false, width: 'w-[62px]' },
];
const blockRows: Array<Array<{ top: number; height: number; width: string }>> = [
  [
    { top: 8, height: 44, width: 'w-[78%]' },
    { top: 14, height: 36, width: 'w-[60%]' },
  ],
  [{ top: 30, height: 56, width: 'w-[84%]' }],
  [],
  [
    { top: 6, height: 30, width: 'w-[70%]' },
    { top: 40, height: 46, width: 'w-[88%]' },
    { top: 48, height: 34, width: 'w-[52%]' },
  ],
  [{ top: 20, height: 64, width: 'w-[74%]' }],
  [],
  [{ top: 12, height: 40, width: 'w-[66%]' }],
];

export function AppLoading() {
  return (
    <div
      className="min-h-dvh bg-background"
      data-testid="workspace-loading"
    >
      <output className="sr-only" aria-live="polite" aria-busy="true">
        Loading your workspace…
      </output>
      <div aria-hidden="true">
        {/* Top bar (rail plane) */}
        <header
          data-loading-header
          className="fixed inset-x-0 top-0 z-30 flex h-12 items-center gap-3 bg-sidebar px-3 [border-bottom:1px_solid_var(--sidebar-border)]"
        >
          <span className="grid size-8 shrink-0 place-items-center rounded-full text-sidebar-foreground">
            <PanelLeftOpen size={18} />
          </span>
          <span className="text-[15px] font-[650] tracking-[-0.3px] text-foreground">
            MyActivity
          </span>
          <span className="mx-auto hidden h-9 w-[min(560px,42vw)] items-center rounded-full bg-muted px-4 min-[761px]:flex">
            <Bar className="w-28" />
          </span>
          <span className="ms-auto flex items-center gap-2 min-[761px]:ms-0">
            <span className="grid size-8 place-items-center rounded-full bg-muted">
              <Bar className="w-4" />
            </span>
            <span className="grid size-8 place-items-center rounded-full bg-muted text-sidebar-foreground">
              <UserRound size={16} />
            </span>
          </span>
        </header>
        <div className="flex min-h-dvh pt-12">
          {/* Sidebar (sunken rail) */}
          <aside className="fixed inset-y-0 left-0 top-12 z-20 hidden w-[260px] flex-col gap-4 overflow-hidden bg-sidebar p-3 [border-right:1px_solid_var(--sidebar-border)] max-[760px]:hidden min-[761px]:flex">
            <div className="flex items-center gap-2.5 px-2">
              <span className="size-8 shrink-0 rounded-full bg-muted" />
              <span className="flex flex-1 flex-col gap-1.5">
                <Bar className="w-20" />
                <Bar className="h-2 w-28" />
              </span>
            </div>
            <div className="grid grid-cols-7 gap-1.5 px-1">
              {Array.from({ length: 35 }, (_, index) => (
                <span
                  key={index}
                  className={cn(
                    'grid h-7 place-items-center rounded-full',
                    index === 12 ? 'bg-primary-soft' : 'bg-transparent',
                  )}
                >
                  <Bar className="h-1.5 w-1.5 rounded-full" />
                </span>
              ))}
            </div>
            <nav className="flex flex-col gap-1">
              {navRows.map((row, index) => (
                <span
                  key={index}
                  className={cn(
                    'flex h-8 items-center gap-2.5 rounded-full px-2.5',
                    row.active && 'bg-secondary',
                  )}
                >
                  <Bar className="h-3 w-3 rounded-sm" />
                  <Bar className={cn('h-2', row.width)} />
                  <Bar className="ms-auto h-2 w-5" />
                </span>
              ))}
            </nav>
            <div className="mt-auto flex flex-col gap-3">
              <span className="grid h-9 place-items-center rounded-full bg-primary">
                <Bar className="h-2.5 w-20 bg-primary-soft" />
              </span>
            </div>
          </aside>
          {/* View toolbar + time-grid canvas */}
          <main className="flex min-w-0 flex-1 flex-col min-[761px]:ml-[260px]">
            <div className="flex h-14 items-center gap-3 px-4">
              <Bar className="h-7 w-[72px] rounded-full bg-muted" />
              <Bar className="h-6 w-5 rounded-full bg-muted" />
              <Bar className="h-6 w-5 rounded-full bg-muted" />
              <Bar className="h-3.5 w-44" />
              <span className="ms-auto flex items-center gap-2">
                {['D', 'W', 'M', 'A'].map((label, index) => (
                  <span
                    key={label}
                    className={cn(
                      'grid h-7 w-7 place-items-center rounded-full text-[12px] font-medium',
                      index === 1
                        ? 'bg-secondary text-foreground'
                        : 'text-muted-foreground',
                    )}
                  >
                    {label}
                  </span>
                ))}
              </span>
            </div>
            <div className="mx-4 mb-4 flex h-8 items-center gap-2 [border-bottom:1px_solid_var(--border)]">
              {Array.from({ length: 7 }, (_, index) => (
                <span
                  key={index}
                  className="flex flex-1 flex-col items-center gap-1"
                >
                  <Bar className="h-2 w-8" />
                  {index === 2 ? (
                    <span className="grid size-6 place-items-center rounded-full bg-primary">
                      <Bar className="h-2 w-2 bg-primary-soft" />
                    </span>
                  ) : (
                    <Bar className="h-2.5 w-3" />
                  )}
                </span>
              ))}
            </div>
            <div className="relative mx-4 mb-6 min-h-0 flex-1 overflow-hidden">
              <div className="grid h-full grid-cols-[56px_repeat(7,1fr)] grid-rows-1">
                <div className="flex flex-col justify-between py-2 pe-2 text-end text-[11px] tabular-nums text-muted-foreground">
                  {Array.from({ length: 9 }, (_, index) => (
                    <Bar key={index} className="ms-auto h-2 w-9" />
                  ))}
                </div>
                {blockRows.map((blocks, column) => (
                  <div
                    key={column}
                    className="relative [border-left:1px_solid_var(--border)]"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(to bottom, var(--border) 0 1px, transparent 1px 64px)',
                    }}
                  >
                    {blocks.map((block, index) => (
                      <span
                        key={index}
                        className={cn(
                          'absolute inset-x-1 rounded-md bg-muted',
                          block.width,
                        )}
                        style={{
                          top: `${block.top * 3}px`,
                          height: `${block.height}px`,
                        }}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </main>
        </div>
        {/* Mobile chrome */}
        <div
          data-loading-fab
          className="fixed bottom-[calc(72px_+_env(safe-area-inset-bottom))] right-4 hidden size-12 place-items-center rounded-full bg-muted text-muted-foreground max-[760px]:grid"
        >
          <Plus size={23} />
        </div>
        <div
          data-loading-mobile-nav
          className="fixed inset-x-0 bottom-0 z-30 hidden grid-cols-5 border-t border-border bg-sidebar px-1 pb-[max(7px,env(safe-area-inset-bottom))] pt-1.5 max-[760px]:grid"
        >
          {[
            'Today',
            'Someday',
            'Projects',
            'Writing',
            'Profile',
          ].map((label, index) => (
            <div
              key={index}
              data-loading-nav-item
              className={`flex h-12 flex-col items-center justify-center gap-1 rounded-md text-[11px] font-medium ${index === 0 ? 'bg-accent text-primary-text' : 'text-muted-foreground'}`}
            >
              <Bar className="h-2 w-2" />
              <span>{label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
