'use client';
import { shiftDay, weekStart } from '@/src/lib/dates';
import type { JournalDayNote, JournalOutcome, JournalWeekData } from './domain';
import { journalSave } from './journal-api';
import { useJournalOwner } from './journal-queries';
import { emptyWriting, JournalChoice, WritingDialog } from './WritingDialog';

export function PlanComposer({
  data,
  outcome,
  note,
  date,
  onClose,
}: {
  data: JournalWeekData;
  outcome?: JournalOutcome | 'new';
  note?: JournalDayNote;
  date?: string;
  onClose: () => void;
}) {
  const owner = useJournalOwner();
  const isOutcome = !!outcome;
  const row =
    outcome && outcome !== 'new'
      ? (data.outcomes.find((row) => row.id === outcome.id) ?? outcome)
      : note
        ? (data.dayNotes.find((row) => row.id === note.id) ?? note)
        : undefined;
  const resource = isOutcome
    ? 'week:' + data.week.weekStart
    : note
      ? 'note:' + note.id
      : 'note:new:' + date;
  return (
    <WritingDialog
      title={
        isOutcome
          ? 'Write an intention'
          : note
            ? 'Edit planned note'
            : 'Plan a day note'
      }
      draftKey={`${owner}:${resource}:${row?.id ?? 'new'}`}
      onClose={onClose}
      initial={{
        ...emptyWriting,
        id: row?.id ?? crypto.randomUUID(),
        title: row?.title ?? '',
        body: isOutcome
          ? ((outcome !== 'new' ? outcome?.note : '') ?? '')
          : (note?.body ?? ''),
        date: note?.date ?? date ?? data.week.weekStart,
        outcomeId: note?.outcomeId ?? 'none',
      }}
      dateLabel={isOutcome ? undefined : 'Planned date'}
      minDate={note ? data.week.weekStart : undefined}
      maxDate={note ? shiftDay(data.week.weekStart, 6) : undefined}
      extra={
        isOutcome
          ? undefined
          : (fields, update) => (
              <JournalChoice
                label="Intention (optional)"
                value={fields.outcomeId}
                onChange={(outcomeId) => update({ outcomeId })}
                options={[
                  { value: 'none', label: 'Standalone note' },
                  ...data.outcomes
                    .filter((row) => row.state === 'intended')
                    .map((row) => ({ value: row.id, label: row.title })),
                ]}
              />
            )
      }
      onSave={(fields) =>
        isOutcome
          ? journalSave(
              owner,
              resource,
              `/weeks/${data.week.weekStart}/intentions`,
              'PUT',
              {
                expectedRevision: data.week.revision,
                setIntentions: false,
                outcomes: [
                  {
                    id: row?.id ?? fields.id,
                    expectedRevision: row?.revision ?? 0,
                    title: fields.title,
                    note: fields.body,
                    position:
                      row && 'position' in row
                        ? row.position
                        : data.outcomes.length,
                  },
                ],
              },
            )
          : journalSave(
              owner,
              resource,
              note ? '/day-notes/' + note.id : '/day-notes',
              note ? 'PATCH' : 'POST',
              {
                title: fields.title,
                body: fields.body,
                date: fields.date,
                outcomeId:
                  fields.outcomeId === 'none' ? null : fields.outcomeId,
                ...(note
                  ? { expectedRevision: row?.revision ?? note.revision }
                  : { id: fields.id, weekStart: weekStart(fields.date) }),
              },
            )
      }
    />
  );
}
