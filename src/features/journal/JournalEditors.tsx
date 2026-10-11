'use client';
import type {
  JournalDayNote,
  JournalOutcome,
  JournalRecord,
  JournalWeekData,
} from './domain';
import { PlanComposer } from './PlanComposer';
import { RecordComposer } from './RecordComposer';
import { ResolveDialog } from './ResolveDialog';
export type JournalEdit =
  | { kind: 'outcome'; outcome: JournalOutcome | 'new' }
  | { kind: 'note'; note?: JournalDayNote; date?: string }
  | {
      kind: 'record';
      record?: JournalRecord;
      date?: string;
      outcomeId?: string;
      dayNoteId?: string;
    }
  | { kind: 'achievement'; outcomeId: string }
  | { kind: 'resolve'; outcome?: JournalOutcome; note?: JournalDayNote };
export function JournalEditors({
  edit,
  data,
  onClose,
}: {
  edit: JournalEdit | null;
  data: JournalWeekData;
  onClose: () => void;
}) {
  if (!edit) return null;
  if (edit.kind === 'outcome')
    return (
      <PlanComposer data={data} outcome={edit.outcome} onClose={onClose} />
    );
  if (edit.kind === 'note')
    return (
      <PlanComposer
        data={data}
        note={edit.note}
        date={edit.date}
        onClose={onClose}
      />
    );
  if (edit.kind === 'resolve')
    return (
      <ResolveDialog
        data={data}
        outcome={edit.outcome}
        note={edit.note}
        onClose={onClose}
      />
    );
  return (
    <RecordComposer
      data={data}
      date={edit.kind === 'record' ? edit.date : undefined}
      record={edit.kind === 'record' ? edit.record : undefined}
      achievement={edit.kind === 'achievement'}
      outcomeId={edit.outcomeId}
      dayNoteId={edit.kind === 'record' ? edit.dayNoteId : undefined}
      onClose={onClose}
    />
  );
}
