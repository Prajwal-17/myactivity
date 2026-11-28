import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import {
  Link,
  useBlocker,
  useRouter,
  useRouterState,
} from '@tanstack/react-router';
import { FileText, Plus } from '@/src/components/ui/icons';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { Textarea } from '@/src/components/ui/textarea';
import { ConfirmDialog } from '@/src/components/ConfirmDialog';
import { getLocalWorkspace, useStore } from '@/src/store';
import { noteFields, type Note } from '@myactivity/shared/domain';
import { APP_TIME_ZONE, dayKey } from '@myactivity/shared/domain/dates';

const page = 'planner-page mx-auto flex flex-col';

function NoteStatus({ detail }: { detail?: boolean }) {
  const ready = useStore((state) => state.notesReady);
  const online = useStore((state) => state.online);
  const error = useStore((state) => state.syncError);
  if (ready)
    return (
      <p className="text-sm text-muted-foreground">
        {detail ? 'Note unavailable' : 'No notes yet'}
      </p>
    );
  return (
    <div className="space-y-2 text-sm text-muted-foreground">
      <output className="block">
        {!online
          ? 'Connect to view notes from your other devices'
          : error
            ? 'Could not load notes'
            : 'Loading notes…'}
      </output>
      {online && error && (
        <Button
          variant="outline"
          onClick={() => void useStore.getState().refresh()}
        >
          Retry
        </Button>
      )}
    </div>
  );
}

function noteDate(timestamp: string) {
  const date = new Date(timestamp);
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(dayKey(date).slice(0, 4) !== dayKey().slice(0, 4)
      ? { year: 'numeric' }
      : {}),
    timeZone: APP_TIME_ZONE,
  });
}

export function NotesPage() {
  const notes = useStore((state) => state.notes);
  const ready = useStore((state) => state.notesReady);
  const failures = useStore((state) => state.failures);
  const hash = useRouterState({ select: (state) => state.location.hash });
  const ordered = [...notes].sort(
    (a, b) =>
      b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id),
  );
  const initialLimit = Math.max(
    40,
    ordered.findIndex((note) => 'note-' + note.id === hash) + 1,
  );
  const [limit, setLimit] = useState(initialLimit);
  useEffect(() => {
    if (!hash) return;
    const row = document.getElementById(hash);
    row?.focus({ preventScroll: true });
    row?.scrollIntoView({ block: 'nearest' });
  }, [hash]);
  const drafts = new Map(
    failures.flatMap(({ write }) =>
      write.kind === 'note' ? [[write.draft.id, write.draft] as const] : [],
    ),
  );
  return (
    <main className={page}>
      <header className="mb-6 flex items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <FileText className="size-5 text-primary-text" /> Notes
        </h1>
        {ready && (
          <Button asChild>
            <Link to="/notes/$noteId" params={{ noteId: 'new' }}>
              <Plus size={16} /> New note
            </Link>
          </Button>
        )}
      </header>
      {drafts.size > 0 && (
        <section className="mb-6 rounded-lg border border-border p-4">
          <h2 className="mb-2 text-sm font-medium">Drafts to review</h2>
          {[...drafts].map(([id, note]) => (
            <Link
              key={id}
              to="/notes/$noteId"
              params={{ noteId: id }}
              className="block rounded px-2 py-2 text-sm text-primary-text hover:bg-accent"
            >
              Review {note.title}
            </Link>
          ))}
        </section>
      )}
      {ordered.length === 0 && <NoteStatus />}
      <ul className="divide-y divide-border">
        {ordered.slice(0, limit).map((note) => (
          <li key={note.id}>
            <Link
              id={'note-' + note.id}
              to="/notes/$noteId"
              params={{ noteId: note.id }}
              className="block rounded-md px-3 py-3 hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="min-w-0 break-words text-sm font-medium">
                  {note.title}
                </span>
                <time
                  className="shrink-0 text-xs text-muted-foreground"
                  dateTime={note.updatedAt}
                >
                  {noteDate(note.updatedAt)}
                </time>
              </div>
              <p className="mt-1 truncate text-sm text-muted-foreground">
                {note.body
                  .split('\n')
                  .find((line) => line.trim())
                  ?.trim()
                  .replace(/\s+/g, ' ')}
              </p>
            </Link>
          </li>
        ))}
      </ul>
      {limit < ordered.length && (
        <Button
          className="mt-4 self-start"
          variant="ghost"
          onClick={() => setLimit((count) => count + 40)}
        >
          Show more notes
        </Button>
      )}
    </main>
  );
}

