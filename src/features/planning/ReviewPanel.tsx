import Link from 'next/link';
import { useState, type SubmitEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import { Textarea } from '@/src/components/ui/textarea';
import { Checkbox } from '@/src/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/src/components/ui/select';
import { MarkdownPreview } from '@/src/components/MarkdownPreview';
import { dayKey, shiftDay } from '@/src/lib/dates';
import {
  usePlanningQuery,
  usePlanningMutations,
  type ReviewData,
} from './planning-queries';
import { ErrorFeedback, OutcomeField, useOperationId } from './editor-fields';
import {
  overlaps,
  rangeLabel,
  rangeOf,
  type PlanningItem,
  type ReviewSnapshot,
} from './domain';

function ReviewItem({
  item,
  snapshot,
  onOpen,
  editing,
}: {
  item: PlanningItem;
  snapshot: ReviewSnapshot;
  onOpen: (id: string) => void;
  editing: boolean;
}) {
  const original = rangeOf(item, true),
    current = rangeOf(item);
  const changed =
    item.originalTitle !== item.title ||
    JSON.stringify(original) !== JSON.stringify(current);
  const continued =
    item.disposition === 'open' &&
    item.intendedEnd &&
    item.intendedEnd > snapshot.periodEnd;
  return (
    <li className="space-y-1 border-b border-border py-3 text-sm">
      <p className="break-words font-medium">{item.originalTitle}</p>
      <p className="text-xs text-muted-foreground">{rangeLabel(original)}</p>
      {dayKey(new Date(item.createdAt)) > snapshot.periodStart && (
        <p className="text-xs text-muted-foreground">
          Added later · {dayKey(new Date(item.createdAt))}
        </p>
      )}
      {original && original.start < snapshot.periodStart && (
        <p className="text-xs text-muted-foreground">Started earlier</p>
      )}
      {original &&
        original.end > snapshot.periodEnd &&
        snapshot.periodType === 'month' && (
          <p className="text-xs text-muted-foreground">Continues next month</p>
        )}
      {changed && (
        <p className="break-words text-xs text-muted-foreground">
          Latest intent: {item.title} · {rangeLabel(current)}
        </p>
      )}
      {item.disposition === 'rescheduled' && (
        <p className="text-xs text-muted-foreground">
          Moved to another week ·{' '}
          {item.carriedToId && (
            <button
              type="button"
              className="text-primary-text underline underline-offset-2"
              onClick={() => onOpen(item.carriedToId!)}
            >
              Open successor
            </button>
          )}
        </p>
      )}
      {item.carriedFromId && (
        <p className="text-xs text-muted-foreground">
          Moved from an earlier week ·{' '}
          <button
            type="button"
            className="text-primary-text underline underline-offset-2"
            onClick={() => onOpen(item.carriedFromId!)}
          >
            Open source
          </button>
        </p>
      )}
      {item.disposition === 'dropped' && (
        <p className="text-xs text-muted-foreground">Dropped</p>
      )}
      {item.disposition === 'done' && (
        <p className="text-xs text-success">
          {item.kind === 'outcome' ? 'Achieved' : 'Done'} · {item.completedOn}
        </p>
      )}
      {continued && (
        <p className="text-xs text-muted-foreground">
          Continues through {item.intendedEnd}
        </p>
      )}
      {item.notes && item.kind === 'outcome' && (
        <p className="whitespace-pre-wrap break-words text-xs text-muted-foreground">
          {item.notes}
        </p>
      )}
      {editing &&
        (item.disposition === 'open' || item.disposition === 'dropped') && (
          <Button size="sm" variant="ghost" onClick={() => onOpen(item.id)}>
            {item.disposition === 'dropped'
              ? 'Reopen intention'
              : continued
                ? 'Edit progress / range'
                : 'Move / Drop / Resolve'}
          </Button>
        )}
    </li>
  );
}
function AccomplishmentForm({ items }: { items: PlanningItem[] }) {
  const [title, setTitle] = useState(''),
    [completedOn, setCompletedOn] = useState(dayKey()),
    [parent, setParent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null),
    [saving, setSaving] = useState(false);
  const { write } = usePlanningMutations(),
    operation = useOperationId();
  async function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await write(
        'accomplishment',
        'accomplishments',
        operation({
          title: title.trim(),
          completedOn,
          parentOutcomeId: parent,
        }),
      );
      setTitle('');
      operation.reset();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Could not save accomplishment.',
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <form
      onSubmit={save}
      className="my-4 space-y-3 rounded-xl border border-border p-4"
    >
      <Label className="block space-y-2">
        Accomplishment
        <Input
          aria-label="Accomplishment"
          placeholder="What actually happened?"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          disabled={saving}
          maxLength={300}
          required
        />
      </Label>
      <Label className="block space-y-2">
        Actual date
        <Input
          aria-label="Accomplishment actual date"
          type="date"
          value={completedOn}
          onChange={(e) => setCompletedOn(e.target.value)}
          disabled={saving}
          required
        />
      </Label>
      <OutcomeField
        items={items}
        value={parent}
        onChange={setParent}
        disabled={saving}
      />
      <Button type="submit" disabled={saving || !title.trim()}>
        {saving
          ? 'Saving…'
          : error
            ? 'Retry accomplishment'
            : 'Add accomplishment'}
      </Button>
      <ErrorFeedback error={error} />
    </form>
  );
}
function TaskImport({ start, end }: { start: string; end: string }) {
  const tasks = usePlanningQuery<{
    tasks: { id: string; title: string; completedAt: string }[];
  }>(`completed-tasks?start=${start}&end=${end}`);
  const [selected, setSelected] = useState<string[]>([]),
    [error, setError] = useState<string | null>(null),
    [saving, setSaving] = useState(false);
  const { write } = usePlanningMutations();
  async function include() {
    setSaving(true);
    setError(null);
    try {
      for (const id of selected)
        await write('task:' + id, 'accomplishments', {
          operationId: 'task-import:' + id,
          sourceTaskId: id,
        });
      setSelected([]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not import.');
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="my-4 space-y-3 rounded-xl border border-border p-4">
      {tasks.isPending && <output>Loading completed tasks…</output>}
      {tasks.error && (
        <ErrorFeedback
          error={tasks.error.message}
          reload={() => void tasks.refetch()}
        />
      )}
      {tasks.data?.tasks.map((task) => (
        <Label key={task.id} className="flex items-start gap-2 text-sm">
          <Checkbox
            checked={selected.includes(task.id)}
            disabled={saving}
            onCheckedChange={(v) =>
              setSelected((ids) =>
                v ? [...ids, task.id] : ids.filter((id) => id !== task.id),
              )
            }
          />
          <span className="min-w-0 break-words">{task.title}</span>
        </Label>
      ))}
      {tasks.data && !tasks.data.tasks.length && (
        <p className="text-sm text-muted-foreground">
          No completed tasks in this period.
        </p>
      )}
      <Button
        disabled={saving || !selected.length}
        size="sm"
        onClick={() => void include()}
      >
        {saving ? 'Including…' : 'Include selected tasks'}
      </Button>
      <ErrorFeedback error={error} />
    </div>
  );
}
export function ReviewPanel({
  type,
  start,
  onOpen,
}: {
  type: 'week' | 'month';
  start: string;
  onOpen: (id: string) => void;
}) {
  const query = usePlanningQuery<ReviewData>(
    `reviews?type=${type}&start=${start}`,
  );
  const { write } = usePlanningMutations(),
    operation = useOperationId(),
    client = useQueryClient();
  const [editing, setEditing] = useState(false),
    [revision, setRevision] = useState<string>('latest');
  const [draft, setDraft] = useState<{
    progressed: string;
    didNot: string;
    change: string;
  } | null>(null);
  const [showAccomplishment, setShowAccomplishment] = useState(false),
    [showTasks, setShowTasks] = useState(false);
  const [error, setError] = useState<string | null>(null),
    [saving, setSaving] = useState(false),
    [lastStatus, setLastStatus] = useState<'draft' | 'closed'>('draft');
  const saved =
    revision === 'latest'
      ? query.data?.reviews[0]
      : query.data?.reviews.find((r) => String(r.revision) === revision);
  const editable = editing || !saved;
  const snapshot = editable ? query.data?.preview : saved?.snapshot;
  const fields = draft ?? {
    progressed: saved?.progressed ?? '',
    didNot: saved?.didNot ?? '',
    change: saved?.change ?? '',
  };
  async function save(status: 'draft' | 'closed') {
    if (saving) return;
    setSaving(true);
    setError(null);
    setLastStatus(status);
    try {
      await write(
        'review:' + type + start,
        'reviews',
        operation({
          ...fields,
          periodType: type,
          periodStart: start,
          expectedRevision: query.data?.reviews[0]?.revision ?? 0,
          status,
        }),
      );
      setEditing(false);
      setDraft(null);
      setRevision('latest');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save review.');
    } finally {
      setSaving(false);
    }
  }
  if (query.isPending)
    return (
      <output className="py-12 text-sm text-muted-foreground">
        Loading review…
      </output>
    );
  if (!snapshot)
    return (
      <ErrorFeedback
        error={query.error?.message ?? 'Could not load review.'}
        reload={() => void query.refetch()}
      />
    );
  const changed =
    saved &&
    JSON.stringify(saved.snapshot) !== JSON.stringify(query.data?.preview);
  const plans = snapshot.items.filter(
    (i) =>
      i.wasPlanned &&
      (overlaps(
        i.originalStart,
        i.originalEnd,
        snapshot.periodStart,
        snapshot.periodEnd,
      ) ||
        overlaps(
          i.intendedStart,
          i.intendedEnd,
          snapshot.periodStart,
          snapshot.periodEnd,
        ) ||
        i.originWeekStart === snapshot.periodStart),
  );
  const actuals = snapshot.items.filter(
    (i) =>
      i.disposition === 'done' &&
      i.completedOn &&
      i.completedOn >= snapshot.periodStart &&
      i.completedOn <= snapshot.periodEnd,
  );
  const outcomes = plans.filter((i) => i.kind === 'outcome'),
    work = plans.filter((i) => i.kind === 'work');
  const weekStarts =
    type === 'month'
      ? Array.from({ length: 6 }, (_, index) => shiftDay(start, index * 7))
          .map((date) => {
            const d = new Date(date + 'T12:00Z');
            return shiftDay(date, -((d.getUTCDay() + 6) % 7));
          })
          .filter((date) => date <= snapshot.periodEnd)
      : [];
  return (
    <section aria-label="Planning review" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {type === 'week' ? 'Week of ' : 'Month of '}
          {start}
          {saved &&
            ` · ${saved.status === 'closed' ? 'Saved' : 'Draft'} revision ${saved.revision}`}
        </p>
        {saved && (
          <div className="flex gap-2">
            <Select
              value={revision}
              onValueChange={(v) => {
                setRevision(v);
                setEditing(false);
                setDraft(null);
              }}
            >
              <SelectTrigger aria-label="Review revision">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="latest">Latest revision</SelectItem>
                {query.data?.reviews.map((r) => (
                  <SelectItem key={r.id} value={String(r.revision)}>
                    Revision {r.revision} · {r.status}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="sm"
              disabled={saving}
              onClick={() => {
                setDraft({
                  progressed: saved.progressed,
                  didNot: saved.didNot,
                  change: saved.change,
                });
                setEditing(true);
              }}
            >
              Edit review
            </Button>
          </div>
        )}
      </div>
      {changed && !editable && (
        <output className="text-sm text-primary-text">
          New changes since review. Edit review to deliberately refresh and save
          a new revision.
        </output>
      )}
      {type === 'month' && snapshot.focus && (
        <div className="text-sm">
          <p>
            Original monthly focus:{' '}
            {snapshot.focus.originalFocus || 'No focus recorded'}
          </p>
          {snapshot.focus.focus !== snapshot.focus.originalFocus && (
            <p className="mt-1 text-muted-foreground">
              Latest focus: {snapshot.focus.focus}
            </p>
          )}
        </div>
      )}
      {outcomes.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold">Outcome results</h2>
          <ul className="grid gap-x-6 sm:grid-cols-2">
            {outcomes.map((item) => (
              <ReviewItem
                key={item.id}
                item={item}
                snapshot={snapshot}
                onOpen={onOpen}
                editing={editable}
              />
            ))}
          </ul>
        </section>
      )}
      <div className="grid gap-8 min-[761px]:grid-cols-2">
        <section>
          <h2 className="mb-2 text-sm font-semibold">Originally planned</h2>
          <ul>
            {work.map((item) => (
              <ReviewItem
                key={item.id}
                item={item}
                snapshot={snapshot}
                onOpen={onOpen}
                editing={editable}
              />
            ))}
          </ul>
          {!work.length && (
            <p className="py-4 text-sm text-muted-foreground">
              No work intentions recorded.
            </p>
          )}
        </section>
        <section>
          <h2 className="mb-2 text-sm font-semibold">Actually accomplished</h2>
          <ul>
            {actuals
              .filter((i) => i.kind === 'work')
              .map((item) => (
                <li
                  key={item.id}
                  className="space-y-1 border-b border-border py-3 text-sm"
                >
                  <p className="break-words font-medium">
                    <span className="text-success">✓ </span>
                    {item.title}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {item.completedOn}
                    {!item.wasPlanned && ' · Outside the plan'}
                    {item.sourceTaskId && ' · Included task'}
                    {item.parentOutcomeId && ' · Supports an outcome'}
                  </p>
                  {editable && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onOpen(item.id)}
                    >
                      Correct actual / Undo
                    </Button>
                  )}
                </li>
              ))}
          </ul>
          {!actuals.some((i) => i.kind === 'work') && (
            <p className="py-4 text-sm text-muted-foreground">
              No accomplishments recorded yet.
            </p>
          )}
        </section>
      </div>
      {editable && (
        <div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowAccomplishment((s) => !s)}
            >
              Add accomplishment
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowTasks((s) => !s)}
            >
              Include completed tasks
            </Button>
          </div>
          {showAccomplishment && <AccomplishmentForm items={snapshot.items} />}
          {showTasks && (
            <TaskImport start={snapshot.periodStart} end={snapshot.periodEnd} />
          )}
        </div>
      )}
      {type === 'month' && (
        <nav aria-label="Weekly reviews" className="flex flex-wrap gap-3">
          {weekStarts.map((date) => (
            <Link
              key={date}
              href={`/calendar?period=week&start=${date}&view=review`}
              className="rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
            >
              Week of {date}
            </Link>
          ))}
        </nav>
      )}
      <div className="space-y-4 border-t border-border pt-5">
        {(
          [
            { key: 'progressed', label: 'What progressed?' },
            { key: 'didNot', label: 'What did not?' },
            { key: 'change', label: 'What will I change?' },
          ] as const
        ).map((field) =>
          editable ? (
            <Label key={field.key} className="block space-y-2">
              {field.label}
              <Textarea
                aria-label={field.label}
                value={fields[field.key]}
                onChange={(e) =>
                  setDraft({ ...fields, [field.key]: e.target.value })
                }
                maxLength={10000}
                disabled={saving}
              />
            </Label>
          ) : (
            <div key={field.key}>
              <h3 className="text-sm font-medium">{field.label}</h3>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm text-muted-foreground">
                {fields[field.key] || '—'}
              </p>
            </div>
          ),
        )}
      </div>
      <ErrorFeedback
        error={error}
        reload={() => void client.invalidateQueries({ queryKey: ['planning'] })}
      />
      {editable && (
        <div className="flex flex-wrap gap-2">
          <Button disabled={saving} onClick={() => void save('closed')}>
            {saving ? 'Saving…' : 'Save review'}
          </Button>
          <Button
            variant="secondary"
            disabled={saving}
            onClick={() => void save('draft')}
          >
            Save draft
          </Button>
          {error && (
            <Button
              variant="outline"
              disabled={saving}
              onClick={() => void save(lastStatus)}
            >
              Retry review save
            </Button>
          )}
          {saved && (
            <Button
              variant="ghost"
              disabled={saving}
              onClick={() => {
                setEditing(false);
                setDraft(null);
              }}
            >
              Cancel edit
            </Button>
          )}
        </div>
      )}
      {snapshot.earlierNotes &&
        (snapshot.earlierNotes.plan || snapshot.earlierNotes.review) && (
          <details className="border-t border-border pt-4">
            <summary className="cursor-pointer text-sm text-muted-foreground">
              Earlier notes
            </summary>
            <div className="mt-4 space-y-5">
              <MarkdownPreview
                disabled
                onToggleTask={() => {}}
                text={snapshot.earlierNotes.plan}
              />
              <MarkdownPreview
                disabled
                onToggleTask={() => {}}
                text={snapshot.earlierNotes.review}
              />
            </div>
          </details>
        )}
    </section>
  );
}
