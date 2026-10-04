import { useStore } from '../store';
import type { Task } from '../types';
import { AppDialog } from './AppDialog';
import { Button } from './ui/button';
import { toast } from 'sonner';

export function CancelledTasks({
  open,
  onOpenChange,
  onEdit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit: (task: Task) => void;
}) {
  const store = useStore();
  const tasks = store.tasks
    .filter((task) => task.cancelledAt)
    .sort((a, b) => (b.cancelledAt ?? '').localeCompare(a.cancelledAt ?? ''));
  return (
    <AppDialog open={open} onOpenChange={onOpenChange} title="Won’t do history">
      <div className="max-h-[60dvh] overflow-y-auto">
        {!tasks.length && (
          <p className="text-sm text-muted-foreground">
            Tasks you decide not to do will be preserved here.
          </p>
        )}
        {tasks.map((task) => (
          <div
            key={task.id}
            className="flex items-start gap-3 border-b border-border py-3"
          >
            <div className="min-w-0 flex-1">
              <Button
                variant="ghost"
                className="h-auto max-w-full justify-start whitespace-normal p-0 text-left"
                onClick={() => {
                  onOpenChange(false);
                  onEdit(task);
                }}
              >
                {task.title}
              </Button>
              {task.cancellationReason && (
                <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">
                  {task.cancellationReason}
                </p>
              )}
              <p className="mt-1 text-xs text-muted-foreground">
                {task.subtasks.length} subtasks preserved
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              disabled={store.busy}
              onClick={async () => {
                if (
                  await store.updateTask(task.id, {
                    cancelledAt: null,
                    cancellationReason: '',
                  })
                )
                  toast.success('Task restored');
              }}
            >
              Restore
            </Button>
          </div>
        ))}
      </div>
    </AppDialog>
  );
}
