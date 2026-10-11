import { api, useStore } from '@/src/store';
import { queryClient } from '@/src/lib/query';
import {
  clearJournalDraft,
  journalDraft,
  queueJournalSave,
  setJournalDraft,
} from '@/src/features/journal/journal-session';
import type { WeeklyNote } from '@/src/types';
import { Eye, FlagBanner, Notebook, Pencil } from '@/src/components/ui/icons';
import { useEffect, useRef, useState } from 'react';
import { AppDialog } from './AppDialog';
import { Button } from './ui/button';
import { MarkdownPreview, toggleMarkdownTask } from './MarkdownPreview';
import { Textarea } from './ui/textarea';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';

type NoteKind = 'plan' | 'review';
const emptyNote = (weekStart: string): WeeklyNote => ({
  weekStart,
  plan: '',
  review: '',
  updatedAt: null,
});

const copy = {
  plan: {
    label: 'Weekly plan',
    placeholder: 'What do you want to accomplish this week?',
    icon: FlagBanner,
  },
  review: {
    label: 'Weekly review',
    placeholder: 'What went well? What will you carry into next week?',
    icon: Notebook,
  },
} as const;

export function WeeklyNotes({
  weekStart,
  weekLabel,
}: {
  weekStart: string;
  weekLabel: string;
}) {
  const owner = useStore((state) => state.user?.id);
  const draftKey = (kind: NoteKind) => `${owner}:earlier:${weekStart}:${kind}`;
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const [note, setNote] = useState(() => emptyNote(weekStart));
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [open, setOpen] = useState<NoteKind | null>(null);
  const [view, setView] = useState<'edit' | 'preview'>('edit');
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    void api<{ weeklyNote: WeeklyNote }>(
      `/weeks/${encodeURIComponent(weekStart)}`,
      { signal: controller.signal },
    )
      .then(({ weeklyNote }) => setNote(weeklyNote ?? emptyNote(weekStart)))
      .catch((error) => {
        if (controller.signal.aborted) return;
        setLoadError(
          error instanceof Error
            ? error.message
            : 'Could not load this week’s notes.',
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [weekStart, owner]);

  function edit(kind: NoteKind) {
    setOpen(kind);
    const text = journalDraft(draftKey(kind), note[kind]);
    setView(text.trim() ? 'preview' : 'edit');
    setDraft(text);
    setSaveError('');
  }

  function updateDraft(text: string) {
    setDraft(text);
    if (open) setJournalDraft(draftKey(open), text, text !== note[open]);
  }

  function toggleTaskAt(line: number) {
    updateDraft(toggleMarkdownTask(draft, line));
  }

  async function save() {
    if (!open || saving || !owner) return;
    const kind = open;
    setSaving(true);
    setSaveError('');
    try {
      const result = await queueJournalSave(
        owner,
        `earlier:${weekStart}`,
        { [kind]: draft },
        async (_operationId, signal) => {
          const saved = await api<{ weeklyNote: WeeklyNote }>(
            `/weeks/${encodeURIComponent(weekStart)}`,
            {
              method: 'PATCH',
              signal,
              body: JSON.stringify({ [kind]: draft }),
            },
          );
          await queryClient.invalidateQueries({ queryKey: ['journal', owner] });
          return saved;
        },
      );
      clearJournalDraft(draftKey(kind));
      setNote(result.weeklyNote);
      setOpen(null);
    } catch (error) {
      setSaveError(
        error instanceof Error
          ? error.message
          : `Could not save the weekly ${kind}.`,
      );
    } finally {
      setSaving(false);
    }
  }

  const dirty = open !== null && draft !== note[open];

  return (
    <>
      <div
        className="weekly-note-controls ml-0.5 flex shrink-0 items-center gap-0.5 max-[760px]:[&_[data-slot=button]]:size-7 max-[350px]:[&_[data-slot=button]]:size-[26px]"
        aria-label={`${weekLabel} notes`}
      >
        {(['plan', 'review'] as const).map((kind) => {
          const item = copy[kind];
          const Icon = item.icon;
          const hasContent = Boolean(note[kind].trim());
          return (
            <Tooltip key={kind}>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className={`relative size-8 rounded-md text-muted-foreground ${hasContent ? 'bg-primary-soft text-primary-text' : ''}`}
                  aria-label={item.label}
                  aria-haspopup="dialog"
                  disabled={loading}
                  onClick={() => edit(kind)}
                >
                  <Icon className="size-[17px]" />
                  {hasContent && (
                    <span
                      className="absolute right-1.5 top-1.5 size-1 rounded-full bg-current"
                      aria-hidden="true"
                    />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" sideOffset={6}>
                {hasContent
                  ? `Open ${item.label.toLowerCase()}`
                  : `Add ${item.label.toLowerCase()}`}
              </TooltipContent>
            </Tooltip>
          );
        })}
      </div>
      <AppDialog
        open={open !== null}
        onOpenChange={(next) => {
          if (!next && !saving) setOpen(null);
        }}
        title={open ? `${copy[open].label} · ${weekLabel}` : weekLabel}
        compactHeader
        dialogHeaderAction={
          <fieldset
            aria-label="Note view"
            className="flex items-center gap-0.5 rounded-lg bg-secondary p-0.5"
          >
            {(['edit', 'preview'] as const).map((mode) => {
              const label = mode === 'edit' ? 'Edit' : 'Preview';
              const Icon = mode === 'edit' ? Pencil : Eye;
              return (
                <Tooltip key={mode}>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={label}
                      aria-pressed={view === mode}
                      disabled={saving}
                      onClick={() => setView(mode)}
                      className={`size-7 rounded-md max-[760px]:size-9 ${view === mode ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground'}`}
                    >
                      <Icon className="size-4" aria-hidden="true" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">{label}</TooltipContent>
                </Tooltip>
              );
            })}
          </fieldset>
        }
        className="weekly-note-dialog flex h-[min(600px,85dvh)] max-w-[680px] flex-col gap-0 overflow-hidden border-border p-0 sm:max-w-[680px] [&>[data-slot=dialog-header]]:shrink-0 [&>[data-slot=dialog-header]]:px-6 [&>[data-slot=dialog-header]]:border-b [&>[data-slot=dialog-header]]:border-border [&>[data-slot=dialog-header]]:py-3 [&_[data-slot=dialog-title]]:text-sm [&_[data-slot=dialog-title]]:font-medium max-[760px]:[&>[data-slot=dialog-header]]:px-4 max-[760px]:pt-[env(safe-area-inset-top)]"
        mobileFullscreen
        onOpenAutoFocus={(event) => {
          if (view === 'edit' && editorRef.current) {
            event.preventDefault();
            editorRef.current.focus();
          }
        }}
      >
        {open && (
          <div className="flex min-h-0 flex-1 flex-col">
            {loadError && (
              <p
                className="mx-6 mt-3 text-xs leading-5 text-destructive-foreground"
                role="alert"
              >
                {loadError} You can still write here and retry by saving.
              </p>
            )}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-5">
              {view === 'edit' ? (
                <Textarea
                  id={`weekly-${open}-${weekStart}`}
                  aria-label={`${copy[open].label} text`}
                  value={draft}
                  maxLength={10000}
                  disabled={saving}
                  ref={editorRef}
                  placeholder={copy[open].placeholder}
                  className="h-full min-h-48 w-full resize-none rounded-none border-0 bg-transparent p-0 text-sm leading-7 shadow-none placeholder:text-muted-foreground focus-visible:ring-0 disabled:opacity-60 max-[760px]:text-base dark:bg-transparent"
                  onChange={(event) => updateDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (
                      (event.metaKey || event.ctrlKey) &&
                      event.key === 'Enter'
                    ) {
                      event.preventDefault();
                      if (dirty) void save();
                    }
                  }}
                />
              ) : (
                <section
                  aria-label={`${copy[open].label} preview`}
                  className="min-h-full text-sm leading-7 text-foreground [overflow-wrap:anywhere] [&>*:first-child]:mt-0 [&>*:last-child]:mb-0"
                >
                  {draft.trim() ? (
                    <MarkdownPreview
                      text={draft}
                      onToggleTask={toggleTaskAt}
                      disabled={saving}
                    />
                  ) : (
                    <div className="flex min-h-48 flex-col items-start justify-center gap-2">
                      <p className="text-sm text-muted-foreground">
                        Nothing to preview yet.
                      </p>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setView('edit')}
                      >
                        Start writing
                      </Button>
                    </div>
                  )}
                </section>
              )}
            </div>
            {saveError && (
              <p
                className="px-6 pb-3 text-xs leading-5 text-destructive-foreground"
                role="alert"
              >
                {saveError} Your draft is still here.
              </p>
            )}
            <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-border bg-secondary/30 px-6 py-4 max-[760px]:pb-[max(16px,env(safe-area-inset-bottom))]">
              <output className="text-xs text-muted-foreground">
                {saving ? 'Saving…' : dirty ? 'Unsaved changes' : ''}
              </output>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={saving}
                  onClick={() => {
                    clearJournalDraft(draftKey(open));
                    setOpen(null);
                  }}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={saving || !dirty}
                  onClick={() => void save()}
                  aria-label={`Save ${open}`}
                >
                  {saving ? 'Saving…' : 'Save'}
                </Button>
              </div>
            </footer>
          </div>
        )}
      </AppDialog>
    </>
  );
}
