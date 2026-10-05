import {
  AlignLeft,
  Copy,
  ListChecks,
  Plus,
  Trash2,
} from '@/src/components/ui/icons';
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
  const [saving, setSaving] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const form = useRef<HTMLFormElement>(null);
  const titleInput = useRef<HTMLTextAreaElement>(null);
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
  const completedSubtasks = subtasks.filter((subtask) => subtask.done).length;

  useEffect(() => {
    if (!open || task || confirmDelete) return;
    const frame = requestAnimationFrame(() => {
      const input = titleInput.current;
      if (!input) return;
      input.focus({ preventScroll: true });
      input.setSelectionRange(input.value.length, input.value.length);
    });
    return () => cancelAnimationFrame(frame);
  }, [open, task, confirmDelete]);

  async function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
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
    const saved = await pending;
    if (mounted.current) setSaving(false);
    if (saved) {
      if (mounted.current) onClose();
      toast.success(task ? 'Task updated' : 'Task added');
    }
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
    if (!task) return;
    setConfirmDelete(false);
    onClose();
    if (!(await store.removeTask(task.id))) return;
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
      if (mounted.current) onClose();
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={task ? 'Task details' : 'New task'}
      className="task-dialog max-h-[min(85dvh,760px)] w-[calc(100%-2rem)] grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden p-0 sm:max-w-[900px] [&_>_[data-slot=dialog-header]]:shrink-0 [&_>_[data-slot=dialog-header]]:border-b [&_>_[data-slot=dialog-header]]:border-border/80 [&_>_[data-slot=dialog-header]]:px-7 [&_>_[data-slot=dialog-header]]:py-4 [&_>_[data-slot=dialog-header]_[data-slot=dialog-title]]:text-[16px] [&_>_[data-slot=dialog-header]_[data-slot=dialog-title]]:font-medium [&_>_[data-slot=dialog-header]_[data-slot=dialog-title]]:text-foreground"
      mobileDrawer={mobile}
      mobileDrawerExpandable={mobile}
      mobileBodyClassName="flex min-h-0 flex-col overflow-hidden p-0"
      mobileHeaderAction={
        mobile ? (
          <Button
            type="button"
            size="sm"
            className="h-8 px-3"
            disabled={saving || !title.trim()}
            onClick={() => form.current?.requestSubmit()}
          >
            {saving ? 'Saving…' : task ? 'Save' : 'Create'}
          </Button>
        ) : undefined
      }
      onOpenAutoFocus={(event) => {
        if (task) return;
        event.preventDefault();
        titleInput.current?.focus({ preventScroll: true });
      }}
    >
      <form
        ref={form}
        onSubmit={save}
        autoComplete="off"
        className="task-editor-form flex min-h-0 flex-1 flex-col overflow-hidden"
      >
        <div
          inert={saving}
          aria-busy={saving}
          className="task-editor-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-gutter:stable] min-[761px]:grid min-[761px]:grid-cols-[minmax(0,1fr)_238px]"
        >
          <main className="min-w-0 px-7 py-6 max-[760px]:px-5 max-[760px]:py-5">
            <Label htmlFor="task-title" className="sr-only">
              Task name
            </Label>
            <Textarea
              id="task-title"
              name="todo-task-title"
              autoComplete="off"
              autoCapitalize="sentences"
              spellCheck
              data-1p-ignore
              data-lpignore="true"
              className="min-h-10 resize-none overflow-hidden rounded-none border-0 bg-transparent p-0 text-[27px]! font-[650] leading-[1.25] tracking-[-0.7px] shadow-none [field-sizing:content] placeholder:font-[550] placeholder:text-muted-foreground/55 focus-visible:border-0 focus-visible:ring-0 dark:bg-transparent max-[760px]:text-[24px]! max-[760px]:leading-[1.3]"
              ref={titleInput}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="What needs to be done?"
              required
              maxLength={300}
              rows={1}
            />

            <section className="mt-5 border-t border-border/70 pt-4">
              <div className="mb-1 flex items-center gap-2 text-muted-foreground">
                <AlignLeft className="size-4" aria-hidden="true" />
                <Label htmlFor="task-notes" className="text-[12px]">
                  Notes
                </Label>
              </div>
              <Textarea
                id="task-notes"
                name="todo-task-description"
                autoComplete="off"
                autoCapitalize="sentences"
                spellCheck
                data-1p-ignore
                data-lpignore="true"
                className="task-notes min-h-9 resize-none overflow-hidden rounded-none border-0 bg-transparent px-0 py-1.5 text-[14px]! leading-6 shadow-none [field-sizing:content] placeholder:text-muted-foreground/60 focus-visible:border-0 focus-visible:ring-0 dark:bg-transparent max-[760px]:text-[16px]! max-[760px]:leading-6"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Add context, links, or a few useful details…"
                maxLength={10000}
                rows={1}
              />
            </section>

            <section
              className="mt-5 border-t border-border/70 pt-4"
              aria-labelledby="task-subtasks-title"
            >
              <div className="flex items-center gap-2">
                <ListChecks
                  className="size-4 text-muted-foreground"
                  aria-hidden="true"
                />
                <h3
                  id="task-subtasks-title"
                  className="text-[13px] font-medium"
                >
                  Subtasks
                </h3>
                {subtasks.length > 0 && (
                  <span className="ml-auto text-[11px] tabular-nums text-muted-foreground">
                    {completedSubtasks} of {subtasks.length} done
                  </span>
                )}
              </div>
              {subtasks.length > 0 && (
                <div
                  className="mt-3 h-0.5 overflow-hidden rounded-full bg-secondary"
                  aria-hidden="true"
                >
                  <div
                    className="h-full origin-left bg-primary transition-transform duration-200 ease-[var(--ease-out)] motion-reduce:transition-none"
                    style={{
                      transform: `scaleX(${completedSubtasks / subtasks.length})`,
                    }}
                  />
                </div>
              )}
              <div className="mt-2 space-y-0.5">
                {subtasks.length > 0 && (
                  <SubtaskList
                    items={subtasks}
                    onChange={setSubtasks}
                    editable
                  />
                )}
                <div className="flex min-h-11 items-center gap-2 text-muted-foreground max-[760px]:min-h-12">
                  <span
                    className="size-8 shrink-0 max-[760px]:size-9"
                    aria-hidden="true"
                  />
                  <span
                    className="grid size-[18px] shrink-0 place-items-center"
                    aria-hidden="true"
                  >
                    <Plus className="size-4" />
                  </span>
                  <Input
                    name="todo-new-subtask"
                    type="text"
                    inputMode="text"
                    autoComplete="off"
                    autoCapitalize="sentences"
                    spellCheck
                    data-1p-ignore
                    data-lpignore="true"
                    className="h-10 min-w-0 flex-1 rounded-none border-0 bg-transparent px-0 text-[14px]! shadow-none placeholder:text-muted-foreground/65 focus-visible:border-0 focus-visible:ring-0 dark:bg-transparent max-[760px]:text-[16px]!"
                    value={subtaskTitle}
                    maxLength={300}
                    placeholder={
                      subtasks.length
                        ? 'Add another step'
                        : 'Break this task into steps'
                    }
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
                      className="text-primary-text hover:text-primary-text"
                      onClick={addSubtask}
                    >
                      Add
                    </Button>
                  )}
                </div>
              </div>
            </section>

            {task && (
              <div className="mt-5 border-t border-border/70 pt-5">
                <TaskAttachments taskId={task.id} />
              </div>
            )}
          </main>

          <aside
            className="border-l border-border/70 bg-background/25 px-5 py-5 min-[761px]:min-h-full max-[760px]:border-t max-[760px]:border-l-0 max-[760px]:bg-transparent max-[760px]:px-5 max-[760px]:py-4"
            aria-label="Task plan"
          >
            <h3 className="text-[12px] font-medium text-muted-foreground">
              Plan
            </h3>
            <div className="mt-2 grid max-[760px]:grid-cols-2 max-[760px]:gap-x-5">
              <div className="border-b border-border/70 py-3 max-[760px]:border-t">
                <p className="mb-0.5 text-[11px] text-muted-foreground">
                  Project
                </p>
                <ProjectPicker
                  value={project}
                  onChange={setProject}
                  className="h-8 w-full justify-start border-0 bg-transparent px-0 text-[13px] shadow-none hover:bg-transparent hover:text-primary-text dark:bg-transparent dark:hover:bg-transparent"
                />
              </div>
              <div className="border-b border-border/70 py-3 max-[760px]:border-t">
                <p className="mb-0.5 text-[11px] text-muted-foreground">Date</p>
                <DatePicker
                  value={date}
                  className="h-8 w-full justify-start border-0 bg-transparent px-0 text-[13px] shadow-none hover:bg-transparent hover:text-primary-text dark:bg-transparent dark:hover:bg-transparent"
                  onChange={(value) => {
                    setDate(value);
                    if (!value) setTime('');
                  }}
                />
              </div>
              {date && (
                <div className="border-b border-border/70 py-3 max-[760px]:col-span-2">
                  <p className="mb-1.5 text-[11px] text-muted-foreground">
                    Time
                  </p>
                  <TimePicker
                    value={time}
                    onChange={setTime}
                    compact
                    className="h-8 w-full border-0 bg-transparent px-0 text-[13px] shadow-none hover:bg-transparent hover:text-primary-text dark:bg-transparent dark:hover:bg-transparent"
                  />
                </div>
              )}
            </div>
          </aside>
        </div>

        <div className="task-editor-actions z-10 flex shrink-0 items-center gap-1.5 border-t border-border/80 bg-popover px-5 py-3 pb-[max(12px,env(safe-area-inset-bottom))] min-[761px]:px-7">
          {task && (
            <Button
              variant="ghost"
              type="button"
              size="sm"
              className="text-destructive-foreground hover:text-destructive-foreground max-[480px]:size-10 max-[480px]:px-0"
              aria-label="Delete task"
              title="Delete task"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 className="size-4" />
              <span className="max-[480px]:sr-only">Delete</span>
            </Button>
          )}
          {task && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-muted-foreground max-[480px]:size-10 max-[480px]:px-0"
              aria-label="Duplicate task"
              title="Duplicate task"
              disabled={saving}
              onClick={() => void duplicate()}
            >
              <Copy className="size-4" />
              <span className="max-[480px]:sr-only">Duplicate</span>
            </Button>
          )}
          <span className="hidden text-[11px] text-muted-foreground min-[761px]:inline">
            Ctrl/⌘ Enter
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="ml-auto"
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button disabled={saving || !title.trim()} type="submit" size="sm">
            {saving ? 'Saving…' : task ? 'Save changes' : 'Create task'}
          </Button>
        </div>

        <ConfirmDialog
          open={confirmDelete}
          onOpenChange={setConfirmDelete}
          title="Delete this task?"
          description="This task and its subtasks will be removed. You can undo this immediately afterward."
          cancelLabel="Keep task"
          confirmLabel="Delete task"
          busy={false}
          onConfirm={() => void remove()}
        />
      </form>
    </Dialog>
  );
}
