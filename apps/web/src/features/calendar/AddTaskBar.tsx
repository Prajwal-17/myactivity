import { Plus } from '@/src/components/ui/icons';
import { Kbd } from '@/src/components/ui/kbd';
import { useRef, useState } from 'react';
import { toast } from 'sonner';

/** The docked add-task bar (plans/02 §1.3, plans/03 §7): the Day view's
 *  Any.do-style bottom input, prefilled with the viewed date; Enter saves.
 *  Remounts per date so drafts never leak across days. */

export function AddTaskBar({
  date,
  mobile,
  onCreate,
}: {
  date: string;
  mobile: boolean;
  onCreate: (title: string) => Promise<boolean>;
}) {
  const [title, setTitle] = useState('');
  const [saving, setSaving] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function submit() {
    const trimmed = title.trim();
    if (!trimmed || saving) return;
    setSaving(true);
    const saved = await onCreate(trimmed);
    setSaving(false);
    if (saved) {
      setTitle('');
      toast.success('Task added');
      if (!mobile) input.current?.focus({ preventScroll: true });
    }
  }

  return (
    <form
      data-add-task-bar
      className="sticky bottom-0 z-10 flex items-center gap-2 border-t border-border bg-background px-3 py-2 max-[760px]:pb-[max(8px,env(safe-area-inset-bottom))]"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <Plus
        className="size-4 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
      <input
        ref={input}
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder="Add task"
        aria-label={`Add task for ${date}`}
        maxLength={300}
        autoComplete="off"
        spellCheck
        data-1p-ignore
        data-lpignore="true"
        className="h-9 min-w-0 flex-1 rounded-full bg-muted px-3 text-[13px] shadow-none outline-none placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-ring"
      />
      {!mobile && title.trim() && (
        <button
          type="submit"
          className="rounded-full bg-primary px-3 py-1 text-[12px] font-medium text-primary-foreground"
        >
          Add
        </button>
      )}
      {!mobile && !title.trim() && <Kbd>Alt N</Kbd>}
    </form>
  );
}
