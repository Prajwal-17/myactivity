import { useRouterState } from '@tanstack/react-router';
import { Inbox, X } from '@/src/components/ui/icons';

/* Mount point for the Tasks panel (plans/03 §6): an overlay drawer opened from
 * the view toolbar. Phase 2 ships the mount + toolbar toggle; the unscheduled
 * tray content lands with the grid in Phase 4. */
export function TasksPanel({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  if (!open || pathname !== '/calendar') return null;
  return (
    <aside
      id="tasks-panel"
      data-tasks-panel
      className="fixed inset-y-0 right-0 z-[30] flex w-[280px] max-w-[85vw] flex-col gap-3 bg-popover p-4 shadow-floating [border-left:1px_solid_var(--border)]"
      aria-label="Tasks panel"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-medium">Tasks</h2>
        <button
          type="button"
          className="rounded-full p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
          aria-label="Close tasks panel"
          onClick={onClose}
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
      <p className="flex items-center gap-2 rounded-lg bg-muted px-3 py-2.5 text-[12px] leading-5 text-muted-foreground">
        <Inbox className="size-4 shrink-0" aria-hidden="true" />
        Unscheduled tasks you can drop onto the grid arrive in Phase 4.
      </p>
    </aside>
  );
}
