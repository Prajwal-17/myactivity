import { useState } from 'react';
import { toast } from 'sonner';
import { useStore } from '../store';
import type { Task } from '../types';
import { AppDialog } from './AppDialog';
import { ProjectPicker } from './ProjectPicker';
import { Button } from './ui/button';

export function DuplicateTask({
  task,
  open,
  onOpenChange,
  onDuplicated,
}: {
  task: Task;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDuplicated?: () => void;
}) {
  const store = useStore();
  const [projectId, setProjectId] = useState(task.projectId);
  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Duplicate with subtasks"
    >
      <p className="text-sm text-muted-foreground">
        Copy this task, its notes, and all subtasks. Dates and completion are
        reset. Attachments stay with the original.
      </p>
      <ProjectPicker value={projectId} onChange={setProjectId} />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={() => onOpenChange(false)}>
          Cancel
        </Button>
        <Button
          disabled={store.busy}
          onClick={async () => {
            if (await store.duplicateTask(task.id, projectId)) {
              toast.success('Task and subtasks duplicated');
              onOpenChange(false);
              onDuplicated?.();
            }
          }}
        >
          {store.busy ? 'Copying…' : 'Duplicate'}
        </Button>
      </div>
    </AppDialog>
  );
}