export function NoteRoutePage() {
  const noteId = useRouterState({
    select: (state) => state.location.pathname.split('/').at(-1) ?? '',
  });
  const note = useStore((state) =>
    state.notes.find((item) => item.id === noteId),
  );
  const failure = useStore((state) =>
    state.failures.findLast(
      (item) => item.write.kind === 'note' && item.write.draft.id === noteId,
    ),
  );
  if (noteId === 'new' || note || failure?.write.kind === 'note')
    return (
      <NoteEditor
        key={noteId + (failure?.id ?? '')}
        note={note}
        rejected={
          failure?.write.kind === 'note' ? failure.write.draft : undefined
        }
        rejectedDelete={
          failure?.write.kind === 'note' &&
          failure.write.mutation.method === 'DELETE'
        }
      />
    );
  return (
    <main className={page}>
      <h1 className="mb-6 text-xl font-semibold">Note</h1>
      <NoteStatus detail />
      <Button asChild variant="ghost" className="mt-4 self-start">
        <Link to="/notes">Back to Notes</Link>
      </Button>
    </main>
  );
}

function NoteEditor({
  note,
  rejected,
  rejectedDelete,
}: {
  note?: Note;
  rejected?: Note;
  rejectedDelete?: boolean;
}) {
  const router = useRouter();
  const [base] = useState(note);
  const source = rejected ?? base;
  const [title, setTitle] = useState(source?.title ?? '');
  const [body, setBody] = useState(source?.body ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const leaving = useRef(false);
  const titleInput = useRef<HTMLInputElement>(null);
  const dirty =
    title !== (source?.title ?? '') || body !== (source?.body ?? '');
  const blocker = useBlocker({
    shouldBlockFn: () => !leaving.current && (dirty || busy),
    enableBeforeUnload: () => !leaving.current && (dirty || busy),
    withResolver: true,
  });
  useEffect(() => {
    titleInput.current?.focus();
  }, []);
  async function exit(id?: string) {
    leaving.current = true;
    await router.navigate({
      to: '/notes',
      hash: id ? 'note-' + id : undefined,
    });
  }
  async function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const draft = noteFields.safeParse({ title, body });
    if (!draft.success) {
      setError(
        'Enter a title up to 120 characters and keep the note under 20,000 characters.',
      );
      return;
    }
    setBusy(true);
    setError('');
    try {
      const cache = getLocalWorkspace();
      const saved = await cache.saveNote(draft.data, base, Boolean(rejected));
      if (rejected && !base) await cache.dismissNoteFailures(rejected.id);
      await exit(saved.id);
    } catch (error) {
      setError(
        error instanceof Error ? error.message : 'Could not save this note.',
      );
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (!base || busy) return;
    setConfirmDelete(false);
    setBusy(true);
    try {
      await getLocalWorkspace().removeNote(base, Boolean(rejected));
      await exit();
    } catch (error) {
      setError(
        error instanceof Error ? error.message : 'Could not delete this note.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className={page}>
      <form
        onSubmit={(event) => void save(event)}
        className="flex min-h-[min(68dvh,640px)] flex-col gap-4"
      >
        <header className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background pb-4">
          <h1 className="text-lg font-semibold">
            {base || rejected ? 'Note' : 'New note'}
          </h1>
          <div className="flex flex-wrap gap-2">
            {base && (
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={() => setConfirmDelete(true)}
              >
                {rejectedDelete ? 'Delete latest version' : 'Delete'}
              </Button>
            )}
            <Button asChild variant="ghost">
              <Link to="/notes">Cancel</Link>
            </Button>
            <Button type="submit" disabled={busy || !title.trim()}>
              {rejected
                ? base
                  ? 'Save my version'
                  : 'Save as new note'
                : 'Save'}
            </Button>
          </div>
        </header>
        {rejected && (
          <section className="space-y-2 rounded-lg border border-border p-3 text-sm">
            <p>
              {base
                ? 'This note changed on another device. Review both versions before saving.'
                : 'The original note is unavailable. You can save your draft as a new note.'}
            </p>
            {base && (
              <details>
                <summary className="cursor-pointer">Latest version</summary>
                <p className="mt-2 font-medium">{base.title}</p>
                <p className="whitespace-pre-wrap break-words">{base.body}</p>
              </details>
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={async () => {
                try {
                  await getLocalWorkspace().dismissNoteFailures(rejected.id);
                  await exit(base?.id);
                } catch {
                  setError('Could not discard the saved draft.');
                }
              }}
            >
              Discard my draft
            </Button>
          </section>
        )}
        <Input
          aria-label="Title"
          placeholder="Title"
          ref={titleInput}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={120}
          disabled={busy}
          className="h-12 text-xl font-semibold"
        />
        <Textarea
          aria-label="Note body"
          placeholder="Write a note…"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          maxLength={20_000}
          disabled={busy}
          className="min-h-[240px] flex-1 resize-y text-base leading-relaxed"
        />
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </form>
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this note?"
        description="This permanently removes the saved note."
        cancelLabel="Keep note"
        busy={busy}
        confirmLabel="Delete note"
        onConfirm={() => void remove()}
      />
      <ConfirmDialog
        open={blocker.status === 'blocked'}
        onOpenChange={(open) => {
          if (!open) blocker.reset?.();
        }}
        title="Discard unsaved changes?"
        description="Your changes to this note will be lost."
        cancelLabel="Keep editing"
        busy={false}
        confirmLabel="Discard changes"
        onConfirm={() => blocker.proceed?.()}
      />
    </main>
  );
}
