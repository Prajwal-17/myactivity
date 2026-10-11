'use client';
import { dayKey } from '@/src/lib/dates';
import type { JournalRecord, JournalWeekData } from './domain';
import { journalSave } from './journal-api';
import { useJournalOwner } from './journal-queries';
import { emptyWriting, JournalChoice, WritingDialog } from './WritingDialog';

export function RecordComposer({
  data,
  record,
  date,
  outcomeId,
  dayNoteId,
  achievement = false,
  onClose,
}: {
  data: JournalWeekData;
  record?: JournalRecord;
  date?: string;
  outcomeId?: string;
  dayNoteId?: string;
  achievement?: boolean;
  onClose: () => void;
}) {
  const owner = useJournalOwner();
  const initial = {
    ...emptyWriting,
    id: record?.id ?? crypto.randomUUID(),
    title: record?.title ?? '',
    body: record?.detail ?? '',
    date: record?.actualDate ?? date ?? dayKey(),
    outcomeId: record?.outcomeId ?? outcomeId ?? 'none',
    dayNoteId: record?.dayNoteId ?? dayNoteId ?? 'none',
    kind: record?.kind ?? 'accomplishment',
  };
  const title = achievement
    ? 'Mark intention achieved'
    : record
      ? 'Correct recorded work'
      : 'Record what happened';
  const resource = achievement
    ? 'outcome:' + outcomeId
    : record
      ? 'record:' + record.id
      : `record:new:${data.week.weekStart}:${date ?? 'today'}`;
  return (
    <WritingDialog
      title={title}
      draftKey={owner + ':' + resource}
      initial={initial}
      onClose={onClose}
      titleLabel="What happened?"
      dateLabel="Actual date"
      extra={(fields, update) => (
        <>
          {!achievement && record?.kind !== 'achievement' && (
            <JournalChoice
              label="Record as"
              value={fields.kind}
              onChange={(kind) => update({ kind })}
              options={[
                { value: 'accomplishment', label: 'Accomplishment' },
                { value: 'progress', label: 'Progress' },
              ]}
            />
          )}
          {!achievement && record?.kind !== 'achievement' && (
            <JournalChoice
              label="Intention (optional)"
              value={fields.outcomeId}
              onChange={(id) => update({ outcomeId: id, dayNoteId: 'none' })}
              options={[
                { value: 'none', label: 'Outside the plan' },
                ...data.outcomes.map((row) => ({
                  value: row.id,
                  label: row.title,
                })),
                ...(fields.outcomeId !== 'none' &&
                !data.outcomes.some((row) => row.id === fields.outcomeId)
                  ? [{ value: fields.outcomeId, label: 'Earlier intention' }]
                  : []),
              ]}
            />
          )}
          <JournalChoice
            label="Planned note (optional)"
            value={fields.dayNoteId}
            onChange={(id) => {
              const note = data.dayNotes.find((row) => row.id === id);
              update({
                dayNoteId: id,
                ...(note?.outcomeId && !achievement
                  ? { outcomeId: note.outcomeId }
                  : {}),
              });
            }}
            options={[
              { value: 'none', label: 'No planned note' },
              ...data.dayNotes
                .filter(
                  (row) =>
                    fields.outcomeId === 'none' ||
                    !row.outcomeId ||
                    row.outcomeId === fields.outcomeId,
                )
                .map((row) => ({ value: row.id, label: row.title })),
              ...(fields.dayNoteId !== 'none' &&
              !data.dayNotes.some((row) => row.id === fields.dayNoteId)
                ? [{ value: fields.dayNoteId, label: 'Earlier planned note' }]
                : []),
            ]}
          />
        </>
      )}
      onSave={(fields) => {
        if (achievement)
          return journalSave(
            owner,
            resource,
            `/outcomes/${outcomeId}/achieve`,
            'POST',
            {
              expectedRevision: data.outcomes.find(
                (row) => row.id === outcomeId,
              )?.revision,
              title: fields.title,
              detail: fields.body,
              actualDate: fields.date,
              dayNoteId: fields.dayNoteId === 'none' ? null : fields.dayNoteId,
            },
          );
        const values = {
          title: fields.title,
          detail: fields.body,
          actualDate: fields.date,
          dayNoteId: fields.dayNoteId === 'none' ? null : fields.dayNoteId,
          ...(record?.kind === 'achievement'
            ? {}
            : {
                kind: fields.kind,
                outcomeId:
                  fields.outcomeId === 'none' ? null : fields.outcomeId,
              }),
        };
        return journalSave(
          owner,
          resource,
          record ? '/records/' + record.id : '/records',
          record ? 'PATCH' : 'POST',
          {
            ...values,
            ...(record
              ? {
                  expectedRevision: (
                    data.records.find((row) => row.id === record.id) ?? record
                  ).revision,
                }
              : { id: fields.id }),
          },
        );
      }}
    />
  );
}
