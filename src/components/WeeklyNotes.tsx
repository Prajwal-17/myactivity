import { api } from '@/src/store';
import type { WeeklyNote } from '@/src/types';
import { Eye, FlagBanner, Notebook, Pencil } from '@/src/components/ui/icons';
import { APP_TIME_ZONE, dateObject, shiftDay } from '@/src/lib/dates';
import { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { AppDialog } from './AppDialog';
import { Button } from './ui/button';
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
    placeholder:
      '# Weekly outcome\n\n- Ship the most important work\n- Protect two focused blocks',
    icon: FlagBanner,
  },
  review: {
    label: 'Weekly review',
    placeholder: '## What moved\n\n- ...\n\n## Carry forward\n\n- ...',
    icon: Notebook,
  },
} as const;

function weekRangeLabel(weekStart: string) {
  const weekEnd = shiftDay(weekStart, 6);
  const start = dateObject(weekStart).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    timeZone: APP_TIME_ZONE,
  });
  const end = dateObject(weekEnd).toLocaleDateString(undefined, {
    month: weekStart.slice(0, 7) === weekEnd.slice(0, 7) ? undefined : 'short',
    day: 'numeric',
    timeZone: APP_TIME_ZONE,
  });
  return `${start} – ${end}`;
}

export function WeeklyNotes({
  weekStart,
  weekLabel,
}: {
  weekStart: string;
  weekLabel: string;
}) {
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
  }, [weekStart]);

  function edit(kind: NoteKind) {
    setOpen(kind);
    setView('edit');
    setDraft(note[kind]);
    setSaveError('');
  }

  async function save() {
    if (!open || saving) return;
    const kind = open;
    setSaving(true);
    setSaveError('');
    try {
      const result = await api<{ weeklyNote: WeeklyNote }>(
        `/weeks/${encodeURIComponent(weekStart)}`,
        { method: 'PATCH', body: JSON.stringify({ [kind]: draft }) },
      );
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
                  className={`relative size-8 rounded-md text-muted-foreground ${hasContent ? 'bg-[var(--primary-soft)] text-[var(--primary-text)]' : ''}`}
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
        title={`${weekLabel} · ${weekRangeLabel(weekStart)}`}
        className="weekly-note-dialog max-w-[680px]"
        mobileFullscreen
        dialogHeaderAction={
          open ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-9 rounded-lg text-muted-foreground"
                  aria-label={
                    view === 'edit'
                      ? `Preview ${copy[open].label.toLowerCase()}`
                      : `Edit ${copy[open].label.toLowerCase()}`
                  }
                  aria-pressed={view === 'preview'}
                  onClick={() =>
                    setView((current) =>
                      current === 'edit' ? 'preview' : 'edit',
                    )
                  }
                >
                  {view === 'edit' ? (
                    <Eye className="size-[17px]" />
                  ) : (
                    <Pencil className="size-[17px]" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" sideOffset={6}>
                {view === 'edit' ? 'Preview' : 'Edit'}
              </TooltipContent>
            </Tooltip>
          ) : null
        }
      >
        {open && (
          <div className="flex min-h-0 flex-1 flex-col gap-4">
            {loadError && (
              <p
                className="rounded-md border border-destructive/35 bg-destructive/10 px-3 py-2 text-[12px] leading-5 text-destructive-foreground"
                role="alert"
              >
                {loadError} You can still write here and retry by saving.
              </p>
            )}
            <div className="min-h-0 flex-1">
              {view === 'edit' ? (
                <Textarea
                  id={`weekly-${open}-${weekStart}`}
                  aria-label={`${copy[open].label} text`}
                  value={draft}
                  maxLength={10000}
                  placeholder={copy[open].placeholder}
                  className="h-full min-h-[360px] w-full resize-none rounded-lg bg-background px-4 py-3.5 text-[14px] leading-6 shadow-none max-[760px]:min-h-0 max-[760px]:text-[16px]"
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (
                      (event.metaKey || event.ctrlKey) &&
                      event.key === 'Enter'
                    ) {
                      event.preventDefault();
                      void save();
                    }
                  }}
                />
              ) : (
                <section
                  className="h-full"
                  aria-label={`${copy[open].label} preview`}
                >
                  <div className="weekly-markdown h-full min-h-[360px] overflow-y-auto rounded-lg border border-border bg-card px-5 py-4 text-[14px] leading-6 max-[760px]:min-h-0">
                    {draft.trim() ? (
                      <ReactMarkdown
                        skipHtml
                        components={{
                          a: ({ children, ...props }) => (
                            <a {...props} target="_blank" rel="noreferrer">
                              {children}
                            </a>
                          ),
                        }}
                      >
                        {draft}
                      </ReactMarkdown>
                    ) : (
                      <p className="text-muted-foreground">
                        Nothing written yet.
                      </p>
                    )}
                  </div>
                </section>
              )}
            </div>
            {saveError && (
              <p
                className="text-[12px] leading-5 text-destructive-foreground"
                role="alert"
              >
                {saveError} Your draft is still here.
              </p>
            )}
            <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border pt-4">
              <Button
                type="button"
                variant="ghost"
                disabled={saving}
                onClick={() => setOpen(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={saving}
                onClick={() => void save()}
              >
                {saving ? 'Saving…' : `Save ${open}`}
              </Button>
            </div>
          </div>
        )}
      </AppDialog>
    </>
  );
}
