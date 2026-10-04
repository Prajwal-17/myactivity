import { useState } from 'react';
import { toast } from 'sonner';
import { useStore } from '../store';
import type { Task } from '../types';
import { AppDialog } from './AppDialog';
import { Button } from './ui/button';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';

export function CancelTask({
  task,
  open,
  onOpenChange,
  onSaved,
}: {
  task: Task;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved?: () => void;
}) {
  const store = useStore();
  const [reason, setReason] = useState('');
  return (
    <AppDialog open={open} onOpenChange={onOpenChange} title="Mark as won’t do">
      <p className="text-sm text-muted-foreground">
        Keep this task and its subtasks in history. You can restore them
        anytime.
      </p>
      <Label htmlFor={`cancel-reason-${task.id}`}>Reason (optional)</Label>
      <Textarea
        id={`cancel-reason-${task.id}`}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        maxLength={1000}
        placeholder="Why are you setting this aside?"
      />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={() => onOpenChange(false)}>
          Keep active
        </Button>
        <Button
          disabled={store.busy}
          onClick={async () => {
            if (
              await store.updateTask(task.id, {
                cancelledAt: new Date().toISOString(),
                cancellationReason: reason.trim(),
                done: false,
                completedAt: null,
              })
            ) {
              toast.success('Task preserved in won’t do history');
              onOpenChange(false);
              onSaved?.();
            }
          }}
        >
          {store.busy ? 'Saving…' : 'Won’t do'}
        </Button>
      </div>
    </AppDialog>
  );
}
