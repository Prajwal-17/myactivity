import { createId } from '@myactivity/shared/domain/ids';
import { TaskLinkFields } from '@/src/features/tasks/TaskLinkFields';
import { useEffect, useId, useRef, useState, type SyntheticEvent } from 'react';
import { AlignLeft, ListChecks, Plus, X } from '@/src/components/ui/icons';
import type { Task } from '@myactivity/shared/domain';
import { toast } from 'sonner';
import { useStore } from '../store';
import { DatePicker } from './DatePicker';
import { ProjectPicker } from './ProjectPicker';
import { TimePicker } from './TimePicker';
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
  const [time, setTime] = useState('');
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
  const submitting = useRef(false);

  useEffect(() => {
    titleInput.current?.focus();
  }, []);

  async function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || submitting.current) return;
    submitting.current = true;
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
        time: date ? time || null : null,
      });
      if (!saved) return;
      if (continueAfterAdd) {
        setTitle('');
        setNotes('');
        setSubtasks([]);
        setTime('');
        setShowDetails(false);
        requestAnimationFrame(() => titleInput.current?.focus());
      } else {
        onClose();
      }
      toast.success('Task added');
    } finally {
      submitting.current = false;
    }
  }

  return (
    <form
      onSubmit={(event) => void submit(event)}
      autoComplete="off"
      className="task-composer rounded-xl border border-border bg-card p-3 transition-colors focus-within:border-muted-foreground/40 max-[760px]:flex max-[760px]:min-h-0 max-[760px]:flex-col max-[760px]:border-0 max-[760px]:bg-transparent max-[760px]:px-0 max-[760px]:shadow-none"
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
            if (!value) setTime('');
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
        {date && (
          <TimePicker
            compact
            value={time}
            onChange={setTime}
            className="h-8 gap-1.5 border-transparent bg-transparent px-2 text-xs font-normal text-muted-foreground shadow-none dark:border-transparent dark:bg-transparent max-[760px]:h-11"
          />
        )}
        <div className="ml-auto flex items-center gap-1 max-[520px]:basis-full max-[520px]:justify-end max-[520px]:border-t max-[520px]:border-border max-[520px]:pt-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-xs text-muted-foreground max-[760px]:h-11"
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            size="sm"
            className="text-xs max-[760px]:h-11"
            disabled={!title.trim()}
          >
            <Plus className="size-4" />
            Add task
          </Button>
        </div>
      </div>
    </form>
  );
}
