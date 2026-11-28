import { SpinnerGap } from '@/src/components/ui/icons';
import { Logo } from './Logo';

export function SessionLoading({ workspace = false }: { workspace?: boolean }) {
  if (workspace) {
    return (
      <main
        className="planner-viewport flex min-h-dvh bg-background"
        data-testid="workspace-loading"
        aria-busy="true"
      >
        <aside
          aria-hidden="true"
          className="hidden w-[232px] shrink-0 border-r border-sidebar-border bg-sidebar p-4 min-[1100px]:block"
        >
          <div className="h-[52px] px-2 pt-3 font-semibold">MyActivity</div>
          <div className="space-y-2 px-2 pt-2">
            {[64, 56, 88, 80, 56].map((width, index) => (
              <div
                key={index}
                className="h-8 rounded-md bg-muted/60"
                style={{ width }}
              />
            ))}
          </div>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <div
            className="h-12 border-b border-border min-[1100px]:hidden"
            aria-hidden="true"
          />
          <div className="mx-auto w-full max-w-[800px] flex-1 px-4 pt-5 sm:px-10 sm:pt-8 min-[1100px]:pt-14">
            <output className="sr-only">Loading your workspace…</output>
            <div
              className="h-8 w-[216px] max-w-full rounded-md bg-muted"
              aria-hidden="true"
            />
            <div className="mt-6 space-y-1" aria-hidden="true">
              {[60, 80, 52, 72].map((width) => (
                <div
                  key={width}
                  className="flex h-[52px] items-center gap-3 border-b border-border min-[1100px]:h-11"
                >
                  <span className="size-4 shrink-0 rounded-full border border-border" />
                  <span
                    className="h-3 rounded bg-muted"
                    style={{ width: width + '%' }}
                  />
                </div>
              ))}
            </div>
          </div>
          <div
            className="h-[calc(56px+env(safe-area-inset-bottom))] border-t border-sidebar-border bg-sidebar min-[768px]:hidden"
            aria-hidden="true"
          />
        </div>
      </main>
    );
  }
  return (
    <main
      className="flex min-h-dvh flex-col items-center justify-center gap-7 bg-background px-4 py-12"
      data-testid="session-loading"
      aria-busy="true"
    >
      <Logo />
      <output className="flex items-center gap-2 text-sm text-muted-foreground">
        <SpinnerGap
          className="size-4 motion-safe:animate-spin"
          aria-hidden="true"
        />
        Checking your session…
      </output>
    </main>
  );
}
