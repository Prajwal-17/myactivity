'use client';
import { useState } from 'react';
import { useStore } from '@/src/store';
import { AppDialog } from '@/src/components/AppDialog';
import { Button } from '@/src/components/ui/button';
import { Checkbox } from '@/src/components/ui/checkbox';
import { dayKey, dateLabel } from '@/src/lib/dates';
import { journalSave } from './journal-api';
import { useJournalOwner } from './journal-queries';
import {
  clearJournalDraft,
  journalDraft,
  setJournalDraft,
} from './journal-session';

export function IncludeTasks({ onClose }: { onClose: () => void }) {
  const owner = useJournalOwner();
  const tasks = useStore((state) => state.tasks);
  const pending = useStore((state) => state.pendingCount);
  const completed = tasks
    .flatMap((task) => [task, ...task.subtasks])
    .filter((task) => task.done && task.completedAt);
  const key = owner + ':import-tasks';
  const [draft, setDraft] = useState(() =>
    journalDraft(key, { ids: [] as string[], error: '' }),
  );
  const [saving, setSaving] = useState(false);
  async function save() {
    setSaving(true);
    try {
      await journalSave(owner, 'import-tasks', '/records/import', 'POST', {
        taskIds: draft.ids,
      });
      clearJournalDraft(key);
      onClose();
    } catch (error) {
      const next = {
        ...draft,
        error:
          error instanceof Error ? error.message : 'Could not include tasks.',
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
      title="Include completed tasks"
      description="Choose the work to copy into your journal. Labels and actual completion dates are preserved."
      mobileFullscreen
      onOpenChange={(open) => {
        if (!open && !saving) onClose();
      }}
      className="flex max-h-[85dvh] max-w-[620px] flex-col overflow-hidden"
    >
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto py-4">
        {completed.length ? (
          completed.map((task) => (
            <label
              key={task.id}
              className="flex items-start gap-3 text-sm leading-6"
            >
              <Checkbox
                aria-label={`Include ${task.title}`}
                checked={draft.ids.includes(task.id)}
                disabled={saving}
                onCheckedChange={(checked) => {
                  const next = {
                    ids: checked
                      ? [...draft.ids, task.id]
                      : draft.ids.filter((id) => id !== task.id),
                    error: '',
                  };
                  setDraft(next);
                  setJournalDraft(key, next, next.ids.length > 0);
                }}
              />
              <span className="min-w-0 break-words">
                {task.title}
                <span className="block text-xs text-muted-foreground">
                  {dateLabel(dayKey(new Date(task.completedAt!)))}
                </span>
              </span>
            </label>
          ))
        ) : (
          <p className="text-sm text-muted-foreground">
            No completed tasks to include.
          </p>
        )}
      </div>
      {draft.error && (
        <p role="alert" className="text-sm text-destructive-foreground">
          {draft.error}
        </p>
      )}
      {pending > 0 && (
        <p className="text-xs text-muted-foreground">
          Waiting for task saves to finish…
        </p>
      )}
      <footer className="flex shrink-0 justify-between gap-3 border-t border-border pt-4">
        <Button
          variant="ghost"
          disabled={saving}
          onClick={() => {
            clearJournalDraft(key);
            onClose();
          }}
        >
          Discard
        </Button>
        <Button
          disabled={saving || pending > 0 || !draft.ids.length}
          onClick={() => void save()}
        >
          {saving
            ? 'Saving…'
            : draft.error
              ? 'Retry import'
              : 'Include selected tasks'}
        </Button>
      </footer>
    </AppDialog>
  );
}
