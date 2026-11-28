import { createId } from '@myactivity/shared/domain/ids';
import { toggleMarkdownTask } from '@myactivity/shared/domain/markdown';
import { CopyTextButton } from './CopyTextButton';
import { TaskLinkFields } from '@/src/features/tasks/TaskLinkFields';
import {
  Eye,
  Pencil,
  FilePlus,
  ListChecks,
  Plus,
  Trash2,
} from '@/src/components/ui/icons';
import { Input } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import { Textarea } from '@/src/components/ui/textarea';
import { isValidSpan, pairEndTime } from '@/src/lib/end-time';
import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type SubmitEvent,
} from 'react';
import { toast } from 'sonner';
import { useStore } from '../store';
import type { Task } from '@myactivity/shared/domain';
import { AppDialog as Dialog } from './AppDialog';
import { ConfirmDialog } from './ConfirmDialog';
import { DatePicker } from './DatePicker';
import { ProjectPicker } from './ProjectPicker';
import { SubtaskList } from './SubtaskList';
import { TaskAttachments } from './TaskAttachments';
import { TimePicker } from './TimePicker';
import { Button } from './ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';

// Markdown rendering (react-markdown + remark) is heavy and only needed when a
// description preview is open, so keep it out of the workspace boot chunk.
const MarkdownPreview = lazy(() =>
  import('./MarkdownPreview').then((module) => ({
    default: module.MarkdownPreview,
  })),
);

