import { useState, type SubmitEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import { Textarea } from '@/src/components/ui/textarea';
import { dayKey, weekStart } from '@/src/lib/dates';
import { dateSchema, type CuriosityItem } from '../planning/domain';
import { ErrorFeedback, useOperationId } from '../planning/editor-fields';
import {
  useCuriosity,
  usePlanningMutations,
} from '../planning/planning-queries';

function QuestionRow({
  item,
  exploredWeek,
}: {
  item: CuriosityItem;
  exploredWeek: string;
}) {
  const [editing, setEditing] = useState(false),
    [question, setQuestion] = useState(item.question),
    [notes, setNotes] = useState(item.notes);
  const [target, setTarget] = useState(exploredWeek),
    [choosingWeek, setChoosingWeek] = useState(false);
  const [error, setError] = useState<string | null>(null),
    [saving, setSaving] = useState(false),
    [lastAction, setLastAction] = useState<'edit' | 'archive' | 'explore'>(
      'edit',
    );
  const { write } = usePlanningMutations(),
    operation = useOperationId();
  async function save(action: 'edit' | 'archive' | 'explore') {
    setLastAction(action);
    setSaving(true);
    setError(null);
    try {
      if (action === 'explore') {
        if (!dateSchema.safeParse(target).success)
          throw new Error('Choose a real week.');
        await write(
          item.id,
          `curiosity/${item.id}/explore`,
          operation({ weekStart: weekStart(target) }),
        );
        setChoosingWeek(false);
      } else
        await write(
          item.id,
          `curiosity/${item.id}`,
          operation(
            action === 'archive'
              ? { archived: !item.archivedAt }
              : { question: question.trim(), notes },
          ),
          'PATCH',
        );
      setEditing(false);
      operation.reset();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save question.');
    } finally {
      setSaving(false);
    }
  }
  return (
    <li className="space-y-2 border-b border-border py-4">
      {editing ? (
        <>
          <Label className="block space-y-2">
            Question
            <Input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              maxLength={300}
              disabled={saving}
            />
          </Label>
          <Label className="block space-y-2">
            Notes
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={10000}
              disabled={saving}
            />
          </Label>
          <Button
            size="sm"
            disabled={saving || !question.trim()}
            onClick={() => void save('edit')}
          >
            Save question
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={saving}
            onClick={() => setEditing(false)}
          >
            Cancel
          </Button>
        </>
      ) : (
        <>
          <p className="break-words text-sm font-medium">{item.question}</p>
          {item.notes && (
            <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">
              {item.notes}
            </p>
          )}
        </>
      )}
      {item.latestExploredWeek && (
        <p className="text-xs text-muted-foreground">
          Last explored · Week of {item.latestExploredWeek}
        </p>
      )}
      {!editing && (
        <div className="flex flex-wrap gap-1">
          <Button
            size="sm"
            variant="ghost"
            disabled={saving}
            onClick={() => setChoosingWeek((v) => !v)}
          >
            {item.latestExploredWeek ? 'Explore again' : 'Explore this week'}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={saving}
            onClick={() => setEditing(true)}
          >
            Edit question
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={saving}
            onClick={() => void save('archive')}
          >
            {item.archivedAt ? 'Restore' : 'Archive'}
          </Button>
        </div>
      )}
      {choosingWeek && (
        <div className="flex flex-wrap items-end gap-2">
          <Label className="space-y-2">
            Explore in week
            <Input
              aria-label="Explore in week"
              type="date"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              disabled={saving}
            />
          </Label>
          <Button
            size="sm"
            disabled={saving}
            onClick={() => void save('explore')}
          >
            {saving ? 'Saving…' : 'Create week outcome'}
          </Button>
          <p className="w-full text-xs text-muted-foreground">
            Creates an outcome for the whole week. The original question stays
            here.
          </p>
        </div>
      )}
      <ErrorFeedback error={error} />
      {error && (
        <Button
          size="sm"
          variant="outline"
          disabled={saving}
          onClick={() => void save(lastAction)}
        >
          Retry
        </Button>
      )}
    </li>
  );
}
export function CuriosityList({
  exploredWeek = weekStart(dayKey()),
}: {
  exploredWeek?: string;
}) {
  const query = useCuriosity(),
    client = useQueryClient();
  const [question, setQuestion] = useState(''),
    [notes, setNotes] = useState(''),
    [archived, setArchived] = useState(false);
  const [error, setError] = useState<string | null>(null),
    [saving, setSaving] = useState(false);
  const { write } = usePlanningMutations(),
    operation = useOperationId();
  async function capture(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!question.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      await write(
        'capture-question',
        'curiosity',
        operation({ question: question.trim(), notes }),
      );
      setQuestion('');
      setNotes('');
      operation.reset();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not capture question.');
    } finally {
      setSaving(false);
    }
  }
  return (
    <div>
      <form onSubmit={capture} className="mb-6 space-y-3">
        <Label className="block space-y-2">
          What are you curious about?
          <Input
            aria-label="New curiosity question"
            placeholder="A question worth exploring…"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            maxLength={300}
            required
            disabled={saving}
          />
        </Label>
        <details>
          <summary className="cursor-pointer text-xs text-muted-foreground">
            Add notes
          </summary>
          <Textarea
            aria-label="Question notes"
            className="mt-2"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={10000}
            disabled={saving}
          />
        </details>
        <Button type="submit" disabled={saving || !question.trim()}>
          {saving ? 'Saving…' : error ? 'Retry capture' : 'Capture question'}
        </Button>
        <ErrorFeedback error={error} />
      </form>
      <div className="mb-3 flex gap-1">
        <Button
          size="sm"
          variant={!archived ? 'secondary' : 'ghost'}
          aria-pressed={!archived}
          onClick={() => setArchived(false)}
        >
          Active
        </Button>
        <Button
          size="sm"
          variant={archived ? 'secondary' : 'ghost'}
          aria-pressed={archived}
          onClick={() => setArchived(true)}
        >
          Archived
        </Button>
      </div>
      {query.isPending && (
        <output className="py-8 text-sm text-muted-foreground">
          Loading questions…
        </output>
      )}
      {query.error && (
        <ErrorFeedback
          error={query.error.message}
          reload={() =>
            void client.invalidateQueries({ queryKey: ['planning'] })
          }
        />
      )}
      {query.data && (
        <ul>
          {query.data.items
            .filter((i) => Boolean(i.archivedAt) === archived)
            .map((item) => (
              <QuestionRow
                key={item.id}
                item={item}
                exploredWeek={exploredWeek}
              />
            ))}
        </ul>
      )}
      {query.data &&
        !query.data.items.some((i) => Boolean(i.archivedAt) === archived) && (
          <p className="py-8 text-sm text-muted-foreground">
            {archived
              ? 'No archived questions.'
              : 'Keep questions here until you choose a week to explore them.'}
          </p>
        )}
    </div>
  );
}
