'use client';
// A native table with role=grid follows the WAI-ARIA calendar pattern; its day buttons use roving focus.
/* oxlint-disable jsx-a11y/no-noninteractive-element-to-interactive-role */
import { Fragment, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/src/components/ui/button';
import { dayKey, shiftDay, weekStart, dateLabel } from '@/src/lib/dates';
import {
  useJournalMonth,
  useJournalOwner,
  useJournalWeek,
} from './journal-queries';
import { WritingDialog, emptyWriting } from './WritingDialog';
import { journalSave } from './journal-api';
import { calendarHref } from './routes';
import { JournalEditors, type JournalEdit } from './JournalEditors';
import { DayNoteBox } from './DayNoteBox';
import { SavedReviewLink } from './SavedReviewLink';
import { JournalQueryState } from './QueryState';

export function MonthOverview({ month }: { month: string }) {
  const query = useJournalMonth(month);
  const owner = useJournalOwner();
  const router = useRouter();
  const [selected, setSelected] = useState(
    dayKey().slice(0, 7) === month ? dayKey() : month + '-01',
  );
  const weekQuery = useJournalWeek(weekStart(selected));
  const [focus, setFocus] = useState(false);
  const [edit, setEdit] = useState<JournalEdit | null>(null);
  const gridRef = useRef<HTMLTableElement>(null);
  if (!query.data)
    return <JournalQueryState error={query.error} retry={query.refetch} />;
  const data = query.data;
  return (
    <>
      <SavedReviewLink type="month" start={month} reviews={data.reviews} />
      <div className="mb-6 flex items-start justify-between gap-4 border-b border-border pb-4">
        <div className="min-w-0">
          <p className="text-sm leading-6">
            <span className="text-muted-foreground">Focus: </span>
            {data.focus?.focus || 'One direction for this month'}
          </p>
          {data.focus?.note && (
            <details className="mt-2 text-sm">
              <summary className="cursor-pointer text-muted-foreground">
                Supporting note
              </summary>
              <p className="mt-2 whitespace-pre-wrap leading-6">
                {data.focus.note}
              </p>
            </details>
          )}
        </div>
        <Button variant="ghost" size="sm" onClick={() => setFocus(true)}>
          Edit focus
        </Button>
      </div>
      <table
        ref={gridRef}
        role="grid"
        aria-label={`${month} calendar`}
        className="block w-full min-w-0"
      >
        <thead className="block">
          <tr className="grid grid-cols-7">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
              <th
                key={day}
                className="px-2 pb-2 text-left text-xs font-normal text-muted-foreground max-[760px]:px-1"
              >
                {day}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="block">
          {data.grid.weeks.map((start) => (
            <Fragment key={start}>
              <tr className="block">
                <td colSpan={7} className="block">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mt-1 h-7 px-1 text-[10px] text-muted-foreground"
                    aria-label={`Open week of ${start}`}
                    onClick={() =>
                      router.push(calendarHref({ view: 'week', week: start }))
                    }
                  >
                    Week of {dateLabel(start)} ↗
                  </Button>
                </td>
              </tr>
              <tr className="grid grid-cols-7 border-l border-t border-border">
                {data.grid.days
                  .filter((date) => weekStart(date) === start)
                  .map((date) => {
                    const entries = [
                      ...data.dayNotes
                        .filter(
                          (row) => row.date === date && row.state === 'open',
                        )
                        .map((row) => ({
                          title: row.title,
                          actual: false,
                          progress: false,
                        })),
                      ...data.records
                        .filter((row) => row.actualDate === date)
                        .map((row) => ({
                          title: row.title,
                          actual: true,
                          progress: row.kind === 'progress',
                        })),
                    ];
                    return (
                      <td
                        key={date}
                        aria-selected={selected === date}
                        className="min-w-0 p-0"
                      >
                        <button
                          type="button"
                          data-date={date}
                          aria-label={`${date}${entries.length ? ', ' + entries.length + ' entries; open details' : ''}`}
                          tabIndex={selected === date ? 0 : -1}
                          className={`h-full w-full min-h-28 min-w-0 overflow-hidden border-b border-r border-border p-2 text-left align-top focus-visible:relative focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-ring max-[760px]:min-h-24 max-[760px]:p-1 ${selected === date ? 'bg-primary-soft' : 'hover:bg-accent'} ${date.slice(0, 7) !== month ? 'text-muted-foreground' : ''}`}
                          onClick={() => setSelected(date)}
                          onKeyDown={(event) => {
                            const shifts: Record<string, number> = {
                              ArrowLeft: -1,
                              ArrowRight: 1,
                              ArrowUp: -7,
                              ArrowDown: 7,
                              Home: -(
                                (new Date(date + 'T12:00:00Z').getUTCDay() +
                                  6) %
                                7
                              ),
                              End:
                                6 -
                                ((new Date(date + 'T12:00:00Z').getUTCDay() +
                                  6) %
                                  7),
                            };
                            if (!(event.key in shifts)) return;
                            event.preventDefault();
                            const next = shiftDay(date, shifts[event.key]);
                            if (data.grid.days.includes(next)) {
                              setSelected(next);
                              gridRef.current
                                ?.querySelector<HTMLElement>(
                                  `[data-date="${next}"]`,
                                )
                                ?.focus();
                            }
                          }}
                        >
                          <span
                            className={`mb-2 block text-sm tabular-nums ${date === dayKey() ? 'font-semibold text-primary-text' : ''}`}
                          >
                            {Number(date.slice(-2))}
                          </span>
                          {entries.slice(0, 2).map((entry, index) => (
                            <span
                              key={index}
                              className="mb-1 block truncate text-xs leading-5 max-[760px]:text-[10px]"
                            >
                              {entry.actual && (
                                <span
                                  className={
                                    entry.progress
                                      ? 'text-muted-foreground'
                                      : 'text-success'
                                  }
                                >
                                  {entry.progress ? 'Progress: ' : '✓ Done: '}
                                </span>
                              )}
                              {entry.title}
                            </span>
                          ))}
                          {entries.length > 2 && (
                            <span className="text-[10px] text-muted-foreground">
                              +{entries.length - 2} more
                            </span>
                          )}
                        </button>
                      </td>
                    );
                  })}
              </tr>
            </Fragment>
          ))}
        </tbody>
      </table>
      <section className="mt-6 border-t border-border pt-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm">
            Selected week · {dateLabel(weekStart(selected))}–
            {dateLabel(shiftDay(weekStart(selected), 6))}
          </p>
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              router.push(
                calendarHref({ view: 'week', week: weekStart(selected) }),
              )
            }
          >
            Open week
          </Button>
        </div>
        {weekQuery.data && (
          <p className="mb-5 text-sm leading-6 text-muted-foreground">
            Intentions{weekQuery.data.week.intentionsSetAt ? '' : ' (drafts)'}:{' '}
            {weekQuery.data.outcomes.map((row) => row.title).join(' · ') ||
              'No intentions written'}
          </p>
        )}
        {weekQuery.data ? (
          <DayNoteBox date={selected} data={weekQuery.data} onEdit={setEdit} />
        ) : (
          <JournalQueryState
            error={weekQuery.error}
            retry={weekQuery.refetch}
          />
        )}
      </section>
      {weekQuery.data && (
        <JournalEditors
          edit={edit}
          data={weekQuery.data}
          onClose={() => setEdit(null)}
        />
      )}
      {focus && (
        <WritingDialog
          title="Monthly focus"
          draftKey={owner + ':focus:' + month}
          titleLabel="Focus"
          titleRequired={false}
          initial={{
            ...emptyWriting,
            title: data.focus?.focus ?? '',
            body: data.focus?.note ?? '',
          }}
          onClose={() => setFocus(false)}
          onSave={(fields) =>
            journalSave(owner, 'month:' + month, '/months/' + month, 'PATCH', {
              expectedRevision: data.focus?.revision ?? 0,
              focus: fields.title,
              note: fields.body,
            })
          }
        />
      )}
    </>
  );
}
