import { useDraftGuard } from '@/src/features/tasks/use-draft-guard';
import { ConfirmDialog } from './ConfirmDialog';
import { createId } from '@myactivity/shared/domain/ids';
import { TaskLinkFields } from '@/src/features/tasks/TaskLinkFields';
import { useEffect, useId, useRef, useState, type SyntheticEvent } from 'react';
import { AlignLeft, ListChecks, Plus, X } from '@/src/components/ui/icons';
import type { DayPart, Task } from '@myactivity/shared/domain';
import { toast } from 'sonner';
import { useStore } from '../store';
import { DatePicker } from './DatePicker';
import { ProjectPicker } from './ProjectPicker';
import { DayPartPicker } from './DayPartPicker';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';

export function TaskComposer({
  onClose,
  projectId = null,
  defaultDate = '',
  continueAfterAdd = false,
}: {
  onClose: () => void;
  projectId?: string | null;
  defaultDate?: string;
  continueAfterAdd?: boolean;
}) {
  const formId = useId();
  const addTask = useStore((state) => state.addTask);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [dayPart, setDayPart] = useState<DayPart | null>(null);
  const [project, setProject] = useState(projectId);
  const [showDetails, setShowDetails] = useState(false);
  const [subtasks, setSubtasks] = useState<Task['subtasks']>([]);
  const subtaskInputs = useRef<Map<string, HTMLInputElement>>(new Map());
  function addSubtask() {
    if (subtasks.length >= 100) return;
    const id = createId();
    setSubtasks((items) => [...items, { id, title: '', done: false }]);
    requestAnimationFrame(() => subtaskInputs.current.get(id)?.focus());
  }
  const titleInput = useRef<HTMLInputElement>(null);
  const [submitting, setSubmitting] = useState(false);
  const [baseline, setBaseline] = useState({
    date: defaultDate,
    project: projectId,
    dayPart: null as DayPart | null,
  });
  const dirty =
    Boolean(title || notes || subtasks.length) ||
    date !== baseline.date ||
    project !== baseline.project ||
    dayPart !== baseline.dayPart;
  const guard = useDraftGuard(dirty, submitting, onClose);

  useEffect(() => {
    titleInput.current?.focus();
  }, []);

  async function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || submitting) return;
    setSubmitting(true);
    try {
      const submittedTitle = title.trim();
      const saved = await addTask({
        title: submittedTitle,
        notes,
        subtasks: subtasks
          .filter((item) => item.title.trim())
          .map((item) => ({ ...item, title: item.title.trim() })),
        projectId: project,
        date: date || null,
        ...(date && dayPart ? { dayPart } : {}),
      });
      if (!saved) return;
      if (continueAfterAdd) {
        setBaseline({ date, project, dayPart });
        setTitle('');
        setNotes('');
        setSubtasks([]);

        setShowDetails(false);
        requestAnimationFrame(() => titleInput.current?.focus());
      } else {
        guard.finish();
      }
      toast.success('Task added');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={(event) => void submit(event)}
      autoComplete="off"
      className="task-composer rounded-lg border border-border bg-card p-3 transition-colors duration-feedback focus-within:border-input max-[760px]:flex max-[760px]:min-h-0 max-[760px]:flex-col max-[760px]:border-0 max-[760px]:bg-transparent max-[760px]:px-0"
    >
      <label htmlFor={`${formId}-title`} className="sr-only">
        Task name
      </label>
      <Input
        id={`${formId}-title`}
        name="myactivity-new-task-title"
        type="text"
        inputMode="text"
        autoComplete="off"
        autoCapitalize="sentences"
        spellCheck
        data-1p-ignore
        data-lpignore="true"
        ref={titleInput}
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder="Add a task…"
        maxLength={300}
        required
        className="h-11 rounded-md border-0 bg-transparent px-2 text-[16px]! font-medium leading-6 shadow-none placeholder:font-normal focus-visible:border-transparent focus-visible:ring-0 dark:bg-transparent max-[760px]:h-12"
        onKeyDown={(event) => {
          if (event.key === 'Escape') onClose();
        }}
      />
      <TaskLinkFields title={title} onChange={setTitle} />
      {showDetails && (
        <div id={`${formId}-details`} className="px-2 pb-2">
          <label htmlFor={`${formId}-notes`} className="sr-only">
            Description
          </label>
          <Textarea
            id={`${formId}-notes`}
            name="myactivity-new-task-description"
            autoComplete="off"
            autoCapitalize="sentences"
            spellCheck
            data-1p-ignore
            data-lpignore="true"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Add a description…"
            maxLength={10000}
            rows={1}
            className="task-composer-notes min-h-10 max-h-40 resize-none overflow-y-auto rounded-none border-0 bg-transparent px-0 py-1 text-sm leading-6 shadow-none focus-visible:border-transparent focus-visible:ring-0 [field-sizing:content] dark:bg-transparent max-[760px]:text-[16px] max-[760px]:leading-6"
          />
        </div>
      )}
      {subtasks.length > 0 && (
        <div className="mx-2 mb-2 space-y-0.5" aria-label="Subtasks">
          {subtasks.map((item, index) => (
            <div key={item.id} className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="size-3.5 shrink-0 rounded-[4px] border border-muted-foreground/50"
              />
              <Input
                ref={(element) => {
                  if (element) subtaskInputs.current.set(item.id, element);
                  else subtaskInputs.current.delete(item.id);
                }}
                aria-label={`Subtask ${index + 1}`}
                placeholder="Add a subtask…"
                value={item.title}
                maxLength={300}
                className="h-9 border-0 bg-transparent px-0 text-sm shadow-none focus-visible:ring-0 dark:bg-transparent max-[760px]:h-11"
                onChange={(event) =>
                  setSubtasks((items) =>
                    items.map((child) =>
                      child.id === item.id
                        ? { ...child, title: event.target.value }
                        : child,
                    ),
                  )
                }
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    if (item.title.trim()) addSubtask();
                  }
                }}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="text-muted-foreground max-[760px]:size-11"
                aria-label={`Remove subtask ${index + 1}`}
                onClick={() =>
                  setSubtasks((items) =>
                    items.filter((child) => child.id !== item.id),
                  )
                }
              >
                <X className="size-3.5" />
              </Button>
            </div>
          ))}
        </div>
      )}
      <div className="mt-1 flex flex-wrap items-center gap-x-1 gap-y-2">
        <ProjectPicker
          value={project}
          onChange={setProject}
          className="h-8 max-w-[min(40%,200px)] gap-1.5 border-transparent bg-transparent px-2 text-xs font-normal shadow-none dark:border-transparent dark:bg-transparent max-[760px]:h-11"
        />
        <DatePicker
          className="h-8 gap-1.5 border-transparent bg-transparent px-2 text-xs font-normal text-muted-foreground shadow-none dark:border-transparent dark:bg-transparent max-[760px]:h-11"
          value={date}
          onChange={(value) => {
            setDate(value);
            if (!value) setDayPart(null);
          }}
        />
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={showDetails ? 'Hide description' : 'Add description'}
              aria-expanded={showDetails}
              aria-controls={`${formId}-details`}
              className="text-muted-foreground aria-expanded:bg-accent aria-expanded:text-foreground max-[760px]:size-11"
              onClick={() => setShowDetails((value) => !value)}
            >
              <AlignLeft className="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent sideOffset={6}>
            {showDetails ? 'Hide description' : 'Add description'}
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Add subtask"
              disabled={subtasks.length >= 100}
              className="text-muted-foreground max-[760px]:size-11"
              onClick={addSubtask}
            >
              <ListChecks className="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent sideOffset={6}>Add subtask</TooltipContent>
        </Tooltip>
        {date && <DayPartPicker value={dayPart} onChange={setDayPart} />}
        <div className="ml-auto flex items-center gap-1 max-[520px]:basis-full max-[520px]:justify-end max-[520px]:border-t max-[520px]:border-border max-[520px]:pt-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-xs text-muted-foreground max-[760px]:h-11"
            onClick={guard.close}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            size="sm"
            className="text-xs max-[760px]:h-11"
            disabled={submitting || !title.trim()}
          >
            <Plus className="size-4" />
            Add task
          </Button>
        </div>
      </div>
      <ConfirmDialog
        open={guard.open}
        onOpenChange={(next) => {
          if (!next) guard.cancel();
        }}
        title="Discard unsaved task?"
        description="Your draft will be lost."
        cancelLabel="Keep editing"
        confirmLabel="Discard task"
        busy={submitting}
        onConfirm={guard.discard}
      />
    </form>
  );
}
