'use client';
import { useState } from 'react';
import { AppDialog } from '@/src/components/AppDialog';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import { Checkbox } from '@/src/components/ui/checkbox';
import { shiftDay } from '@/src/lib/dates';
import type { JournalDayNote, JournalOutcome, JournalWeekData } from './domain';
import { isJournalWeek } from './dates';
import { JournalChoice } from './WritingDialog';
import { journalSave } from './journal-api';
import { useJournalOwner } from './journal-queries';
import {
  clearJournalDraft,
  journalDraft,
  setJournalDraft,
} from './journal-session';

export function ResolveDialog({
  outcome,
  note,
  data,
  onClose,
}: {
  outcome?: JournalOutcome;
  note?: JournalDayNote;
  data: JournalWeekData;
  onClose: () => void;
}) {
  const owner = useJournalOwner();
  const source = outcome
    ? (data.outcomes.find((row) => row.id === outcome.id) ?? outcome)
    : (data.dayNotes.find((row) => row.id === note!.id) ?? note!);
  const key = `${owner}:resolve:${source.id}`;
  const [draft, setDraft] = useState(() =>
    journalDraft(key, {
      action: 'carry',
      target: '',
      notes: {} as Record<string, string>,
      error: '',
    }),
  );
  const [saving, setSaving] = useState(false);
  const available = data.dayNotes.filter(
    (row) => row.outcomeId === outcome?.id && row.state === 'open',
  );
  function update(patch: Partial<typeof draft>) {
    const next = { ...draft, ...patch, error: '' };
    setDraft(next);
    setJournalDraft(key, next, true);
  }
  async function save() {
    setSaving(true);
    try {
      if (outcome && draft.action === 'carry' && !isJournalWeek(draft.target))
        throw new Error('Choose the Monday of your target week.');
      await journalSave(
        owner,
        (outcome ? 'outcome:' : 'note:') + source.id,
        `/${outcome ? 'outcomes' : 'day-notes'}/${source.id}/resolve`,
        'POST',
        {
          expectedRevision: source.revision,
          action: draft.action,
          ...(draft.action === 'carry'
            ? outcome
              ? {
                  targetWeek: draft.target,
                  notes: Object.entries(draft.notes).map(([id, date]) => ({
                    id,
                    date,
                    expectedRevision: data.dayNotes.find(
                      (row) => row.id === id,
                    )!.revision,
                  })),
                }
              : { targetDate: draft.target }
            : {}),
        },
      );
      clearJournalDraft(key);
      onClose();
    } catch (error) {
      const next = {
        ...draft,
        error: error instanceof Error ? error.message : 'Could not save.',
      };
      setDraft(next);
      setJournalDraft(key, next, true);
    } finally {
      setSaving(false);
    }
  }
  return (
    <AppDialog
      open
      title="Carry forward or let go"
      onOpenChange={(open) => {
        if (!open && !saving) onClose();
      }}
      mobileFullscreen
      className="flex max-h-[85dvh] max-w-[620px] flex-col gap-0 overflow-hidden"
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
          className="min-h-0 flex-1 space-y-5 overflow-y-auto py-5"
        >
          <p className="break-words text-sm">{source.title}</p>
          <JournalChoice
            label="Decision"
            value={draft.action}
            onChange={(action) => update({ action })}
            options={[
              { value: 'carry', label: 'Carry forward' },
              { value: 'drop', label: 'Let go' },
            ]}
          />
          {draft.action === 'carry' && (
            <div className="space-y-2">
              <Label htmlFor="carry-date">
                {outcome ? 'Target week (Monday)' : 'Target date'}
              </Label>
              <Input
                id="carry-date"
                type="date"
                required
                value={draft.target}
                min={shiftDay(source.weekStart, 7)}
                onChange={(event) =>
                  update({
                    target: event.target.value,
                    notes: Object.fromEntries(
                      Object.keys(draft.notes).map((id) => [id, '']),
                    ),
                  })
                }
              />
            </div>
          )}
          {outcome && draft.action === 'carry' && available.length > 0 && (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">
                Choose which open notes to carry. Others stay as standalone
                notes in the source week.
              </p>
              {available.map((row) => (
                <div
                  key={row.id}
                  className="space-y-2 border-t border-border py-3"
                >
                  <label className="flex items-start gap-3 text-sm">
                    <Checkbox
                      checked={Object.hasOwn(draft.notes, row.id)}
                      aria-label={`Carry ${row.title}`}
                      onCheckedChange={(checked) => {
                        const next = { ...draft.notes };
                        if (checked) next[row.id] = '';
                        else delete next[row.id];
                        update({ notes: next });
                      }}
                    />
                    {row.title}
                  </label>
                  {Object.hasOwn(draft.notes, row.id) && (
                    <Input
                      type="date"
                      aria-label={`Target date for ${row.title}`}
                      required
                      min={draft.target || undefined}
                      max={
                        isJournalWeek(draft.target)
                          ? shiftDay(draft.target, 6)
                          : undefined
                      }
                      value={draft.notes[row.id]}
                      onChange={(event) =>
                        update({
                          notes: {
                            ...draft.notes,
                            [row.id]: event.target.value,
                          },
                        })
                      }
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </fieldset>
        {draft.error && (
          <p role="alert" className="pb-3 text-sm text-destructive-foreground">
            {draft.error}
          </p>
        )}
        <footer className="flex shrink-0 justify-between gap-3 border-t border-border pt-4 pb-[env(safe-area-inset-bottom)]">
          <Button
            type="button"
            variant="ghost"
            disabled={saving}
            onClick={() => {
              clearJournalDraft(key);
              onClose();
            }}
          >
            Discard
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : draft.error ? 'Retry save' : 'Save decision'}
          </Button>
        </footer>
      </form>
    </AppDialog>
  );
}
