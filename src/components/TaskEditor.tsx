import { DatePicker } from './DatePicker';
import { TimePicker } from './TimePicker';
import { Input } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import { ScrollArea } from '@/src/components/ui/scroll-area';
import { Textarea } from '@/src/components/ui/textarea';
import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { useStore } from '../store';
import type { Task } from '../types';
import { AppDialog as Dialog } from './AppDialog';
import { ConfirmDialog } from './ConfirmDialog';
import { ProjectPicker } from './ProjectPicker';
import { SubtaskList } from './SubtaskList';
import { Button } from './ui/button';
export function TaskEditor({
  open,
  onClose,
  task,
  projectId = null,
  defaultDate = '',
}: {
  open: boolean;
  onClose: () => void;
  task?: Task;
  projectId?: string | null;
  defaultDate?: string;
}) {
  const store = useStore();
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [project, setProject] = useState<string | null>(null);
  const [subtasks, setSubtasks] = useState<Task['subtasks']>([]);
  const [sub, setSub] = useState('');
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    if (open) {
      setTitle(task?.title || '');
      setNotes(task?.notes || '');
      setDate(task?.date || defaultDate);
      setTime(task?.time || '');
      setProject(task?.projectId ?? projectId);
      setSubtasks(task?.subtasks || []);
      setSub('');
      setConfirm(false);
    }
  }, [open, task?.id]);
  async function save(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    const data = {
      title: title.trim(),
      notes,
      date: date || null,
      time: date ? time || null : null,
      projectId: project,
      subtasks: sub.trim()
        ? [
            ...subtasks,
            { id: crypto.randomUUID(), title: sub.trim(), done: false },
          ]
        : subtasks,
    };
    const ok = task
      ? await store.updateTask(task.id, data)
      : await store.addTask(data);
    if (ok) {
      onClose();
      toast.success(task ? 'Task updated' : 'Task added');
    }
  }
  function addSub() {
    if (!sub.trim() || subtasks.length >= 100) return;
    setSubtasks([
      ...subtasks,
      { id: crypto.randomUUID(), title: sub.trim(), done: false },
    ]);
    setSub('');
  }
  async function remove() {
    if (!task) return;
    if (await store.removeTask(task.id)) {
      onClose();
      toast('Task deleted', {
        action: {
          label: 'Undo',
          onClick: () => {
            const s = useStore.getState();
            void s.commit({
              projects: s.projects,
              tasks: [
                ...s.tasks,
                {
                  ...task,
                  projectId: s.projects.some((p) => p.id === task.projectId)
                    ? task.projectId
                    : null,
                },
              ],
            });
          },
        },
      });
    }
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => !v && onClose()}
      title={task ? 'Task details' : 'Add a task'}
      className="task-dialog max-h-[min(90dvh,850px)] overflow-y-auto gap-5 sm:max-w-[600px]"
    >
      <form onSubmit={save} className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="task-title" className="text-sm font-medium">
            Task name
          </Label>
          <Input
            id="task-title"
            className="h-11 bg-background px-3 text-base font-medium dark:bg-background"
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What’s on your mind?"
            required
            maxLength={300}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="task-notes" className="text-sm font-medium">
            Description{' '}
            <span className="font-normal text-muted-foreground">
              (optional)
            </span>
          </Label>
          <Textarea
            id="task-notes"
            className="min-h-24 resize-y bg-background text-sm dark:bg-background"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Add a description or a few notes…"
            maxLength={10000}
            rows={3}
          />
        </div>
        <div className="task-properties grid gap-4 rounded-lg border border-border p-4 sm:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-2 [&_button]:justify-start">
            <span className="text-sm font-medium">Project</span>
            <ProjectPicker value={project} onChange={setProject} />
          </div>
          <div className="flex min-w-0 flex-col gap-2 [&_button]:justify-start">
            <span className="text-sm font-medium">Due date</span>
            <DatePicker
              value={date}
              onChange={(value) => {
                setDate(value);
                if (!value) setTime('');
              }}
            />
          </div>
          <div className="flex min-w-0 flex-col gap-2 sm:col-span-2">
            <span className="text-sm font-medium">
              Time{' '}
              <span className="font-normal text-muted-foreground">
                (optional)
              </span>
            </span>
            <TimePicker value={time} onChange={setTime} disabled={!date} />
            {!date && (
              <span className="text-xs text-muted-foreground">
                Choose a due date to set a time.
              </span>
            )}
          </div>
        </div>
        <div className="subtasks-editor space-y-3">
          <h3 className="text-sm font-medium">
            Subtasks{' '}
            {subtasks.length > 0 && (
              <span className="ml-1 text-muted-foreground">
                {subtasks.length}
              </span>
            )}
          </h3>
          {subtasks.length > 0 && (
            <ScrollArea
              className="editor-subtask-scroll [&_.subtask-edit]:pr-3 [&_.subtask-edit_[data-slot=checkbox]]:shrink-0 [&_.task-check]:size-[18px] [&_.task-check]:min-w-[18px] [&_.task-check]:shrink-0 [&_.task-check]:rounded-full [&_.task-check]:border-[color:var(--control-border)] [&_.task-check]:shadow-none [&_.task-check]:mt-0"
              style={{ height: Math.min(subtasks.length * 28, 222) }}
              viewportProps={{
                'aria-label': 'Task subtasks',
                role: 'region',
                tabIndex: 0,
              }}
            >
              <SubtaskList items={subtasks} onChange={setSubtasks} editable />
            </ScrollArea>
          )}
          <div className="subtask-add flex min-h-10 items-center gap-2 rounded-md border border-input bg-background px-3 text-muted-foreground focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50 dark:bg-background">
            <Plus size={16} className="shrink-0" />
            <Input
              className="h-10 min-w-0 flex-1 border-0 bg-transparent px-0 text-sm shadow-none focus-visible:border-0 focus-visible:ring-0 dark:bg-transparent dark:focus-visible:bg-transparent"
              value={sub}
              maxLength={300}
              placeholder="Add a small step…"
              aria-label="New subtask"
              onChange={(e) => setSub(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addSub();
                }
              }}
            />
            {sub.trim() && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={addSub}
              >
                Add
              </Button>
            )}
          </div>
        </div>
        <div className="dialog-actions sticky -bottom-6 z-10 -mx-6 -mb-6 flex flex-wrap items-center justify-end gap-2 border-t border-border bg-background px-6 py-4">
          {task && (
            <Button
              variant="ghost"
              type="button"
              className="delete-task mr-auto gap-1.5 text-destructive hover:text-destructive"
              onClick={() => setConfirm(true)}
            >
              <Trash2 size={16} />
              Delete
            </Button>
          )}
          {task && (
            <Button
              type="button"
              variant="ghost"
              disabled={store.busy}
              onClick={async () => {
                const { id, ...copy } = task;
                if (
                  await store.addTask({
                    ...copy,
                    title: `${task.title} (copy)`,
                    done: false,
                    completedAt: null,
                    subtasks: task.subtasks.map((s) => ({
                      ...s,
                      id: crypto.randomUUID(),
                    })),
                  })
                ) {
                  toast.success('Task duplicated');
                  onClose();
                }
              }}
            >
              Duplicate
            </Button>
          )}
          <div className="action-spacer hidden flex-1 sm:block" />
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={store.busy || !title.trim()} type="submit">
            {store.busy ? 'Saving…' : task ? 'Save changes' : 'Add task'}
          </Button>
        </div>
        <ConfirmDialog
          open={confirm}
          onOpenChange={setConfirm}
          title="Delete this task?"
          description="This task and its subtasks will be removed. You can undo this immediately afterward."
          cancelLabel="Keep task"
          confirmLabel="Delete task"
          busy={store.busy}
          onConfirm={() => void remove()}
        />
      </form>
    </Dialog>
  );
}
