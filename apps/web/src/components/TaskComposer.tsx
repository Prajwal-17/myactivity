import { composerMotion } from './composer-motion';
import {
  MAX_ATTACHMENT_SIZE,
  MAX_SUBTASKS,
  MAX_TASK_TITLE_LENGTH,
} from '@myactivity/shared/domain/constants';
import {
  useEffect,
  useEffectEvent,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type Ref,
} from 'react';
import { animate } from 'motion/mini';
import type { Task } from '@myactivity/shared/domain';
import { useStore } from '@/src/store';
import { useFlushAutosave } from '@/src/lib/use-flush-autosave';
import { toast } from 'sonner';
import { pastedTaskImages } from '@/src/features/attachments/task-clipboard';
import {
  uploadTaskAttachment,
  waitForTaskSync,
} from '@/src/features/attachments/attachment-transfer';
import { Button } from './ui/button';
import { Checkbox } from './ui/checkbox';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  CircleIcon,
  ListChecks,
  Paperclip,
  X,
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
import { ProjectProgressRing } from './ProjectProgressRing';
import { SubtaskList } from './SubtaskList';
import { TaskAttachments } from './TaskAttachments';
import { removeTaskWithUndo } from './task-removal';
import { duplicateTask } from './task-actions';
import { createTaskAutosave, type TaskDraft } from './task-autosave';

export type TaskComposerEntry = {
  height: number;
  titleLeft: number;
  titleTop: number;
};

export type TaskComposerHandle = {
  removeSubtask: (id: string) => boolean;
  deleteTask: () => Promise<boolean>;
  duplicate: () => Promise<void>;
};