export function TaskEditor({
  open,
  onClose,
  task,
  projectId = null,
  defaultDate = '',
  defaultTime = '',
  defaultEndTime = '',
  mobile = false,
}: {
  open: boolean;
  onClose: () => void;
  task?: Task;
  projectId?: string | null;
  defaultDate?: string;
  defaultTime?: string;
  defaultEndTime?: string;
  mobile?: boolean;
}) {
  const updateTask = useStore((state) => state.updateTask);
  const addTask = useStore((state) => state.addTask);
  const removeTask = useStore((state) => state.removeTask);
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
  const [notesPreview, setNotesPreview] = useState(() =>
    Boolean(task?.notes.trim()),
  );
  const [notes, setNotes] = useState(task?.notes || '');
  const [date, setDate] = useState(task?.date || defaultDate);
  const [time, setTime] = useState(task?.time || defaultTime);
  const [endTime, setEndTime] = useState(task?.end_time || defaultEndTime);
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
        id: createId(),
        title: subtaskTitle.trim(),
        done: false,
      });
    const data = {
      title: title.trim(),
      notes: notes.trim(),
      date: date || null,
      time: date ? time || null : null,
      end_time: date && time && isValidSpan(time, endTime) ? endTime : null,
      projectId: project,
      subtasks: cleanedSubtasks,
    };
    const pending = task ? updateTask(task.id, data) : addTask(data);
    const saved = await pending;
    if (mounted.current) setSaving(false);
    if (saved) {
      if (mounted.current) onClose();
      toast.success(task ? 'Task updated' : 'Task added');
    }
  }

  function changeDate(value: string) {
    setDate(value);
    if (!value) {
      setTime('');
      setEndTime('');
    }
  }

  /** Moving the start keeps a stored end paired to it; a start move that
   *  invalidates the span re-pairs 30 minutes after the new start. */
  function changeTime(value: string) {
    setTime(value);
    if (!value) setEndTime('');
    else
      setEndTime((current) =>
        current ? (pairEndTime(value, current) ?? '') : '',
      );
  }

  function addSubtask() {
    if (!subtaskTitle.trim() || subtasks.length >= 100) return;
    setSubtasks([
      ...subtasks,
      {
        id: createId(),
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
    if (!(await removeTask(task.id))) return;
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
      await addTask({
        title: `${task.title} (copy)`,
        notes: task.notes,
        projectId: task.projectId,
        date: task.date,
        time: task.time,
        end_time: task.end_time,
        done: false,
        completedAt: null,
        subtasks: subtasks.map((subtask) => ({
          ...subtask,
          id: createId(),
        })),
      })
    ) {
      toast.success('Task duplicated');
      if (mounted.current) onClose();
    }
  }

  const taskActions = task ? (
    <div className="flex items-center gap-0.5">
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 text-muted-foreground max-[760px]:size-10"
            aria-label="Duplicate task"
            disabled={saving}
            onClick={() => void duplicate()}
          >
            <FilePlus className="size-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Duplicate task</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 text-muted-foreground hover:text-destructive-foreground max-[760px]:size-10"
            aria-label="Delete task"
            disabled={saving}
            onClick={(event) =>
              event.shiftKey ? void remove() : setConfirmDelete(true)
            }
          >
            <Trash2 className="size-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Delete task</TooltipContent>
      </Tooltip>
    </div>
  ) : undefined;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !next && !saving && onClose()}
      title={task ? 'Task details' : 'New task'}
      compactHeader
      className="task-editor-dialog max-h-[min(85dvh,760px)] w-[calc(100%-2rem)] grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden rounded-xl p-0 sm:max-w-[640px] [&>[data-slot=dialog-header]]:px-4 [&>[data-slot=dialog-header]]:py-3 [&_[data-slot=dialog-title]]:text-xs [&_[data-slot=dialog-title]]:font-medium [&_[data-slot=dialog-title]]:text-muted-foreground"
      mobileDrawer={mobile}
      mobileDrawerExpandable={mobile}
      mobileBodyClassName="flex min-h-0 flex-col overflow-hidden p-0"
      mobileHeaderAction={taskActions}
      dialogHeaderAction={taskActions}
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
          <main className="min-w-0 px-4 pb-4 pt-1 max-[760px]:px-5 max-[760px]:pt-4">
            <Label htmlFor="task-title" className="sr-only">
              Task name
            </Label>
            <div className="flex items-start gap-2">
              <Textarea
                id="task-title"
                name="myactivity-task-title"
                autoComplete="off"
                autoCapitalize="sentences"
                spellCheck
                data-1p-ignore
                data-lpignore="true"
                className="min-w-0 flex-1 min-h-9 resize-none overflow-hidden rounded-none border-0 bg-transparent p-0 text-[18px]! font-semibold leading-[1.35] tracking-[-0.3px] shadow-none [field-sizing:content] placeholder:font-[550] placeholder:text-muted-foreground focus-visible:border-0 focus-visible:ring-0 dark:bg-transparent max-[760px]:text-[20px]! max-[760px]:leading-[1.3]"
                ref={titleInput}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="What needs to be done?"
                required
                maxLength={300}
                rows={1}
              />

              <CopyTextButton
                text={title}
                label="Copy task"
                disabled={saving}
              />
            </div>

            <TaskLinkFields title={title} onChange={setTitle} />
            <fieldset
              className="my-3 flex flex-wrap items-center gap-1.5 border-y border-border py-2 [&_[data-slot=button]]:h-8 [&_[data-slot=button]]:max-w-full [&_[data-slot=button]]:rounded-md [&_[data-slot=button]]:border-border/70 [&_[data-slot=button]]:bg-transparent [&_[data-slot=button]]:px-2.5 [&_[data-slot=button]]:text-xs [&_[data-slot=button]]:shadow-none max-[760px]:[&_[data-slot=button]]:h-10"
              aria-label="Task plan"
            >
              <ProjectPicker
                value={project}
                onChange={setProject}
                className="min-w-0 [&>svg]:shrink-0 [&]:truncate"
              />
              <DatePicker value={date} onChange={changeDate} />
              {date && (
                <TimePicker value={time} onChange={changeTime} compact />
              )}
              {date && time && (
                <TimePicker
                  value={endTime}
                  onChange={setEndTime}
                  compact
                  label="End time"
                />
              )}
            </fieldset>
            <section className="mt-4">
              <div className="mb-1 flex items-center justify-between gap-2">
                <Label
                  htmlFor="task-notes"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Description
                </Label>
                <fieldset
                  className="flex items-center gap-0.5"
                  aria-label="Description mode"
                >
                  {[
                    { preview: false, label: 'Edit description', icon: Pencil },
                    { preview: true, label: 'Preview description', icon: Eye },
                  ].map(({ preview, label, icon: Icon }) => (
                    <Button
                      key={label}
                      type="button"
                      variant="ghost"
                      size="icon"
                      className={`size-7 rounded-md max-[760px]:size-9 ${notesPreview === preview ? 'bg-secondary text-foreground' : 'text-muted-foreground'}`}
                      aria-label={label}
                      title={label}
                      aria-pressed={notesPreview === preview}
                      onClick={() => setNotesPreview(preview)}
                    >
                      <Icon className="size-3.5" />
                    </Button>
                  ))}
                </fieldset>
              </div>
              {notesPreview ? (
                <div
                  aria-label="Description preview"
                  className="min-h-24 text-sm leading-6 [overflow-wrap:anywhere] [&>*:first-child]:mt-0 [&>*:last-child]:mb-0 [&_table]:block [&_table]:overflow-x-auto"
                >
                  {notes.trim() ? (
                    <Suspense
                      fallback={
                        <p className="py-1.5 text-muted-foreground">
                          Loading preview…
                        </p>
                      }
                    >
                      <MarkdownPreview
                        text={notes}
                        onToggleTask={(line) =>
                          setNotes((current) =>
                            toggleMarkdownTask(current, line),
                          )
                        }
                        disabled={saving}
                      />
                    </Suspense>
                  ) : (
                    <p className="py-1.5 text-muted-foreground">
                      No description yet.
                    </p>
                  )}
                </div>
              ) : (
                <Textarea
                  id="task-notes"
                  aria-label="Notes"
                  name="myactivity-task-description"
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
              )}
            </section>

            <section className="mt-4" aria-labelledby="task-subtasks-title">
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
                    name="myactivity-new-subtask"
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
              <div className="mt-4">
                <TaskAttachments taskId={task.id} disabled={saving} />
              </div>
            )}
          </main>
        </div>

        <div className="task-editor-actions z-10 flex shrink-0 items-center gap-1.5 border-t border-border/80 bg-popover px-4 py-2 pb-[max(8px,env(safe-area-inset-bottom))] max-[760px]:px-5 max-[760px]:py-3">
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
          description={
            mobile
              ? 'This task and its subtasks will be removed.'
              : 'This task and its subtasks will be removed. You can undo this immediately afterward.'
          }
          cancelLabel="Keep task"
          confirmLabel="Delete task"
          busy={false}
          onConfirm={() => void remove()}
        />
      </form>
    </Dialog>
  );
}
