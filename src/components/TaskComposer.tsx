import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { AlignLeft, Plus } from '@/src/components/ui/icons';
import { toast } from 'sonner';
import { useStore } from '../store';
import { DatePicker } from './DatePicker';
import { ProjectPicker } from './ProjectPicker';
import { TimePicker } from './TimePicker';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';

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
  const addTask = useStore((state) => state.addTask);
  const busy = useStore((state) => state.busy);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [time, setTime] = useState('');
  const [project, setProject] = useState(projectId);
  const [showDetails, setShowDetails] = useState(false);
  const titleInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    titleInput.current?.focus();
  }, []);

  async function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || busy) return;
    const submittedTitle = title.trim();
    const pending = addTask({
      title: submittedTitle,
      notes,
      projectId: project,
      date: date || null,
      time: date ? time || null : null,
    });
    if (continueAfterAdd) {
      setTitle('');
      setNotes('');
      setTime('');
      setShowDetails(false);
      requestAnimationFrame(() => titleInput.current?.focus());
    } else {
      onClose();
    }
    if (await pending) toast.success('Task added');
    else if (continueAfterAdd) {
      setTitle(submittedTitle);
      requestAnimationFrame(() => titleInput.current?.focus());
    }
  }

  return (
    <form
      onSubmit={(event) => void submit(event)}
      autoComplete="off"
      className="task-composer rounded-xl border border-border bg-card px-4 py-3 shadow-sm max-[760px]:flex max-[760px]:min-h-0 max-[760px]:flex-col max-[760px]:border-0 max-[760px]:bg-transparent max-[760px]:px-0 max-[760px]:shadow-none"
    >
      <label htmlFor="new-task-title" className="sr-only">
        Task name
      </label>
      <Input
        id="new-task-title"
        name="todo-new-task-title"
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
        className="h-10 rounded-lg border-input bg-background/35 px-3 text-[17px]! font-medium leading-snug shadow-none placeholder:font-normal dark:bg-background/35 max-[760px]:h-11 max-[760px]:text-[18px]! max-[760px]:font-[600] max-[760px]:tracking-[-0.2px]"
        onKeyDown={(event) => {
          if (event.key === 'Escape') onClose();
        }}
      />
      {showDetails && (
        <div className="mt-2 space-y-3">
          <label htmlFor="new-task-notes" className="sr-only">
            Description
          </label>
          <Textarea
            id="new-task-notes"
            name="todo-new-task-description"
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
            className="task-composer-notes min-h-10 max-h-40 resize-none overflow-y-auto rounded-lg border-input bg-background/25 px-3 py-2 text-sm leading-5 [field-sizing:content] dark:bg-background/25 max-[760px]:text-[16px] max-[760px]:leading-6"
          />
          {date && <TimePicker value={time} onChange={setTime} />}
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3 max-[760px]:gap-1.5">
        <ProjectPicker value={project} onChange={setProject} />
        <DatePicker
          value={date}
          onChange={(value) => {
            setDate(value);
            if (!value) setTime('');
          }}
        />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={showDetails ? 'Hide details' : 'Add description or time'}
          aria-expanded={showDetails}
          className="text-muted-foreground"
          onClick={() => setShowDetails((value) => !value)}
        >
          <AlignLeft className="size-4" />
          <span className="hidden sm:inline">Details</span>
        </Button>
        <div className="ml-auto flex items-center gap-2 max-[520px]:mt-2 max-[520px]:basis-full max-[520px]:justify-end">
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={!title.trim() || busy}>
            <Plus className="size-4" />
            {busy ? 'Adding…' : 'Add task'}
          </Button>
        </div>
      </div>
    </form>
  );
}