type Props = {
  taskId: string;
  ref?: Ref<TaskComposerHandle>;
  selectedSubtaskId?: string;
  task?: Task;
  entry?: TaskComposerEntry;
  projectId?: string | null;
  defaultDate?: string;
  defaultUndatedList?: Task['undatedList'];
  alignWithTaskRows?: boolean;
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
  taskId,
  ref,
  selectedSubtaskId,
  task,
  entry,
  projectId = null,
  defaultDate = '',
  defaultUndatedList,
  alignWithTaskRows = false,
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
  const uploadFiles = useRef<((files: File[]) => Promise<void>) | null>(null);
  const [draftFiles, setDraftFiles] = useState<{ id: string; file: File }[]>(
    [],
  );
  const mounted = useRef(true);
  const inFlight = useRef(false);
  const hasAttachments = useStore((state) =>
    Boolean(task && state.hasAttachments[task.id]),
  );
  const [initialDraft] = useState(() => ({
    title: task?.title ?? '',
    notes: task?.notes ?? '',
  }));
  const [title, setTitle] = useState(initialDraft.title);
  const [notes, setNotes] = useState(initialDraft.notes);
  const [date, setDate] = useState(
    task ? (task.date ?? '') : projectId ? '' : defaultDate,
  );
  const [project, setProject] = useState(task ? task.projectId : projectId);
  const [headingId, setHeadingId] = useState(task?.headingId ?? null);
  const [undatedList, setUndatedList] = useState(
    task ? task.undatedList : defaultUndatedList,
  );
  const currentProject = useStore((state) =>
    state.projects.find((item) => item.id === project),
  );
  const [done, setDone] = useState(task?.done ?? false);
  const [subtasks, setSubtasks] = useState(task?.subtasks ?? []);
  const [pendingSubtask, setPendingSubtask] =
    useState<Task['subtasks'][number]>();
  const subtaskTitle = pendingSubtask?.title ?? '';
  const [checklistOpen, setChecklistOpen] = useState(subtasks.length > 0);
  const [filesOpen, setFilesOpen] = useState(hasAttachments);
  const [saving, setSaving] = useState(false);
  const [autosave] = useState(() =>
    createTaskAutosave(taskId, task, (saved, retry) => {
      const id = `task-save-${taskId}`;
      if (saved) toast.dismiss(id);
      else
        toast.error('Couldn’t save on this device.', {
          id,
          action: { label: 'Retry', onClick: () => void retry() },
        });
    }),
  );
  const draft = useMemo<TaskDraft>(
    () => ({
      title,
      notes,
      date: date || null,
      projectId: project,
      headingId,
      undatedList,
      done,
      subtasks: pendingSubtask?.title.trim()
        ? [...subtasks, pendingSubtask]
        : subtasks,
    }),
    [
      title,
      notes,
      date,
      project,
      headingId,
      undatedList,
      done,
      subtasks,
      pendingSubtask,
    ],
  );
  const lastDraft = useRef(draft);
  useLayoutEffect(() => {
    if (lastDraft.current === draft) return;
    lastDraft.current = draft;
    autosave.update(draft);
  }, [autosave, draft]);
  useFlushAutosave(autosave.flush);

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
    const motion = composerMotion(element);
    const timing = motion.expand;
    const surface = element.querySelector<HTMLElement>(
      '[data-composer-surface]',
    );
    const details = Array.from(
      element.querySelectorAll<HTMLElement>('[data-composer-reveal]'),
    );
    const previousTransform = heading.style.transform;
    const previousShadow = surface?.style.boxShadow;
    const previousOpacities = details.map((detail) => detail.style.opacity);
    const previousHeight = element.style.height;
    const previousOverflow = element.style.overflow;
    element.style.overflow = 'clip';

    // The slot grows in flow so the next row follows the panel, while the
    // title starts at the resting row's text position.
    const expansion = animate(
      element,
      { height: [`${entry.height}px`, `${bounds.height}px`] },
      timing,
    );
    const titleMotion = animate(
      heading,
      { transform: [`translate(${x}px, ${y}px)`, 'none'] },
      timing,
    );
    const detailMotion = animate(details, { opacity: [0, 1] }, motion.reveal);
    const surfaceMotion = surface
      ? animate(
          surface,
          {
            boxShadow: [
              '0 0 0 rgba(0,0,0,0)',
              getComputedStyle(surface).boxShadow,
            ],
          },
          timing,
        )
      : null;
    let active = true;
    const restoreStyles = () => {
      expansion.cancel();
      titleMotion.cancel();
      detailMotion.cancel();
      surfaceMotion?.cancel();
      element.style.height = previousHeight;
      element.style.overflow = previousOverflow;
      heading.style.transform = previousTransform;
      if (surface) surface.style.boxShadow = previousShadow ?? '';
      details.forEach((detail, index) => {
        detail.style.opacity = previousOpacities[index] ?? '';
      });
    };
    void expansion.finished
      .then(() => {
        if (active) restoreStyles();
      })
      .catch(() => {
        // A closed or replaced composer cancels its in-flight animation.
      });
    return () => {
      active = false;
      restoreStyles();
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

  function addSubtask() {
    if (!pendingSubtask?.title.trim() || subtasks.length >= MAX_SUBTASKS)
      return;
    setSubtasks((items) => [
      ...items,
      { ...pendingSubtask, title: pendingSubtask.title.trim() },
    ]);
    setPendingSubtask(undefined);
    subtaskInput.current?.focus();
  }

  function removeSubtask(id: string) {
    if (inFlight.current) return false;
    if (!subtasks.some((item) => item.id === id)) return false;
    setSubtasks((items) => items.filter((item) => item.id !== id));
    return true;
  }

  function addFiles(files: File[]) {
    if (!files.length) return;
    if (task) {
      setFilesOpen(true);
      void uploadFiles.current?.(files);
      return;
    }
    const accepted = files.flatMap((file) => {
      if (!file.size || file.size > MAX_ATTACHMENT_SIZE) {
        toast.error(
          file.name + (file.size ? ' exceeds the 30 MB limit.' : ' is empty.'),
        );
        return [];
      }
      return [{ id: crypto.randomUUID(), file }];
    });
    setDraftFiles((current) => [...current, ...accepted]);
  }

  const pasteAttachments = useEffectEvent((event: ClipboardEvent) => {
    const target = event.target;
    const data = event.clipboardData;
    if (!form.current || !data || inFlight.current || event.defaultPrevented)
      return;
    if (
      target instanceof Element &&
      !form.current.contains(target) &&
      target.closest(
        'input, textarea, [contenteditable], [role=dialog], [role=alertdialog], [role=menu], [data-slot=popover-content]',
      )
    )
      return;

    const files = Array.from(data.files);
    const images = pastedTaskImages(data.getData('text/html'));
    if (images.length) {
      addFiles([
        ...images,
        ...files.filter((file) => !file.type.startsWith('image/')),
      ]);
    } else if (files.length) {
      event.preventDefault();
      addFiles(files);
    }
  });

  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => pasteAttachments(event);
    document.addEventListener('paste', handlePaste, true);
    return () => document.removeEventListener('paste', handlePaste, true);
  }, []);

  async function save(
    restoreFocus = true,
    projectDestination?: string,
    allowEmpty = false,
  ) {
    if (inFlight.current) return;
    const current = useStore.getState().tasks.find(({ id }) => id === taskId);
    if (!title.trim() && !current && !task) {
      if (
        allowEmpty &&
        !notes.trim() &&
        !subtasks.length &&
        !subtaskTitle.trim() &&
        !draftFiles.length
      ) {
        onClose(restoreFocus);
        return;
      }
      titleInput.current?.setCustomValidity('Enter a task name.');
      titleInput.current?.reportValidity();
      return;
    }
    inFlight.current = true;
    setSaving(true);
    const account = useStore.getState().user?.id;
    try {
      if (!(await autosave.flush())) return;
      if (draftFiles.length) {
        let failed = false;
        try {
          await waitForTaskSync(taskId, account);
          for (const { id, file } of draftFiles) {
            if (useStore.getState().user?.id !== account)
              throw new Error(
                'The account changed. This operation was stopped.',
              );
            try {
              await uploadTaskAttachment(taskId, file);
              setDraftFiles((current) =>
                current.filter((item) => item.id !== id),
              );
            } catch (error) {
              failed = true;
              toast.error(
                file.name +
                  ': ' +
                  (error instanceof Error ? error.message : 'Upload failed.'),
              );
            }
          }
        } catch (error) {
          toast.error(
            error instanceof Error
              ? error.message
              : 'Could not upload attachments.',
          );
          return;
        }
        if (failed) return;
      }
      if (mounted.current) {
        onClose(restoreFocus);
        if (projectDestination) onProjectOpen?.(projectDestination);
      }
    } finally {
      inFlight.current = false;
      if (mounted.current) setSaving(false);
    }
  }

  const closeFromKeyboard = useEffectEvent(
    () => void save(true, undefined, true),
  );
  useEffect(() => {
    const element = form.current;
    function handleKey(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        element?.querySelector('[data-drag-source]')
      )
        return;
      if (
        event.key === 'Escape' &&
        !inFlight.current &&
        !(
          event.target instanceof HTMLInputElement &&
          event.target.name.startsWith('subtask-')
        )
      ) {
        event.preventDefault();
        closeFromKeyboard();
      } else if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        element?.requestSubmit();
      }
    }
    function handleFocusOut(event: FocusEvent) {
      const target = event.relatedTarget;
      if (
        target instanceof Element &&
        !element?.contains(target) &&
        !target.closest('[data-task-delete-trigger]') &&
        !inFlight.current
      )
        void autosave.flush();
    }
    element?.addEventListener('focusout', handleFocusOut);
    element?.addEventListener('keydown', handleKey);
    return () => {
      element?.removeEventListener('focusout', handleFocusOut);
      element?.removeEventListener('keydown', handleKey);
    };
  }, [autosave]);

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

    if (
      title.trim() ||
      task ||
      useStore.getState().tasks.some(({ id }) => id === taskId)
    )
      void save(false);
    else if (
      !task &&
      !notes.trim() &&
      !subtasks.length &&
      !subtaskTitle.trim() &&
      !draftFiles.length
    )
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
      if (!(await autosave.flush())) return;
      const current = useStore.getState().tasks.find(({ id }) => id === taskId);
      if (current && (await duplicateTask(current)) && mounted.current)
        onClose();
    } finally {
      inFlight.current = false;
      if (mounted.current) setSaving(false);
    }
  }

  async function deleteTask() {
    if (inFlight.current) return false;
    inFlight.current = true;
    setSaving(true);
    try {
      await autosave.discard();
      const target = useStore.getState().tasks.find(({ id }) => id === taskId);
      const removed = !target || (await removeTaskWithUndo(target));
      if (!removed) autosave.update(draft);
      return removed;
    } finally {
      inFlight.current = false;
      if (mounted.current) setSaving(false);
    }
  }

  useImperativeHandle(ref, () => ({
    deleteTask,
    duplicate,
    removeSubtask,
  }));

  const toolbarButton =
    'task-composer-tool size-7 text-muted-foreground hover:text-foreground aria-expanded:text-foreground aria-pressed:text-foreground max-mobile:size-9';
  const showCalendarTool = !date && project !== null;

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
          className={`rounded-xl bg-(--workspace-composer-background) pb-2 pt-3.5 shadow-(--workspace-composer-shadow) sm:pb-2.5 sm:pt-4 ${alignWithTaskRows ? 'px-(--task-row-inset) [--composer-content-offset:24px]' : 'px-3 [--composer-content-offset:26px] sm:px-4'}`}
        >
          <div
            className={`flex items-start ${alignWithTaskRows ? 'gap-2' : 'gap-2.5'}`}
          >
            <Checkbox
              data-no-drag
              checked={done}
              onCheckedChange={(checked) => setDone(checked === true)}
              aria-label="Task completed"
              className={`task-check mt-1 shadow-none ${alignWithTaskRows ? 'mx-px size-3.5 rounded-(--ui-radius-checkbox-compact)' : 'size-4'}`}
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
              maxLength={MAX_TASK_TITLE_LENGTH}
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
            <TaskDescription
              initialValue={initialDraft.notes}
              disabled={saving}
              onChange={setNotes}
            />
            {checklistOpen && (
              <section
                id={`${formId}-checklist`}
                className="mt-4"
                aria-label="Subtasks"
              >
                {subtasks.length > 0 && (
                  <SubtaskList
                    items={subtasks}
                    onChange={setSubtasks}
                    onRemove={removeSubtask}
                    onCommitTitle={autosave.flush}
                    selectedId={selectedSubtaskId}
                    disabled={saving}
                    editable
                  />
                )}
                {subtasks.length < MAX_SUBTASKS && (
                  <div className="composer-subtask-row border-b-0">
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
                      maxLength={MAX_TASK_TITLE_LENGTH}
                      onChange={(event) => {
                        const title = event.currentTarget.value;
                        setPendingSubtask((current) =>
                          title
                            ? {
                                id:
                                  current &&
                                  (title.trim() || !current.title.trim())
                                    ? current.id
                                    : crypto.randomUUID(),
                                title,
                                done: false,
                              }
                            : undefined,
                        );
                      }}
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
                  uploadRef={uploadFiles}
                  onFilesSelected={() => setFilesOpen(true)}
                />
              </div>
            )}
            {!task && (
              <>
                <input
                  ref={attachmentInput}
                  type="file"
                  multiple
                  className="sr-only"
                  tabIndex={-1}
                  aria-label="Choose task attachments"
                  onChange={(event) => {
                    addFiles(Array.from(event.currentTarget.files ?? []));
                    event.currentTarget.value = '';
                  }}
                />
                {draftFiles.length > 0 && (
                  <ul
                    aria-label="Pending attachments"
                    className="mt-3 space-y-1"
                  >
                    {draftFiles.map(({ id, file }) => (
                      <li key={id} className="flex items-center gap-2 text-sm">
                        <Paperclip className="size-4 shrink-0 text-muted-foreground" />
                        <span className="min-w-0 truncate">{file.name}</span>
                        <Button
                          type="button"
                          variant="plain"
                          size="icon-sm"
                          aria-label={`Remove ${file.name}`}
                          onClick={() =>
                            setDraftFiles((current) =>
                              current.filter((item) => item.id !== id),
                            )
                          }
                        >
                          <X className="size-4" />
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
          <div
            data-composer-toolbar
            data-composer-reveal
            className={`mt-2 flex items-center ps-(--composer-content-offset) sm:mt-2.5 ${showCalendarTool ? 'gap-0.5' : 'gap-2'}`}
          >
            <DatePicker
              value={date}
              noDateList={project ? null : (undatedList ?? 'inbox')}
              onChange={setDate}
              className={
                showCalendarTool
                  ? 'task-composer-tool ms-auto h-8 w-7 px-0 text-muted-foreground hover:text-foreground aria-expanded:text-foreground max-mobile:h-10 max-mobile:w-9'
                  : 'task-composer-tool h-8 min-w-0 justify-start gap-1.5 px-0 text-sm font-normal text-muted-foreground max-mobile:h-10'
              }
            />
            <div
              className={`flex shrink-0 items-center gap-0.5 ${showCalendarTool ? '' : 'ms-auto'}`}
            >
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
            </div>
          </div>
        </div>
        {currentProject && (
          <div data-composer-reveal className="flex min-w-0 justify-end px-2.5">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  ref={projectTrigger}
                  type="button"
                  variant="plain"
                  aria-label="Project actions"
                  aria-description={currentProject.name}
                  className="task-composer-tool h-7 min-w-0 max-w-60 gap-1.5 px-1.5 text-sm font-normal text-muted-foreground max-[761px]:h-10"
                >
                  <ProjectProgressRing
                    projectId={currentProject.id}
                    className="size-3"
                  />
                  <span className="truncate">{currentProject.name}</span>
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
                  <ArrowRight />
                  Move
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={!onProjectOpen}
                  onSelect={() => void save(false, currentProject.id)}
                >
                  <ChevronRight />
                  Go to project
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </fieldset>
      <ProjectMoveDialog
        open={projectMove.open}
        task={{
          projectId: project,
          headingId,
          date: date || null,
          undatedList,
        }}
        onClose={projectMove.onClose}
        onRestoreFocus={projectMove.onRestoreFocus}
        onSelect={(destination) => {
          if ('list' in destination) {
            setProject(null);
            setHeadingId(null);
            setUndatedList(
              destination.list === 'inbox' ? null : destination.list,
            );
            setDate('');
            setDone(false);
          } else {
            setProject(destination.projectId);
            setHeadingId(destination.headingId ?? null);
            setUndatedList(null);
          }
        }}
      />
    </form>
  );
}
