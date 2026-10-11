'use client';
import { Button } from '@/src/components/ui/button';
import { Check, Plus } from '@/src/components/ui/icons';
import { CarryLinks } from './CarryLinks';
import { JournalAction } from './JournalAction';
import { journalSave } from './journal-api';
import { useJournalOwner } from './journal-queries';
import type { JournalWeekData } from './domain';
import type { JournalEdit } from './JournalEditors';

export function IntentionsMargin({
  data,
  onEdit,
  onCuriosity,
}: {
  data: JournalWeekData;
  onEdit: (edit: JournalEdit) => void;
  onCuriosity: () => void;
}) {
  const owner = useJournalOwner();
  return (
    <aside className="min-w-0 space-y-4" aria-label="Weekly intentions">
      <h2 className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
        Intentions
      </h2>
      {data.outcomes.map((row, index) => (
        <section
          key={row.id}
          className="rounded-md border border-border p-4 [overflow-wrap:anywhere]"
        >
          <div className="flex items-start gap-3">
            <span className="pt-1 text-xs tabular-nums text-muted-foreground">
              {String(index + 1).padStart(2, '0')}
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-medium leading-6">{row.title}</h3>
              <p
                className={`mt-1 text-xs ${row.state === 'achieved' ? 'text-success' : 'text-muted-foreground'}`}
              >
                {row.state === 'achieved' && (
                  <Check className="mr-1 inline size-3" />
                )}
                {!Object.hasOwn(data.week.originals, row.id) &&
                row.state !== 'dropped'
                  ? 'Draft intention'
                  : row.state}
                {data.week.originals[row.id]?.addedLater && ' · Added later'}
                {row.state === 'intended' &&
                  data.records.some(
                    (record) =>
                      record.outcomeId === row.id &&
                      record.kind === 'progress' &&
                      !record.withdrawnAt,
                  ) &&
                  ' · Progress recorded'}
              </p>
            </div>
          </div>
          <CarryLinks item={row} weeks={data.relatedWeeks} />
          {row.sourceQuestion && (
            <p className="mt-2 text-xs text-muted-foreground">
              From curiosity: {row.sourceQuestion}
            </p>
          )}
          {row.note && (
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer text-muted-foreground">
                Notes
              </summary>
              <p className="mt-2 whitespace-pre-wrap leading-6">{row.note}</p>
            </details>
          )}
          <div className="mt-3 flex flex-wrap gap-1">
            {row.state === 'intended' && (
              <>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onEdit({ kind: 'outcome', outcome: row })}
                >
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onEdit({ kind: 'record', outcomeId: row.id })}
                >
                  Record
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    onEdit({ kind: 'achievement', outcomeId: row.id })
                  }
                >
                  Mark achieved
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onEdit({ kind: 'resolve', outcome: row })}
                >
                  Carry / Let go
                </Button>
              </>
            )}
            {['achieved', 'dropped'].includes(row.state) && (
              <JournalAction
                action={() =>
                  journalSave(
                    owner,
                    'outcome:' + row.id,
                    `/outcomes/${row.id}/resolve`,
                    'POST',
                    { expectedRevision: row.revision, action: 'reopen' },
                  )
                }
              >
                {row.state === 'achieved' ? 'Undo achievement' : 'Reopen'}
              </JournalAction>
            )}
          </div>
        </section>
      ))}
      {!data.outcomes.length && (
        <p className="py-2 text-sm leading-6 text-muted-foreground">
          A few meaningful outcomes. Dates are optional.
        </p>
      )}
      <Button
        variant="ghost"
        className="justify-start"
        onClick={() => onEdit({ kind: 'outcome', outcome: 'new' })}
      >
        <Plus size={16} />
        Intention
      </Button>
      {!data.week.intentionsSetAt &&
        data.outcomes.some((row) => row.state !== 'dropped') && (
          <div>
            <JournalAction
              action={() =>
                journalSave(
                  owner,
                  'week:' + data.week.weekStart,
                  `/weeks/${data.week.weekStart}/intentions`,
                  'PUT',
                  {
                    expectedRevision: data.week.revision,
                    setIntentions: true,
                    outcomes: [],
                  },
                )
              }
            >
              Set intentions
            </JournalAction>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Saves the original wording for your review.
            </p>
          </div>
        )}
      <Button
        variant="ghost"
        className="justify-start text-muted-foreground"
        onClick={onCuriosity}
      >
        Browse curiosity
      </Button>
    </aside>
  );
}
