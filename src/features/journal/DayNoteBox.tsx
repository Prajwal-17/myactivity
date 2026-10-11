'use client';
import { Button } from '@/src/components/ui/button';
import { Check, CircleIcon, Plus } from '@/src/components/ui/icons';
import { dateLabel } from '@/src/lib/dates';
import { CarryLinks } from './CarryLinks';
import { JournalAction } from './JournalAction';
import { journalSave } from './journal-api';
import { useJournalOwner } from './journal-queries';
import type { JournalWeekData, JournalRecord } from './domain';
import type { JournalEdit } from './JournalEditors';

export function RecordedEntries({
  records,
  onEdit,
}: {
  records: JournalRecord[];
  onEdit: (edit: JournalEdit) => void;
}) {
  const owner = useJournalOwner();
  return (
    <div className="space-y-3">
      {records
        .filter((row) => !row.withdrawnAt)
        .map((row) => (
          <div key={row.id} className="min-w-0 [overflow-wrap:anywhere]">
            <p className="text-sm leading-6">
              {row.kind === 'progress' ? (
                <span className="mr-2 text-xs text-muted-foreground">
                  Progress
                </span>
              ) : (
                <span className="mr-2 text-xs text-success">
                  <Check className="mr-1 inline size-3" />
                  Done
                </span>
              )}
              {row.title}
            </p>
            {row.detail && (
              <details className="text-sm">
                <summary className="cursor-pointer text-xs text-muted-foreground">
                  Details
                </summary>
                <p className="my-2 whitespace-pre-wrap leading-6">
                  {row.detail}
                </p>
              </details>
            )}
            <div className="mt-1 flex flex-wrap gap-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onEdit({ kind: 'record', record: row })}
              >
                Correct
              </Button>
              <JournalAction
                action={() =>
                  journalSave(
                    owner,
                    'record:' + row.id,
                    '/records/' + row.id,
                    'PATCH',
                    { expectedRevision: row.revision, withdrawn: true },
                  )
                }
              >
                Withdraw
              </JournalAction>
            </div>
          </div>
        ))}
    </div>
  );
}

export function DayNoteBox({
  date,
  data,
  onEdit,
}: {
  date: string;
  data: JournalWeekData;
  onEdit: (edit: JournalEdit) => void;
}) {
  const owner = useJournalOwner();
  const planned = data.dayNotes.filter((row) => row.date === date);
  const actual = data.records.filter(
    (row) => row.actualDate === date && !row.withdrawnAt,
  );
  return (
    <section
      className="min-w-0 rounded-md border border-border p-4 [overflow-wrap:anywhere]"
      aria-label={`Writing for ${date}`}
    >
      <h3 className="mb-4 text-sm font-medium">
        {new Intl.DateTimeFormat('en', {
          weekday: 'long',
          timeZone: 'Asia/Kolkata',
        }).format(new Date(date + 'T12:00:00Z'))}{' '}
        · {dateLabel(date)}
      </h3>
      <h4 className="mb-2 text-[11px] uppercase tracking-wider text-muted-foreground">
        Plan
      </h4>
      <div className="space-y-3">
        {planned.map((row) => (
          <div key={row.id}>
            <p className="text-sm leading-6">
              <CircleIcon className="mr-2 inline size-3 text-muted-foreground" />
              {row.title}
              {row.state !== 'open' && (
                <span className="ml-2 text-xs text-muted-foreground">
                  {row.state}
                </span>
              )}
            </p>
            <CarryLinks item={row} weeks={data.relatedWeeks} />
            {row.body && (
              <details className="text-sm">
                <summary className="cursor-pointer text-xs text-muted-foreground">
                  Notes
                </summary>
                <p className="my-2 whitespace-pre-wrap leading-6">{row.body}</p>
              </details>
            )}
            <div className="mt-1 flex flex-wrap gap-1">
              {['open', 'fulfilled'].includes(row.state) && (
                <>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onEdit({ kind: 'note', note: row })}
                  >
                    Edit / Move
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      onEdit({
                        kind: 'record',
                        date,
                        dayNoteId: row.id,
                        outcomeId: row.outcomeId ?? undefined,
                      })
                    }
                  >
                    Record
                  </Button>
                </>
              )}
              {row.state === 'open' && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onEdit({ kind: 'resolve', note: row })}
                >
                  Carry / Let go
                </Button>
              )}
              {row.state === 'dropped' && (
                <JournalAction
                  action={() =>
                    journalSave(
                      owner,
                      'note:' + row.id,
                      `/day-notes/${row.id}/resolve`,
                      'POST',
                      { action: 'reopen', expectedRevision: row.revision },
                    )
                  }
                >
                  Reopen
                </JournalAction>
              )}
            </div>
          </div>
        ))}
      </div>
      <Button
        variant="ghost"
        size="sm"
        className="mt-2 text-muted-foreground"
        onClick={() => onEdit({ kind: 'note', date })}
      >
        <Plus size={14} />
        Plan note
      </Button>
      <div className="mt-5 border-t border-border pt-3">
        <h4 className="mb-3 text-[11px] uppercase tracking-wider text-muted-foreground">
          Recorded
        </h4>
        <RecordedEntries records={actual} onEdit={onEdit} />
        <Button
          variant="ghost"
          size="sm"
          className="mt-2 text-muted-foreground"
          onClick={() => onEdit({ kind: 'record', date })}
        >
          <Plus size={14} />
          Record work
        </Button>
      </div>
    </section>
  );
}
