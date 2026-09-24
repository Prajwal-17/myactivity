import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { AlignLeft, Plus } from 'lucide-react';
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
}: {
  onClose: () => void;
  projectId?: string | null;
  defaultDate?: string;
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
    if (
      await addTask({
        title: title.trim(),
        notes,
        projectId: project,
        date: date || null,
        time: date ? time || null : null,
      })
    ) {
      toast.success('Task added');
      onClose();
    }
  }

  return (
    <form
      onSubmit={(event) => void submit(event)}
      className="task-composer rounded-xl border border-border bg-card px-4 py-3 shadow-sm"
    >
      <label htmlFor="new-task-title" className="sr-only">
        Task name
      </label>
      <Input
        id="new-task-title"
        ref={titleInput}
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder="Add a task…"
        maxLength={300}
        required
        className="h-8 border-0 bg-transparent px-0 text-[17px]! font-medium leading-snug shadow-none placeholder:font-normal focus-visible:border-0 focus-visible:ring-0 dark:bg-transparent"
        style={{ backgroundColor: 'transparent' }}
      />
      {showDetails && (
        <div className="mt-2 space-y-3">
          <label htmlFor="new-task-notes" className="sr-only">
            Description
          </label>
          <Textarea
            id="new-task-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Add a description…"
            maxLength={10000}
            rows={2}
            className="min-h-16 resize-y bg-background text-sm dark:bg-background"
          />
          {date && <TimePicker value={time} onChange={setTime} />}
        </div>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-border pt-2">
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
        <div className="ml-auto flex items-center gap-2 max-[520px]:basis-full max-[520px]:justify-end">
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
