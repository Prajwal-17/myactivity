'use client';
import Link from 'next/link';
import { useState } from 'react';
import { AuthenticatedShell } from '../workspace/AuthenticatedShell';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { Textarea } from '@/src/components/ui/textarea';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/src/components/ui/sheet';
import { dayKey, weekStart, dateLabel } from '@/src/lib/dates';
import { useCuriosity, useJournalOwner } from '../journal/journal-queries';
import { journalSave } from '../journal/journal-api';
import { calendarHref } from '../journal/routes';
import { WritingDialog, emptyWriting } from '../journal/WritingDialog';
import { JournalAction } from '../journal/JournalAction';
import { JournalQueryState } from '../journal/QueryState';
import {
  clearJournalDraft,
  journalDraft,
  setJournalDraft,
} from '../journal/journal-session';
import type { CuriosityItem } from '../journal/domain';

function Questions({ start = weekStart(dayKey()) }: { start?: string }) {
  const owner = useJournalOwner();
  const [archived, setArchived] = useState(false);
  const query = useCuriosity(archived);
  const key = owner + ':curiosity:capture';
  const [capture, setCapture] = useState(() =>
    journalDraft(key, {
      id: crypto.randomUUID(),
      question: '',
      note: '',
      error: '',
    }),
  );
  const [saving, setSaving] = useState(false);
  const [edit, setEdit] = useState<{
    kind: 'edit' | 'use';
    item: CuriosityItem;
  } | null>(null);
  function update(patch: Partial<typeof capture>) {
    const next = { ...capture, ...patch, error: '' };
    setCapture(next);
    setJournalDraft(key, next, !!(next.question || next.note));
  }
  async function save() {
    setSaving(true);
    try {
      await journalSave(owner, 'curiosity:capture', '/curiosity', 'POST', {
        id: capture.id,
        question: capture.question,
        note: capture.note,
      });
      clearJournalDraft(key);
      setCapture({
        id: crypto.randomUUID(),
        question: '',
        note: '',
        error: '',
      });
    } catch (error) {
      const next = {
        ...capture,
        error:
          error instanceof Error
            ? error.message
            : 'Could not capture this question.',
      };
      setCapture(next);
      setJournalDraft(key, next, true);
    } finally {
      setSaving(false);
    }
  }
  const item = edit
    ? (query.data?.find((row) => row.id === edit.item.id) ?? edit.item)
    : null;
  return (
    <>
      <p className="mb-6 text-sm leading-6 text-muted-foreground">
        Questions and topics, without dates. Choose one when you want to
        explore.
      </p>
      {!archived && (
        <form
          className="mb-8 space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <Input
            aria-label="Capture a question"
            placeholder="A question or topic…"
            required
            maxLength={300}
            disabled={saving}
            value={capture.question}
            onChange={(event) => update({ question: event.target.value })}
          />
          <details>
            <summary className="cursor-pointer text-xs text-muted-foreground">
              Optional notes
            </summary>
            <Textarea
              aria-label="Question notes"
              className="mt-3 min-h-24"
              maxLength={10000}
              disabled={saving}
              value={capture.note}
              onChange={(event) => update({ note: event.target.value })}
            />
          </details>
          {capture.error && (
            <p role="alert" className="text-sm text-destructive-foreground">
              {capture.error} Your draft is kept.
            </p>
          )}
          <Button size="sm" disabled={saving}>
            {saving
              ? 'Saving…'
              : capture.error
                ? 'Retry capture'
                : 'Capture question'}
          </Button>
        </form>
      )}
      <div className="mb-4 flex justify-end">
        <Button
          variant="ghost"
          size="sm"
          aria-pressed={archived}
          onClick={() => setArchived(!archived)}
        >
          {archived ? 'Active questions' : 'Archived questions'}
        </Button>
      </div>
      {!query.data ? (
        <JournalQueryState error={query.error} retry={query.refetch} />
      ) : (
        <div className="space-y-1">
          {!query.data.length && (
            <p className="py-8 text-sm text-muted-foreground">
              {archived
                ? 'No archived questions.'
                : 'Keep a question here for later exploration.'}
            </p>
          )}
          {query.data.map((row) => (
            <article
              key={row.id}
              className="border-t border-border py-5 [overflow-wrap:anywhere]"
            >
              <h2 className="text-base font-medium leading-7">
                {row.question}
              </h2>
              {row.note && (
                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
                  {row.note}
                </p>
              )}
              {row.lastWeek && (
                <Link
                  className="mt-3 block text-xs text-muted-foreground underline underline-offset-4"
                  href={calendarHref({ view: 'week', week: row.lastWeek })}
                >
                  Last exploration · Week of {dateLabel(row.lastWeek)}
                </Link>
              )}
              <div className="mt-3 flex flex-wrap gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setEdit({ kind: 'edit', item: row })}
                >
                  Edit
                </Button>
                {!archived && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setEdit({ kind: 'use', item: row })}
                  >
                    Use as intention
                  </Button>
                )}
                <JournalAction
                  action={() =>
                    journalSave(
                      owner,
                      'curiosity:' + row.id,
                      '/curiosity/' + row.id,
                      'PATCH',
                      { expectedRevision: row.revision, archived: !archived },
                    )
                  }
                >
                  {archived ? 'Restore' : 'Archive'}
                </JournalAction>
              </div>
            </article>
          ))}
        </div>
      )}
      {edit && item && (
        <WritingDialog
          title={edit.kind === 'use' ? 'Use as intention' : 'Edit question'}
          draftKey={`${owner}:curiosity:${edit.kind}:${item.id}`}
          initial={{
            ...emptyWriting,
            title: item.question,
            body: item.note,
            date: start,
          }}
          onClose={() => setEdit(null)}
          showTitle={edit.kind === 'edit'}
          showBody={edit.kind === 'edit'}
          titleLabel="Question"
          dateLabel={edit.kind === 'use' ? 'Target week (Monday)' : undefined}
          extra={
            edit.kind === 'use'
              ? () => <p className="text-sm leading-6">{item.question}</p>
              : undefined
          }
          onSave={(fields) =>
            journalSave(
              owner,
              'curiosity:' + item.id,
              `/curiosity/${item.id}${edit.kind === 'use' ? '/use' : ''}`,
              edit.kind === 'use' ? 'POST' : 'PATCH',
              {
                expectedRevision: item.revision,
                ...(edit.kind === 'use'
                  ? { targetWeek: fields.date }
                  : { question: fields.title, note: fields.body }),
              },
            )
          }
        />
      )}
    </>
  );
}

export function CuriositySheet({
  start,
  onClose,
}: {
  start: string;
  onClose: () => void;
}) {
  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 sm:max-w-[480px]"
      >
        <SheetHeader>
          <SheetTitle>Curiosity</SheetTitle>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6">
          <Questions start={start} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
export function CuriosityPage() {
  const owner = useJournalOwner();
  return (
    <AuthenticatedShell>
      <div key={owner} className="mx-auto max-w-[680px]">
        <header className="mb-6 flex items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">Curiosity</h1>
          <Link href="/calendar" className="text-sm text-muted-foreground">
            Calendar
          </Link>
        </header>
        <Questions />
      </div>
    </AuthenticatedShell>
  );
}
