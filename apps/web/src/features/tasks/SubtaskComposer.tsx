import { createId } from '@myactivity/shared/domain/ids';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { Plus, X } from '@/src/components/ui/icons';
import { useStore } from '@/src/store';

export function SubtaskComposer({
  taskId,
  taskTitle,
  onClose,
}: {
  taskId: string;
  taskTitle: string;
  onClose: () => void;
}) {
  const [title, setTitle] = useState('');
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
  }, []);

  async function add() {
    if (pending.current || !title.trim()) return;
    const store = useStore.getState();
    const task = store.tasks.find((item) => item.id === taskId);
    if (!task || task.subtasks.length >= 100) return;
    pending.current = true;
    setSaving(true);
    const saved = await store.updateTask(taskId, {
      subtasks: [
        ...task.subtasks,
        { id: createId(), title: title.trim(), done: false },
      ],
    });
    pending.current = false;
    setSaving(false);
    if (saved) setTitle('');
    requestAnimationFrame(() => input.current?.focus());
  }

  return (
    <div
      data-no-drag
      className="my-2 flex max-w-[600px] items-center gap-1 rounded-lg border border-border bg-card p-1 focus-within:border-muted-foreground/60"
    >
      <Plus
        className="ml-1.5 size-3.5 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
      <Input
        ref={input}
        name={`quick-subtask-${taskId}`}
        aria-label={`New subtask for ${taskTitle}`}
        placeholder="Add a subtask…"
        value={title}
        maxLength={300}
        autoComplete="off"
        disabled={saving}
        onChange={(event) => setTitle(event.target.value)}
        className="h-8 min-w-0 flex-1 border-0 bg-transparent px-1 text-sm shadow-none focus-visible:ring-0 dark:bg-transparent max-[760px]:h-10"
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            event.stopPropagation();
            void add();
          }
          if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            onClose();
          }
        }}
      />
      <Button
        type="button"
        size="sm"
        disabled={saving || !title.trim()}
        onClick={() => void add()}
        className="h-7 px-2.5 text-xs max-[760px]:h-10"
      >
        {saving ? 'Adding…' : 'Add'}
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={onClose}
        aria-label="Close subtask entry"
        className="text-muted-foreground max-[760px]:size-10"
      >
        <X className="size-3.5" />
      </Button>
    </div>
  );
}
