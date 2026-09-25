import { Copy, ListChecks, Plus, Trash2 } from '@/src/components/ui/icons';
import { Input } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import { Textarea } from '@/src/components/ui/textarea';
import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { toast } from 'sonner';
import { useStore } from '../store';
import type { Task } from '../types';
import { AppDialog as Dialog } from './AppDialog';
import { ConfirmDialog } from './ConfirmDialog';
import { DatePicker } from './DatePicker';
import { ProjectPicker } from './ProjectPicker';
import { SubtaskList } from './SubtaskList';
import { TaskAttachments } from './TaskAttachments';
import { TimePicker } from './TimePicker';
import { Button } from './ui/button';

export function TaskEditor({
  open,
  onClose,
  task,
  projectId = null,
  defaultDate = '',
  mobile = false,
}: {
  open: boolean;
  onClose: () => void;
  task?: Task;
  projectId?: string | null;
  defaultDate?: string;
  mobile?: boolean;
}) {
  const store = useStore();
  const form = useRef<HTMLFormElement>(null);
  const [title, setTitle] = useState(task?.title || '');
  const [notes, setNotes] = useState(task?.notes || '');
  const [date, setDate] = useState(task?.date || defaultDate);
  const [time, setTime] = useState(task?.time || '');
  const [project, setProject] = useState<string | null>(
    task?.projectId ?? projectId,
  );
  const [subtasks, setSubtasks] = useState<Task['subtasks']>(
    task?.subtasks || [],
  );
  const [subtaskTitle, setSubtaskTitle] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || store.busy) return;
    const cleanedSubtasks = subtasks
      .map((subtask) => ({ ...subtask, title: subtask.title.trim() }))
      .filter((subtask) => subtask.title);
    if (subtaskTitle.trim())
      cleanedSubtasks.push({
        id: crypto.randomUUID(),
        title: subtaskTitle.trim(),
        done: false,
      });
    const data = {
      title: title.trim(),
      notes: notes.trim(),
      date: date || null,
      time: date ? time || null : null,
      projectId: project,
      subtasks: cleanedSubtasks,
    };
    const pending = task
      ? store.updateTask(task.id, data)
      : store.addTask(data);
    onClose();
    if (await pending) toast.success(task ? 'Task updated' : 'Task added');
  }

  function addSubtask() {
    if (!subtaskTitle.trim() || subtasks.length >= 100) return;
    setSubtasks([
      ...subtasks,
      {
        id: crypto.randomUUID(),
        title: subtaskTitle.trim(),
        done: false,
      },
    ]);
    setSubtaskTitle('');
  }

  useEffect(() => {
    if (!open || confirmDelete) return;
    function shortcut(event: globalThis.KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
        event.preventDefault();
        form.current?.requestSubmit();
      }
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, [open, confirmDelete]);

  async function remove() {
    if (!task || !(await store.removeTask(task.id))) return;
    onClose();
    toast('Task deleted', {
      action: {
        label: 'Undo',
        onClick: () => {
          const state = useStore.getState();
          void state.commit({
            projects: state.projects,
            tasks: [
              ...state.tasks,
              {
                ...task,
                projectId: state.projects.some(
                  (item) => item.id === task.projectId,
                )
                  ? task.projectId
                  : null,
              },
            ],
          });
        },
      },
    });
  }

  async function duplicate() {
    if (!task) return;
    if (
      await store.addTask({
        title: `${task.title} (copy)`,
        notes: task.notes,
        projectId: task.projectId,
        date: task.date,
        time: task.time,
        done: false,
        completedAt: null,
        subtasks: subtasks.map((subtask) => ({
          ...subtask,
          id: crypto.randomUUID(),
        })),
      })
    ) {
      toast.success('Task duplicated');
      onClose();
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={task ? 'Edit task' : 'Add task'}
      className="task-dialog max-h-[min(88dvh,720px)] gap-0 overflow-hidden p-0 sm:max-w-[640px] [&_>_[data-slot=dialog-header]]:border-b [&_>_[data-slot=dialog-header]]:border-border [&_>_[data-slot=dialog-header]]:px-5 [&_>_[data-slot=dialog-header]]:py-3.5"
      mobileDrawer={mobile}
      mobileDrawerExpandable={mobile}
      mobileBodyClassName="flex flex-col overflow-hidden p-0"
    >
      <form
        ref={form}
        onSubmit={save}
        autoComplete="off"
        className="task-editor-form flex min-h-0 flex-1 flex-col overflow-hidden"
      >
        <div className="task-editor-scroll min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4 sm:max-h-[calc(min(88dvh,720px)-117px)]">
          <div className="space-y-2.5">
            <Label htmlFor="task-title" className="sr-only">
              Task name
            </Label>
            <Input
              id="task-title"
              name="todo-task-title"
              type="text"
              inputMode="text"
              autoComplete="off"
              autoCapitalize="sentences"
              spellCheck
              data-1p-ignore
              data-lpignore="true"
              className="h-11 rounded-lg border-input bg-background/35 px-3 text-[18px] font-[600] leading-snug tracking-[-0.25px] shadow-none placeholder:font-normal dark:bg-background/35 max-[760px]:text-[18px]"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Task name"
              required
              maxLength={300}
            />
            <Label htmlFor="task-notes" className="sr-only">
              Description
            </Label>
            <Textarea
              id="task-notes"
              name="todo-task-description"
              autoComplete="off"
              autoCapitalize="sentences"
              spellCheck
              data-1p-ignore
              data-lpignore="true"
              className="task-notes min-h-10 max-h-40 resize-none overflow-y-auto rounded-lg border-input bg-background/20 px-3 py-2 text-[14px] leading-5 shadow-none [field-sizing:content] dark:bg-background/20 max-[760px]:text-[16px] max-[760px]:leading-6"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Description"
              maxLength={10000}
              rows={1}
            />
          </div>

          <div
            className="flex flex-wrap items-center gap-2"
            aria-label="Task schedule and project"
          >
            <ProjectPicker value={project} onChange={setProject} />
            <DatePicker
              value={date}
              onChange={(value) => {
                setDate(value);
                if (!value) setTime('');
              }}
            />
            {date && <TimePicker value={time} onChange={setTime} />}
          </div>

          <section
            className="border-t border-border pt-3"
            aria-label="Subtasks"
          >
            <div className="mb-1.5 flex h-7 items-center gap-2">
              <ListChecks className="size-4 text-muted-foreground" />
              <h3 className="text-[13px] font-medium text-foreground">
                Subtasks
              </h3>
              {subtasks.length > 0 && (
                <span className="text-[11px] tabular-nums text-muted-foreground">
                  {subtasks.length}
                </span>
              )}
            </div>
            {subtasks.length > 0 && (
              <div className="mb-1 rounded-lg border border-border bg-background/15 px-1 py-1">
                <SubtaskList items={subtasks} onChange={setSubtasks} editable />
              </div>
            )}
            <div className="flex min-h-10 items-center gap-2 rounded-lg border border-input bg-background/20 px-2.5 text-muted-foreground focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50">
              <Plus className="size-4 shrink-0" />
              <Input
                name="todo-new-subtask"
                type="text"
                inputMode="text"
                autoComplete="off"
                autoCapitalize="sentences"
                spellCheck
                data-1p-ignore
                data-lpignore="true"
                className="h-9 min-w-0 flex-1 border-0 bg-transparent px-0 text-[13px] shadow-none focus-visible:border-0 focus-visible:ring-0 dark:bg-transparent max-[760px]:text-[16px]"
                value={subtaskTitle}
                maxLength={300}
                placeholder="Add subtask"
                aria-label="New subtask"
                onChange={(event) => setSubtaskTitle(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    event.stopPropagation();
                    addSubtask();
                  }
                }}
              />
              {subtaskTitle.trim() && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={addSubtask}
                >
                  Add
                </Button>
              )}
            </div>
          </section>

          {task && (
            <div className="border-t border-border pt-3">
              <TaskAttachments taskId={task.id} disabled={store.busy} />
            </div>
          )}
        </div>

        <div className="task-editor-actions z-10 flex shrink-0 items-center gap-1.5 border-t border-border bg-popover px-5 py-3 pb-[max(12px,env(safe-area-inset-bottom))]">
          {task && (
            <Button
              variant="ghost"
              type="button"
              size="icon"
              className="size-8 text-destructive hover:text-destructive"
              aria-label="Delete task"
              title="Delete task"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 className="size-4" />
            </Button>
          )}
          {task && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8 text-muted-foreground"
              aria-label="Duplicate task"
              title="Duplicate task"
              disabled={store.busy}
              onClick={() => void duplicate()}
            >
              <Copy className="size-4" />
            </Button>
          )}
          <span className="ml-auto hidden text-[11px] text-muted-foreground sm:inline">
            Ctrl/⌘ Enter
          </span>
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={store.busy || !title.trim()}
            type="submit"
            size="sm"
          >
            {store.busy ? 'Saving…' : 'Save'}
          </Button>
        </div>

        <ConfirmDialog
          open={confirmDelete}
          onOpenChange={setConfirmDelete}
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
