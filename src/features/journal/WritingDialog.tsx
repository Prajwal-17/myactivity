'use client';
import { useState, type ReactNode } from 'react';
import { AppDialog } from '@/src/components/AppDialog';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import { Textarea } from '@/src/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/src/components/ui/select';
import {
  clearJournalDraft,
  journalDraft,
  setJournalDraft,
} from './journal-session';

export function JournalChoice({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger aria-label={label} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
export type WritingFields = {
  id: string;
  title: string;
  body: string;
  date: string;
  outcomeId: string;
  dayNoteId: string;
  kind: string;
};
export const emptyWriting = {
  id: '',
  title: '',
  body: '',
  date: '',
  outcomeId: 'none',
  dayNoteId: 'none',
  kind: 'accomplishment',
};

export function WritingDialog({
  title,
  draftKey,
  initial,
  onClose,
  onSave,
  titleLabel = 'Title',
  dateLabel,
  minDate,
  maxDate,
  extra,
  saveLabel = 'Save',
  showTitle = true,
  showBody = true,
  titleRequired = true,
}: {
  title: string;
  draftKey: string;
  initial: WritingFields;
  onClose: () => void;
  onSave: (fields: WritingFields) => Promise<unknown>;
  titleLabel?: string;
  dateLabel?: string;
  minDate?: string;
  maxDate?: string;
  extra?: (
    fields: WritingFields,
    update: (patch: Partial<WritingFields>) => void,
  ) => ReactNode;
  saveLabel?: string;
  showTitle?: boolean;
  showBody?: boolean;
  titleRequired?: boolean;
}) {
  const [draft, setDraft] = useState(() =>
    journalDraft(draftKey, { fields: initial, error: '' }),
  );
  const [baseline] = useState(initial);
  const [saving, setSaving] = useState(false);
  function update(patch: Partial<WritingFields>) {
    const next = { fields: { ...draft.fields, ...patch }, error: '' };
    setDraft(next);
    setJournalDraft(
      draftKey,
      next,
      JSON.stringify(next.fields) !== JSON.stringify(baseline),
    );
  }
  async function save() {
    setSaving(true);
    try {
      await onSave(draft.fields);
      clearJournalDraft(draftKey);
      onClose();
    } catch (error) {
      const next = {
        ...draft,
        error:
          error instanceof Error ? error.message : 'Could not save. Try again.',
      };
      setDraft(next);
      setJournalDraft(draftKey, next, true);
    } finally {
      setSaving(false);
    }
  }
  const fields = draft.fields;
  return (
    <AppDialog
      open
      onOpenChange={(next) => {
        if (!next && !saving) onClose();
      }}
      title={title}
      className="flex max-h-[85dvh] max-w-[620px] flex-col gap-0 overflow-hidden p-0 [&>[data-slot=dialog-header]]:m-0 [&>[data-slot=dialog-header]]:px-6 [&>[data-slot=dialog-header]]:py-4"
      mobileFullscreen
    >
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <fieldset
          disabled={saving}
          className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-6 py-5"
        >
          {showTitle && (
            <div className="space-y-2">
              <Label htmlFor="journal-title">{titleLabel}</Label>
              <Input
                id="journal-title"
                required={titleRequired}
                maxLength={300}
                value={fields.title}
                onChange={(event) => update({ title: event.target.value })}
              />
            </div>
          )}
          {dateLabel && (
            <div className="space-y-2">
              <Label htmlFor="journal-date">{dateLabel}</Label>
              <Input
                id="journal-date"
                type="date"
                required
                min={minDate}
                max={maxDate}
                value={fields.date}
                onChange={(event) => update({ date: event.target.value })}
              />
            </div>
          )}
          {extra?.(fields, update)}
          {showBody && (
            <div className="space-y-2">
              <Label htmlFor="journal-body">Notes (optional)</Label>
              <Textarea
                id="journal-body"
                value={fields.body}
                maxLength={10000}
                className="min-h-40 resize-none text-base leading-7"
                onChange={(event) => update({ body: event.target.value })}
              />
            </div>
          )}
        </fieldset>
        {draft.error && (
          <p
            role="alert"
            className="px-6 pb-3 text-sm text-destructive-foreground"
          >
            {draft.error} Your draft is kept.
          </p>
        )}
        <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-border px-6 py-4 pb-[max(16px,env(safe-area-inset-bottom))]">
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              clearJournalDraft(draftKey);
              onClose();
            }}
            disabled={saving}
          >
            Discard
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : draft.error ? 'Retry save' : saveLabel}
          </Button>
        </footer>
      </form>
    </AppDialog>
  );
}
