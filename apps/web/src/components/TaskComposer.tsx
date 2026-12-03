import {
  useEffect,
  useEffectEvent,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type Ref,
} from 'react';
import { animate } from 'motion/mini';
import { toast } from 'sonner';
import type { Task } from '@myactivity/shared/domain';
import { useStore } from '@/src/store';
import { projectText } from '@/src/lib/project-colors';
import { TaskLinkFields } from '@/src/features/tasks/TaskLinkFields';
import { Button } from './ui/button';
import { Checkbox } from './ui/checkbox';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  CircleIcon,
  Copy,
  Inbox,
  ListChecks,
  MoreHorizontal,
  Paperclip,
} from './ui/icons';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';
import { TaskDescription } from './TaskDescription';
import { DatePicker } from './DatePicker';
import { ProjectMoveDialog } from './ProjectMoveDialog';
import { SubtaskList } from './SubtaskList';
import { TaskAttachments } from './TaskAttachments';
import { removeSubtaskWithUndo, restoreSubtask } from './task-removal';
import { duplicateTask } from './task-actions';

export type TaskComposerEntry = {
  height: number;
  titleLeft: number;
  titleTop: number;
};

export type TaskComposerHandle = {
  removeSubtask: (id: string) => boolean;
  canDelete: () => boolean;
};

type Props = {
  ref?: Ref<TaskComposerHandle>;
  selectedSubtaskId?: string;
  task?: Task;
  entry?: TaskComposerEntry;
  projectId?: string | null;
  defaultDate?: string;
  onClose: (restoreFocus?: boolean) => void;
  onProjectOpen?: (id: string) => void;
  projectMove: {
    open: boolean;
    onOpen: (trigger: HTMLElement) => void;
    onClose: () => void;
    onRestoreFocus: () => void;
  };
};

