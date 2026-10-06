import {
  AlignLeft,
  Copy,
  ListChecks,
  MoreHorizontal,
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
import * as Dropdown from './ui/dropdown-menu';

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

  const taskMenu = task ? (
    <Dropdown.DropdownMenu>
      <Dropdown.DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8 text-muted-foreground"
          aria-label="Task actions"
          disabled={saving}
        >
          <MoreHorizontal className="size-4" />
        </Button>
      </Dropdown.DropdownMenuTrigger>
      <Dropdown.DropdownMenuContent align="end" className="min-w-48">
        <Dropdown.DropdownMenuItem onSelect={() => void duplicate()}>
          <Copy className="size-4" /> Duplicate task
        </Dropdown.DropdownMenuItem>
        <Dropdown.DropdownMenuSeparator />
        <Dropdown.DropdownMenuItem
          variant="destructive"
          onSelect={() => setConfirmDelete(true)}
        >
          <Trash2 className="size-4" /> Delete task
        </Dropdown.DropdownMenuItem>
      </Dropdown.DropdownMenuContent>
    </Dropdown.DropdownMenu>
  ) : undefined;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !next && !saving && onClose()}
      title={task ? 'Task details' : 'New task'}
      compactHeader
      className="task-editor-dialog max-h-[min(85dvh,760px)] w-[calc(100%-2rem)] grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-[680px] [&>[data-slot=dialog-header]]:px-6 [&>[data-slot=dialog-header]]:py-4 [&_[data-slot=dialog-title]]:text-xs [&_[data-slot=dialog-title]]:font-medium [&_[data-slot=dialog-title]]:text-muted-foreground"
      mobileDrawer={mobile}
      mobileDrawerExpandable={mobile}
      mobileBodyClassName="flex min-h-0 flex-col overflow-hidden p-0"
      mobileHeaderAction={taskMenu}
      dialogHeaderAction={taskMenu}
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
        className="task-editor-form flex min-h-0 flex-1 flex-col overflow-hidden [&_[data-slot=input]]:bg-transparent [&_[data-slot=textarea]]:bg-transparent [&_input::placeholder]:text-muted-foreground [&_input::placeholder]:opacity-100 [&_textarea::placeholder]:text-muted-foreground [&_textarea::placeholder]:opacity-100"
      >
        <div
          inert={saving}
          aria-busy={saving}
          className="task-editor-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain"
        >
          <main className="min-w-0 px-6 pb-6 pt-2 max-[760px]:px-5 max-[760px]:pt-4">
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
              className="min-h-10 resize-none overflow-hidden rounded-none border-0 bg-transparent p-0 text-[24px]! font-semibold leading-[1.35] tracking-[-0.5px] shadow-none [field-sizing:content] placeholder:font-[550] placeholder:text-muted-foreground focus-visible:border-0 focus-visible:ring-0 dark:bg-transparent max-[760px]:text-[24px]! max-[760px]:leading-[1.3]"
              ref={titleInput}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="What needs to be done?"
              required
              maxLength={300}
              rows={1}
            />

            <fieldset
              className="my-5 flex flex-wrap items-center gap-2 [&_[data-slot=button]]:h-8 [&_[data-slot=button]]:max-w-full [&_[data-slot=button]]:rounded-md [&_[data-slot=button]]:border-border/70 [&_[data-slot=button]]:bg-secondary/50 dark:[&_[data-slot=button]]:bg-secondary/50 dark:[&_[data-slot=button]]:border-border/70 [&_[data-slot=button]]:px-2.5 [&_[data-slot=button]]:text-xs [&_[data-slot=button]]:shadow-none max-[760px]:[&_[data-slot=button]]:h-10"
              aria-label="Task plan"
            >
              <ProjectPicker
                value={project}
                onChange={setProject}
                className="min-w-0 [&>svg]:shrink-0 [&]:truncate"
              />
              <DatePicker
                value={date}
                onChange={(value) => {
                  setDate(value);
                  if (!value) setTime('');
                }}
              />
              {date && <TimePicker value={time} onChange={setTime} compact />}
            </fieldset>
            <section className="mt-6">
              <div className="sr-only">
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
                className="task-notes min-h-24 resize-none overflow-hidden rounded-none border-0 bg-transparent px-0 py-1.5 text-[14px]! leading-6 shadow-none [field-sizing:content] placeholder:text-muted-foreground focus-visible:border-0 focus-visible:ring-0 dark:bg-transparent max-[760px]:text-[16px]! max-[760px]:leading-6"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Add notes…"
                maxLength={10000}
                rows={1}
              />
            </section>

            <section className="mt-6" aria-labelledby="task-subtasks-title">
              <div className="flex items-center gap-2">
                <ListChecks
                  className="size-4 text-muted-foreground"
                  aria-hidden="true"
                />
                <h3
                  id="task-subtasks-title"
                  className="text-xs font-medium text-muted-foreground"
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
                  className="mt-2 h-0.5 overflow-hidden rounded-full bg-secondary"
                  aria-hidden="true"
                >
                  <div
                    className="h-full origin-left bg-primary transition-transform duration-200 ease-out motion-reduce:transition-none"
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
                    className={
                      subtasks.length
                        ? 'size-8 shrink-0 max-[760px]:size-9'
                        : 'hidden'
                    }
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
                    className="h-10 min-w-0 flex-1 rounded-none border-0 bg-transparent px-0 text-[14px]! shadow-none placeholder:text-muted-foreground focus-visible:border-0 focus-visible:ring-0 dark:bg-transparent max-[760px]:text-[16px]!"
                    value={subtaskTitle}
                    maxLength={300}
                    placeholder={
                      subtasks.length ? 'Add another step' : 'Add a subtask'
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
              <div className="mt-6">
                <TaskAttachments taskId={task.id} disabled={saving} />
              </div>
            )}
          </main>
        </div>

        <div className="task-editor-actions z-10 flex shrink-0 items-center gap-1.5 border-t border-border/80 bg-secondary/30 px-5 py-3 pb-[max(12px,env(safe-area-inset-bottom))] min-[761px]:px-6">
          <span className="hidden text-[11px] text-muted-foreground min-[761px]:inline">
            ⌘ / Ctrl + Enter to save
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="ml-auto"
            disabled={saving}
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
