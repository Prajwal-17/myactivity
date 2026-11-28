import { AppDialog as Dialog } from '@/src/components/AppDialog';
import { Keyboard } from '@/src/components/ui/icons';
import { Kbd } from '@/src/components/ui/kbd';

export function ShortcutsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Keyboard shortcuts"
      className="sm:max-w-[420px]"
    >
      <div className="shortcut-list [&_>_div]:flex [&_>_div]:min-h-8 [&_>_div]:items-center [&_>_div]:justify-between [&_>_div]:gap-3 [&_>_div]:py-1.5 [&_>_div]:text-[13px] [&_>_div]:text-secondary-foreground [&_>_div_>_span:last-child]:flex [&_>_div_>_span:last-child]:shrink-0 [&_>_div_>_span:last-child]:gap-1">
        <div className="max-[760px]:hidden!">
          <span>Search projects, weeks, and commands</span>
          <span>
            <Kbd>⌘ / Ctrl</Kbd> <Kbd>K</Kbd>
          </span>
        </div>
        <div>
          <span>Add a task</span>
          <span>
            <Kbd>Alt</Kbd> <Kbd>N</Kbd>
          </span>
        </div>
        <div>
          <span>Show/hide completed tasks outside Today</span>
          <Kbd>H</Kbd>
        </div>
        <div>
          <span>Toggle sidebar</span>
          <span>
            <Kbd>Ctrl</Kbd> <Kbd>B</Kbd>
          </span>
        </div>
        <div>
          <span>Navigate and open tasks</span>
          <span>
            <Kbd>↑</Kbd> <Kbd>↓</Kbd> <Kbd>Enter</Kbd>
          </span>
        </div>
        <div>
          <span>Switch selected date</span>
          <span>
            <Kbd>←</Kbd> <Kbd>→</Kbd>
          </span>
        </div>
        <div className="max-[760px]:hidden!">
          <span>Calendar views / today / next · previous</span>
          <span>
            <Kbd>D</Kbd> <Kbd>W</Kbd> <Kbd>M</Kbd> <Kbd>A</Kbd> <Kbd>T</Kbd>{' '}
            <Kbd>J</Kbd> <Kbd>K</Kbd>
          </span>
        </div>
        <div className="max-[760px]:hidden!">
          <span>Quick-create on the day grid</span>
          <span>
            <Kbd>C</Kbd>
          </span>
        </div>
        <div>
          <span>Show these shortcuts</span>
          <span>
            <Kbd>Alt</Kbd> <Kbd>/</Kbd>
          </span>
        </div>
        <div>
          <span>Save task changes</span>
          <span>
            <Kbd>⌘ / Ctrl</Kbd> <Kbd>Enter</Kbd>
          </span>
        </div>
        <div>
          <span>Close a dialog</span>
          <Kbd>Esc</Kbd>
        </div>
      </div>
      <div className="shortcut-tip flex items-start gap-2 border-t border-border pt-3 text-muted-foreground [&_p]:text-[12px] [&_p]:leading-5">
        <Keyboard size={15} className="mt-0.5 shrink-0" />
        <p>
          With a task focused, Up/Down moves through tasks and Enter opens one.
          On the calendar, D/W/M/A switch views, T returns to today, and J/K (or
          ←/→) step to the next or previous period; C quick-creates on the day
          grid and Del deletes a selected block with undo. To reorder, press
          Space to pick up a focused task, use the arrow keys, then press Space
          to drop. Escape cancels.
        </p>
      </div>
    </Dialog>
  );
}
