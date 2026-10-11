'use client';
import { useState } from 'react';
import { Button } from '@/src/components/ui/button';
import { WeeklyNotes } from '@/src/components/WeeklyNotes';
import { dayKey, dateLabel, shiftDay } from '@/src/lib/dates';
import { useJournalWeek } from './journal-queries';
import { DayNoteBox, RecordedEntries } from './DayNoteBox';
import { IntentionsMargin } from './IntentionsMargin';
import { JournalEditors, type JournalEdit } from './JournalEditors';
import { JournalQueryState } from './QueryState';
import { CuriositySheet } from '../curiosity/CuriosityPage';
import { SavedReviewLink } from './SavedReviewLink';
import { JournalAction } from './JournalAction';
import { journalSave } from './journal-api';
import { useJournalOwner } from './journal-queries';
import { IncludeTasks } from './IncludeTasks';

export function WeekSpread({ start }: { start: string }) {
  const owner = useJournalOwner();
  const query = useJournalWeek(start);
  const [edit, setEdit] = useState<JournalEdit | null>(null);
  const [curiosity, setCuriosity] = useState(false);
  const [importing, setImporting] = useState(false);
  const dates = Array.from({ length: 7 }, (_, index) => shiftDay(start, index));
  const [selected, setSelected] = useState(
    dates.includes(dayKey()) ? dayKey() : start,
  );
  if (!query.data)
    return <JournalQueryState error={query.error} retry={query.refetch} />;
  const data = query.data;
  const later = data.records.filter(
    (row) => !dates.includes(row.actualDate) && !row.withdrawnAt,
  );
  return (
    <>
      <SavedReviewLink type="week" start={start} reviews={data.reviews} />
      <div className="grid grid-cols-[280px_minmax(0,1fr)] gap-8 max-[1000px]:grid-cols-[240px_minmax(0,1fr)] max-[760px]:grid-cols-1 max-[760px]:gap-8">
        <IntentionsMargin
          data={data}
          onEdit={setEdit}
          onCuriosity={() => setCuriosity(true)}
        />
        <section className="min-w-0" aria-label="This week">
          <h2 className="mb-4 text-xs font-medium uppercase tracking-widest text-muted-foreground">
            This week
          </h2>
          <div
            role="tablist"
            aria-label="Week dates"
            className="mb-4 hidden grid-cols-7 border-y border-border max-[760px]:grid"
          >
            {dates.map((date, index) => (
              <Button
                key={date}
                role="tab"
                aria-label={date}
                aria-selected={selected === date}
                tabIndex={selected === date ? 0 : -1}
                variant="ghost"
                className={`h-14 flex-col gap-1 rounded-none px-0 ${selected === date ? 'bg-primary-soft text-primary-text' : ''}`}
                onClick={() => setSelected(date)}
                onKeyDown={(event) => {
                  if (
                    !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(
                      event.key,
                    )
                  )
                    return;
                  event.preventDefault();
                  const target =
                    event.key === 'Home'
                      ? 0
                      : event.key === 'End'
                        ? 6
                        : (index + (event.key === 'ArrowRight' ? 1 : 6)) % 7;
                  setSelected(dates[target]);
                  (
                    event.currentTarget.parentElement?.children[
                      target
                    ] as HTMLElement
                  )?.focus();
                }}
              >
                <span className="text-[10px]">
                  {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][index]}
                </span>
                <span className="text-base tabular-nums">
                  {Number(date.slice(-2))}
                </span>
              </Button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-4 max-[1100px]:grid-cols-1">
            {dates.map((date) => (
              <div
                key={date}
                className={selected === date ? '' : 'max-[760px]:hidden'}
              >
                <DayNoteBox data={data} date={date} onEdit={setEdit} />
              </div>
            ))}
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button onClick={() => setEdit({ kind: 'record' })}>
              Record something accomplished
            </Button>
            <Button variant="ghost" onClick={() => setImporting(true)}>
              Include completed tasks
            </Button>
          </div>
        </section>
      </div>
      {later.length > 0 && (
        <section className="mt-8 border-t border-border pt-5">
          <h2 className="mb-3 text-sm font-medium">
            Evidence recorded outside this week
          </h2>
          {later.map((row) => (
            <div key={row.id} className="mb-3">
              <p className="text-xs text-muted-foreground">
                {dateLabel(row.actualDate)}
              </p>
              <RecordedEntries records={[row]} onEdit={setEdit} />
            </div>
          ))}
        </section>
      )}
      {data.records.some((row) => row.withdrawnAt) && (
        <details className="mt-8 border-t border-border pt-4">
          <summary className="cursor-pointer text-sm text-muted-foreground">
            Withdrawn records
          </summary>
          {data.records
            .filter((row) => row.withdrawnAt)
            .map((row) => (
              <div
                key={row.id}
                className="mt-3 flex flex-wrap items-center gap-3 text-sm"
              >
                <span>
                  {row.title} · {dateLabel(row.actualDate)}
                </span>
                <JournalAction
                  action={() =>
                    journalSave(
                      owner,
                      'record:' + row.id,
                      '/records/' + row.id,
                      'PATCH',
                      { expectedRevision: row.revision, withdrawn: false },
                    )
                  }
                >
                  Restore
                </JournalAction>
              </div>
            ))}
        </details>
      )}
      <section className="mt-10 flex items-center gap-3 border-t border-border py-5">
        <h2 className="text-sm text-muted-foreground">Earlier notes</h2>
        <WeeklyNotes weekStart={start} weekLabel={dateLabel(start)} />
      </section>
      <JournalEditors edit={edit} data={data} onClose={() => setEdit(null)} />
      {curiosity && (
        <CuriositySheet start={start} onClose={() => setCuriosity(false)} />
      )}
      {importing && <IncludeTasks onClose={() => setImporting(false)} />}
    </>
  );
}
