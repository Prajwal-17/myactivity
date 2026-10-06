import { api } from '@/src/store';
import type { WeeklyNote } from '@/src/types';
import { Eye, FlagBanner, Notebook, Pencil } from '@/src/components/ui/icons';
import { APP_TIME_ZONE, dateObject, shiftDay } from '@/src/lib/dates';
import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { cn } from '@/src/lib/utils';
import { AppDialog } from './AppDialog';
import { Button } from './ui/button';
import { Checkbox } from './ui/checkbox';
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

const TASK_ITEM_RE =
  /^((?:\s*>)*\s*(?:[-*+]|\d{1,9}[.)])\s+)\[([ xX])\](?=\s|$)([\s\S]*)$/;

function NotePreview({
  text,
  onToggleTask,
  disabled = false,
}: {
  text: string;
  disabled?: boolean;
  onToggleTask: (index: number) => void;
}) {
  let box = 0;
  return (
    <ReactMarkdown
      skipHtml
      remarkPlugins={[remarkGfm]}
      components={{
        a: ({ children, ...props }) => (
          <a
            {...props}
            className="font-[550] text-primary-text underline-offset-[3px] decoration-primary-text/45 hover:decoration-primary-text"
            target="_blank"
            rel="noreferrer"
          >
            {children}
          </a>
        ),
        h1: ({ children, className, ...props }) => (
          <h1
            className={cn(
              'mt-[1.5em] mb-[0.45em] text-[22px] leading-tight font-bold tracking-[-0.02em] text-foreground [text-wrap:balance]',
              className,
            )}
            {...props}
          >
            {children}
          </h1>
        ),
        h2: ({ children, className, ...props }) => (
          <h2
            className={cn(
              'mt-[1.5em] mb-[0.45em] text-[18px] leading-tight font-semibold tracking-[-0.02em] text-foreground [text-wrap:balance]',
              className,
            )}
            {...props}
          >
            {children}
          </h2>
        ),
        h3: ({ children, className, ...props }) => (
          <h3
            className={cn(
              'mt-[1.35em] mb-[0.4em] text-base font-semibold tracking-[-0.02em] text-foreground [text-wrap:balance]',
              className,
            )}
            {...props}
          >
            {children}
          </h3>
        ),
        h4: ({ children, className, ...props }) => (
          <h4
            className={cn(
              'mt-[1.35em] mb-[0.4em] text-base font-semibold tracking-[-0.02em] text-foreground [text-wrap:balance]',
              className,
            )}
            {...props}
          >
            {children}
          </h4>
        ),
        p: ({ className, ...props }) => (
          <p className={cn('my-[0.65em]', className)} {...props} />
        ),
        ul: ({ className, ...props }) => (
          <ul
            className={cn(
              'my-[0.65em] list-disc pl-[1.35rem] [&.contains-task-list]:list-none [&.contains-task-list]:pl-1',
              className,
            )}
            {...props}
          />
        ),
        ol: ({ className, ...props }) => (
          <ol
            className={cn(
              'my-[0.65em] list-decimal pl-[1.35rem] [&.contains-task-list]:list-none [&.contains-task-list]:pl-1',
              className,
            )}
            {...props}
          />
        ),
        li: ({ className, ...props }) => (
          <li
            className={cn(
              '[&.task-list-item]:my-[0.42em] [&.task-list-item]:list-none [&:has(>[data-state=checked])]:text-muted-foreground [&:has(>[data-state=checked])]:line-through [&:has(>[data-state=checked])]:decoration-muted-foreground/60',
              className,
            )}
            {...props}
          />
        ),
        blockquote: ({ className, ...props }) => (
          <blockquote
            className={cn(
              'my-[0.65em] border-l border-primary-text pl-[0.9rem] text-muted-foreground',
              className,
            )}
            {...props}
          />
        ),
        code: ({ className, ...props }) => (
          <code
            className={cn(
              'rounded bg-secondary px-[0.35em] py-[0.12em] text-[0.92em] [pre_&]:rounded-none [pre_&]:bg-transparent [pre_&]:p-0',
              className,
            )}
            {...props}
          />
        ),
        pre: ({ className, ...props }) => (
          <pre
            className={cn(
              'my-[0.65em] overflow-x-auto rounded-lg bg-secondary p-3',
              className,
            )}
            {...props}
          />
        ),
        hr: ({ className, ...props }) => (
          <hr
            className={cn('my-7 border-0 border-t border-border', className)}
            {...props}
          />
        ),
        table: ({ className, ...props }) => (
          <table
            className={cn(
              'my-[0.9em] w-full border-collapse text-[0.86em] leading-[1.6]',
              className,
            )}
            {...props}
          />
        ),
        th: ({ className, ...props }) => (
          <th
            className={cn(
              'border border-border bg-secondary px-[0.8em] py-[0.5em] text-left align-top font-semibold',
              className,
            )}
            {...props}
          />
        ),
        td: ({ className, ...props }) => (
          <td
            className={cn(
              'border border-border px-[0.8em] py-[0.5em] text-left align-top',
              className,
            )}
            {...props}
          />
        ),
        tr: ({ className, ...props }) => (
          <tr
            className={cn('[&:nth-child(even)_td]:bg-secondary/45', className)}
            {...props}
          />
        ),
        input: ({ type, checked, ...props }) => {
          if (type !== 'checkbox') return <input type={type} {...props} />;
          const index = box++;
          return (
            <Checkbox
              checked={checked ?? false}
              disabled={disabled}
              onCheckedChange={() => onToggleTask(index)}
              className="mr-2 inline-flex size-[18px] align-[-4px]"
              aria-label={checked ? 'Mark todo open' : 'Mark todo done'}
            />
          );
        },
      }}
    >
      {text}
    </ReactMarkdown>
  );
}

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
  }, [weekStart]);

  function edit(kind: NoteKind) {
    setOpen(kind);
    setView(note[kind].trim() ? 'preview' : 'edit');
    setDraft(note[kind]);
    setSaveError('');
  }

  function toggleTaskAt(index: number) {
    let seen = -1;
    setDraft((current) =>
      current
        .split('\n')
        .map((line) => {
          const match = TASK_ITEM_RE.exec(line);
          if (!match) return line;
          seen += 1;
          if (seen !== index) return line;
          return `${match[1]}[${match[2].toLowerCase() === 'x' ? ' ' : 'x'}]${match[3]}`;
        })
        .join('\n'),
    );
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
        title={open ? copy[open].label : weekLabel}
        description={
          open ? `${weekLabel} · ${weekRangeLabel(weekStart)}` : undefined
        }
        compactHeader
        dialogHeaderAction={
          <fieldset
            aria-label="Note view"
            className="flex items-center gap-0.5"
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
                      className={`size-8 rounded-md ${view === mode ? 'bg-accent text-foreground' : 'text-muted-foreground'}`}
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
        className="weekly-note-dialog flex h-[min(600px,85dvh)] max-w-[680px] flex-col gap-0 overflow-hidden border-border p-0 sm:max-w-[680px] [&>[data-slot=dialog-header]]:shrink-0 [&>[data-slot=dialog-header]]:gap-1 [&>[data-slot=dialog-header]]:px-6 [&>[data-slot=dialog-header]]:border-b [&>[data-slot=dialog-header]]:border-border [&>[data-slot=dialog-header]]:py-3 [&_[data-slot=dialog-title]]:text-base [&_[data-slot=dialog-description]]:text-xs max-[760px]:pt-[env(safe-area-inset-top)]"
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
                  onChange={(event) => setDraft(event.target.value)}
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
                    <NotePreview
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
                  onClick={() => setOpen(null)}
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