export function TaskComposer({
  ref,
  selectedSubtaskId,
  task,
  entry,
  projectId = null,
  defaultDate = '',
  onClose,
  onProjectOpen,
  projectMove,
}: Props) {
  const editing = task !== undefined;
  const formId = useId();
  const form = useRef<HTMLFormElement>(null);
  const titleInput = useRef<HTMLTextAreaElement>(null);
  const subtaskInput = useRef<HTMLInputElement>(null);
  const projectTrigger = useRef<HTMLButtonElement>(null);
  const attachmentInput = useRef<HTMLInputElement>(null);
  const mounted = useRef(true);
  const inFlight = useRef(false);
  const addTask = useStore((state) => state.addTask);
  const updateTask = useStore((state) => state.updateTask);
  const hasAttachments = useStore((state) =>
    Boolean(task && state.hasAttachments[task.id]),
  );
  const [title, setTitle] = useState(task?.title ?? '');
  const [notes, setNotes] = useState(task?.notes ?? '');
  const [date, setDate] = useState(task ? (task.date ?? '') : defaultDate);
  const [project, setProject] = useState(task ? task.projectId : projectId);
  const currentProject = useStore((state) =>
    state.projects.find((item) => item.id === project),
  );
  const projectLabel =
    currentProject?.name ?? (date ? 'No project' : 'Someday');
  const [done, setDone] = useState(task?.done ?? false);
  const [subtasks, setSubtasks] = useState(task?.subtasks ?? []);
  const [subtaskTitle, setSubtaskTitle] = useState('');
  const [checklistOpen, setChecklistOpen] = useState(subtasks.length > 0);
  const [filesOpen, setFilesOpen] = useState(hasAttachments);
  const [saving, setSaving] = useState(false);

  useLayoutEffect(() => {
    const element = form.current;
    const title = titleInput.current;
    const heading = title?.parentElement;
    if (
      !entry ||
      !element ||
      !title ||
      !heading ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;

    const bounds = element.getBoundingClientRect();
    const titleBounds = title.getBoundingClientRect();
    const x = entry.titleLeft - (titleBounds.left - bounds.left);
    const y = entry.titleTop - (titleBounds.top - bounds.top);
    const timing = { duration: 0.22, ease: [0.2, 0.75, 0.25, 1] as const };

    // Animate the slot so the following rows move with it. Height returns to auto at the end.
    const expansion = element.animate(
      [
        { height: `${entry.height}px`, overflow: 'clip' },
        { height: `${bounds.height}px`, overflow: 'clip' },
      ],
      {
        duration: timing.duration * 1000,
        easing: `cubic-bezier(${timing.ease.join(',')})`,
      },
    );
    const titleMotion = animate(
      heading,
      { transform: [`translate(${x}px, ${y}px)`, 'none'] },
      timing,
    );
    const details = animate(
      Array.from(element.querySelectorAll('[data-composer-reveal]')),
      { opacity: [0, 1] },
      { duration: timing.duration, ease: [0.4, 0, 0.6, 1] },
    );
    return () => {
      expansion.cancel();
      titleMotion.cancel();
      details.cancel();
    };
  }, [entry]);

  useEffect(() => {
    mounted.current = true;
    const field = titleInput.current;
    if (field) {
      field.focus();
      field.setSelectionRange(field.value.length, field.value.length);
    }
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    const element = form.current;
    function handleKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing) return;
      if (
        event.key === 'Escape' &&
        !inFlight.current &&
        !(
          event.target instanceof HTMLInputElement &&
          event.target.name.startsWith('subtask-')
        )
      ) {
        event.preventDefault();
        onClose();
      } else if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        element?.requestSubmit();
      }
    }
    element?.addEventListener('keydown', handleKey);
    return () => element?.removeEventListener('keydown', handleKey);
  }, [onClose]);

  function addSubtask() {
    if (!subtaskTitle.trim() || subtasks.length >= 100) return;
    setSubtasks((items) => [
      ...items,
      { id: crypto.randomUUID(), title: subtaskTitle.trim(), done: false },
    ]);
    setSubtaskTitle('');
    subtaskInput.current?.focus();
  }

  function removeSubtask(id: string) {
    if (inFlight.current) return false;
    const index = subtasks.findIndex((item) => item.id === id);
    if (index === -1) return false;
    const subtask = subtasks[index];
    const restore = () => {
      if (mounted.current)
        setSubtasks((items) => restoreSubtask(items, subtask, index));
    };
    setSubtasks((items) => items.filter((item) => item.id !== id));
    if (task?.subtasks.some((item) => item.id === id)) {
      void removeSubtaskWithUndo(task.id, id, restore).then((removed) => {
        if (!removed) restore();
      });
    } else {
      toast('Subtask removed', {
        action: { label: 'Undo', onClick: restore },
      });
    }
    return true;
  }

  useImperativeHandle(ref, () => ({
    canDelete: () => !inFlight.current,
    removeSubtask,
  }));

  const save = async (restoreFocus = true, projectDestination?: string) => {
    if (inFlight.current) return;
    if (!title.trim()) {
      titleInput.current?.setCustomValidity('Enter a task name.');
      titleInput.current?.reportValidity();
      return;
    }
    inFlight.current = true;
    setSaving(true);
    try {
      const nextSubtasks = subtasks
        .map((item) => ({ ...item, title: item.title.trim() }))
        .filter((item) => item.title);
      if (subtaskTitle.trim() && nextSubtasks.length < 100)
        nextSubtasks.push({
          id: crypto.randomUUID(),
          title: subtaskTitle.trim(),
          done: false,
        });
      const data = {
        title: title.trim(),
        notes: notes.trim(),
        date: date || null,
        time: date ? (task?.time ?? null) : null,
        projectId: project,
        subtasks: nextSubtasks,
        done,
        completedAt: done ? (task?.completedAt ?? Date.now()) : null,
      };
      // Only write fields changed in this draft. Another action may have updated the task while it was open.
      const patch: Partial<Task> = task
        ? {
            ...(data.title !== task.title && { title: data.title }),
            ...(notes !== task.notes && { notes: data.notes }),
            ...(data.date !== task.date && { date: data.date }),
            ...(data.time !== task.time && { time: data.time }),
            ...(project !== task.projectId && { projectId: project }),
            ...(done !== task.done && { done, completedAt: data.completedAt }),
            ...((subtasks !== task.subtasks || subtaskTitle.trim()) && {
              subtasks: nextSubtasks,
            }),
          }
        : {};
      const saved = task
        ? !Object.keys(patch).length || (await updateTask(task.id, patch))
        : await addTask(data);
      if (saved) {
        if (mounted.current) {
          onClose(restoreFocus);
          if (projectDestination) onProjectOpen?.(projectDestination);
        }
        if (!task) toast.success('Task added');
      }
    } finally {
      inFlight.current = false;
      if (mounted.current) setSaving(false);
    }
  };

  const dismissOnOutsideClick = useEffectEvent((event: MouseEvent) => {
    const element = form.current;
    if (
      !element ||
      !(event.target instanceof Element) ||
      event.composedPath().includes(element) ||
      event.target.closest(
        '[role=dialog], [role=alertdialog], [role=menu], [role=listbox], [data-sonner-toaster], [data-task-move-trigger], [data-task-delete-trigger], [data-slot=dialog-overlay]',
      ) ||
      element.querySelector('[aria-haspopup][aria-expanded=true]') ||
      projectMove.open ||
      inFlight.current
    )
      return;

    if (title.trim()) void save(false);
    else if (!task && !notes.trim() && !subtasks.length && !subtaskTitle.trim())
      onClose(false);
  });

  useEffect(() => {
    function handleClick(event: MouseEvent) {
      dismissOnOutsideClick(event);
    }
    document.addEventListener('click', handleClick, true);
    return () => document.removeEventListener('click', handleClick, true);
  }, []);

  async function duplicate() {
    if (!task || inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    try {
      if ((await duplicateTask(task)) && mounted.current) onClose();
    } finally {
      inFlight.current = false;
      if (mounted.current) setSaving(false);
    }
  }

  const toolbarButton =
    'task-composer-tool size-7 text-muted-foreground hover:text-foreground aria-expanded:text-foreground aria-pressed:text-foreground max-[760px]:size-9';

  return (
    <form
      ref={form}
      data-task-editor={task?.id ?? ''}
      aria-label={task ? 'Task details' : 'New task'}
      aria-busy={saving}
      autoComplete="off"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
      className={`task-editor-form task-composer min-w-0 ${editing ? 'py-2' : ''}`}
    >
      <fieldset disabled={saving} className="min-w-0">
        <div
          data-composer-surface
          className="rounded-2xl bg-(--workspace-composer-background) px-3 pb-2 pt-3.5 shadow-[0_10px_24px_-18px_rgb(0_0_0/.28)] [--composer-content-offset:26px] sm:px-4 sm:pb-2.5 sm:pt-4 dark:shadow-[0_10px_24px_-18px_rgb(0_0_0/.65)]"
        >
          <div className="flex items-start gap-2.5">
            <Checkbox
              data-no-drag
              checked={done}
              onCheckedChange={(checked) => setDone(checked === true)}
              aria-label="Task completed"
              className="task-check mt-1 size-4 rounded-[4px] shadow-none"
            />
            <Textarea
              ref={titleInput}
              aria-label="Task name"
              name="myactivity-task-title"
              placeholder="What needs to be done?"
              autoCapitalize="sentences"
              enterKeyHint="done"
              spellCheck
              rows={1}
              maxLength={300}
              required
              value={title}
              onChange={(event) => {
                event.target.setCustomValidity('');
                setTitle(event.target.value);
              }}
              onKeyDown={(event) => {
                if (
                  event.key !== 'Enter' ||
                  event.nativeEvent.isComposing ||
                  event.shiftKey ||
                  event.metaKey ||
                  event.ctrlKey
                )
                  return;
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }}
              className="min-h-6 min-w-0 flex-1 resize-none overflow-hidden rounded-none border-0 bg-transparent p-0 text-[16px] leading-6 shadow-none [field-sizing:content] placeholder:text-muted-foreground focus-visible:border-0 focus-visible:ring-0 dark:bg-transparent"
            />
          </div>
          <div
            data-composer-reveal
            className="ms-(--composer-content-offset) min-w-0"
          >
            <TaskLinkFields title={title} onChange={setTitle} />
            <TaskDescription
              initialValue={task?.notes ?? ''}
              disabled={saving}
              onChange={setNotes}
            />
            {checklistOpen && (
              <section
                id={`${formId}-checklist`}
                className="mt-4 border-t border-border/90"
                aria-label="Subtasks"
              >
                {subtasks.length > 0 && (
                  <SubtaskList
                    items={subtasks}
                    onChange={setSubtasks}
                    onRemove={removeSubtask}
                    selectedId={selectedSubtaskId}
                    disabled={saving}
                    editable
                  />
                )}
                {subtasks.length < 100 && (
                  <div className="composer-subtask-row">
                    <label
                      htmlFor={`${formId}-new-subtask`}
                      className="flex size-6 -ms-1 items-center justify-center rounded-full text-project-blue"
                    >
                      <CircleIcon aria-hidden="true" className="size-4" />
                    </label>
                    <Input
                      id={`${formId}-new-subtask`}
                      ref={subtaskInput}
                      aria-label="New subtask"
                      placeholder="Add a subtask"
                      value={subtaskTitle}
                      maxLength={300}
                      onChange={(event) => setSubtaskTitle(event.target.value)}
                      onKeyDown={(event) => {
                        if (
                          event.key === 'Enter' &&
                          !event.metaKey &&
                          !event.ctrlKey &&
                          !event.nativeEvent.isComposing
                        ) {
                          event.preventDefault();
                          addSubtask();
                        }
                      }}
                      className="composer-subtask-input"
                    />
                  </div>
                )}
              </section>
            )}
            {task && (
              <div id={`${formId}-files`} className="mt-3" hidden={!filesOpen}>
                <TaskAttachments
                  taskId={task.id}
                  disabled={saving}
                  inputRef={attachmentInput}
                  onFilesSelected={() => setFilesOpen(true)}
                />
              </div>
            )}
          </div>
          <div
            data-composer-toolbar
            data-composer-reveal
            className="mt-2 flex items-center justify-between gap-1 ps-[calc(var(--composer-content-offset)-0.375rem)] sm:mt-2.5"
          >
            <DatePicker
              value={date}
              onChange={setDate}
              className="task-composer-tool h-8 min-w-0 shrink gap-1.5 px-1.5 text-sm max-[761px]:h-10"
            />
            <div className="flex shrink-0 items-center gap-0.5">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="plain"
                    size="icon-sm"
                    className={toolbarButton}
                    aria-label="Checklist"
                    aria-expanded={checklistOpen}
                    aria-controls={
                      checklistOpen ? `${formId}-checklist` : undefined
                    }
                    onClick={() => {
                      setChecklistOpen(!checklistOpen);
                      if (!checklistOpen)
                        requestAnimationFrame(() =>
                          subtaskInput.current?.focus(),
                        );
                    }}
                  >
                    <ListChecks className="size-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Checklist</TooltipContent>
              </Tooltip>
              {task && (
                <>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="plain"
                        size="icon-sm"
                        className={toolbarButton}
                        aria-label="Attachments"
                        onClick={() => {
                          if (
                            attachmentInput.current &&
                            !attachmentInput.current.disabled
                          )
                            attachmentInput.current.click();
                          else setFilesOpen(true);
                        }}
                      >
                        <Paperclip className="size-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Attachments</TooltipContent>
                  </Tooltip>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        type="button"
                        variant="plain"
                        size="icon-sm"
                        className={toolbarButton}
                        aria-label="Task actions"
                      >
                        <MoreHorizontal className="size-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" sideOffset={6}>
                      <DropdownMenuItem onSelect={() => void duplicate()}>
                        <Copy className="size-4" />
                        Duplicate task
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </>
              )}
            </div>
          </div>
        </div>
        <div data-composer-reveal className="flex min-w-0 justify-end px-2.5">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                ref={projectTrigger}
                type="button"
                variant="plain"
                aria-label="Project actions"
                aria-description={projectLabel}
                className="task-composer-tool h-7 min-w-0 max-w-60 gap-1.5 px-1.5 text-xs font-normal text-muted-foreground max-[761px]:h-10"
              >
                {currentProject ? (
                  <CircleIcon
                    className={`size-3 ${projectText[currentProject.color]}`}
                  />
                ) : (
                  <Inbox className="size-3.5" />
                )}
                <span className="truncate">{projectLabel}</span>
                <ChevronDown className="size-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              aria-label="Project actions"
              onCloseAutoFocus={(event) => {
                if (projectMove.open) event.preventDefault();
              }}
            >
              <DropdownMenuItem
                onSelect={() => {
                  if (projectTrigger.current)
                    projectMove.onOpen(projectTrigger.current);
                }}
              >
                <ArrowRight className="size-4" />
                Move
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={!currentProject || !onProjectOpen}
                onSelect={() => {
                  if (currentProject) void save(false, currentProject.id);
                }}
              >
                <ChevronRight className="size-4" />
                Go to project
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </fieldset>
      <ProjectMoveDialog
        open={projectMove.open}
        value={project}
        date={date}
        onClose={projectMove.onClose}
        onRestoreFocus={projectMove.onRestoreFocus}
        onSelect={(id) => {
          setProject(id);
          if (!id) setDate('');
        }}
      />
    </form>
  );
}
