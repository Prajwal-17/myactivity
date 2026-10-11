import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { Textarea } from '@/src/components/ui/textarea';
import { Label } from '@/src/components/ui/label';
import { usePlanningMutations } from './planning-queries';
import {
  rangeLabel,
  type PlanKind,
  type PlanRange,
  type PlanningItem,
} from './domain';
import { ErrorFeedback, useOperationId } from './editor-fields';

export function RangeComposer({
  range,
  onClose,
  onEditRange,
}: {
  range: PlanRange;
  onClose: () => void;
  onEditRange: (title: string, notes: string, kind: PlanKind) => void;
}) {
  const [title, setTitle] = useState(''),
    [notes, setNotes] = useState(''),
    [error, setError] = useState<string | null>(null);
  const [kind, setKind] = useState<PlanKind>(
    range.anchorKind === 'weeks' ? 'outcome' : 'work',
  );
  const [saving, setSaving] = useState(false);
  const operation = useOperationId(),
    { write } = usePlanningMutations();
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus({ preventScroll: true });
  }, []);
  async function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      await write<{ item: PlanningItem }>(
        'create',
        'items',
        operation({ ...range, kind, title: title.trim(), notes }),
      );
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save. Try again.');
    } finally {
      setSaving(false);
    }
  }
  return (
    <form
      aria-label="New planning box"
      className="my-3 space-y-3 rounded-xl border border-ring/50 bg-card p-4"
      onSubmit={save}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>{rangeLabel(range)}</span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={saving}
          onClick={() => setKind((k) => (k === 'work' ? 'outcome' : 'work'))}
        >
          Create as {kind === 'work' ? 'outcome' : 'work'}
        </Button>
      </div>
      <div className="flex min-w-0 flex-wrap gap-2">
        <Input
          ref={input}
          aria-label="Plan title"
          className="min-w-0 flex-[1_1_180px]"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={
            kind === 'outcome'
              ? 'What would make this week worthwhile?'
              : 'What do you want to work on?'
          }
          maxLength={300}
          required
          disabled={saving}
        />
        <Button type="submit" disabled={saving || !title.trim()}>
          {saving ? 'Saving…' : 'Add'}
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={saving}
          onClick={onClose}
        >
          Cancel
        </Button>
      </div>
      <details>
        <summary className="cursor-pointer text-xs text-muted-foreground">
          Add notes
        </summary>
        <Label className="mt-2 block">
          Notes
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            disabled={saving}
            maxLength={10000}
          />
        </Label>
      </details>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={saving}
        onClick={() => onEditRange(title, notes, kind)}
      >
        Edit range / Supports outcome
      </Button>
      <ErrorFeedback error={error} />
      {error && (
        <Button type="submit" variant="outline" disabled={saving}>
          Retry save
        </Button>
      )}
    </form>
  );
}
