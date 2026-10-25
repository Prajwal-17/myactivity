import { useEffect, useMemo, useState } from 'react';
import {
  groupWriting,
  writingDate,
  type WritingEntry,
} from '@myactivity/shared/domain';
import { getLocalWorkspace, useStore } from '@/src/store';
import { Button } from '@/src/components/ui/button';
import { SearchHighlight } from '@/src/components/SearchHighlight';
import {
  createWritingSearchIndex,
  searchWriting,
  type WritingSearchResult,
} from '@myactivity/shared/domain/writing-search';
import {
  ChevronDown,
  Notebook,
  PanelLeftOpen,
  Pencil,
  Plus,
  Trash2,
} from '@/src/components/ui/icons';
import { MarkdownPreview } from '@/src/components/MarkdownPreview';
import { ConfirmDialog } from '@/src/components/ConfirmDialog';
import { WritingEditor } from './WritingEditor';
import { WritingSearch } from './WritingSearch';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/src/components/ui/collapsible';

export function WritingWorkspace({
  mobile,
  sidebarCollapsed,
  toggleSidebar,
}: {
  mobile: boolean;
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
}) {
  const entries = useStore((state) => state.writing);
  const ready = useStore((state) => state.writingReady);
  const online = useStore((state) => state.online);
  const error = useStore((state) => state.syncError);
  const failures = useStore((state) => state.failures);
  const [deleting, setDeleting] = useState<WritingEntry | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [editor, setEditor] = useState<{ entry?: WritingEntry } | null>(null);
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const searchIndex = useMemo(
    () => createWritingSearchIndex(entries),
    [entries],
  );
  const results = useMemo(
    () => searchWriting(searchIndex, query),
    [searchIndex, query],
  );
  const searching = !!query.trim();
  const emptyMessage =
    !ready && online && !error
      ? 'Loading your writing…'
      : 'Your thoughts will collect here, one at a time.';
  useEffect(() => getLocalWorkspace().watchWriting(), []);
  async function remove() {
    if (!deleting || busy) return;
    setBusy(true);
    setDeleteError('');
    try {
      await getLocalWorkspace().deleteWriting(deleting.id);
      setDeleting(null);
    } catch (error) {
      setDeleteError(
        error instanceof Error
          ? error.message
          : 'Could not delete this thought.',
      );
    } finally {
      setBusy(false);
    }
  }
  function renderRow(entry: WritingEntry, match?: WritingSearchResult) {
    return (
      <WritingRow
        key={entry.id}
        entry={entry}
        match={match}
        onEdit={() => setEditor({ entry })}
        onDelete={() => {
          setDeleteError('');
          setDeleting(entry);
        }}
      />
    );
  }
  return (
    <>
      <header className="mb-6 flex min-h-9 items-center gap-3 max-[760px]:min-h-11">
        {!mobile && sidebarCollapsed && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Expand sidebar"
            onClick={toggleSidebar}
          >
            <PanelLeftOpen className="size-5" />
          </Button>
        )}
        <Notebook
          className={`size-5 text-muted-foreground ${searchOpen ? 'max-[760px]:hidden' : ''}`}
        />
        <h1
          className={`text-xl font-semibold tracking-tight ${searchOpen ? 'max-[760px]:sr-only' : ''}`}
        >
          Writing
        </h1>
        <div
          className={`ml-auto flex min-w-0 items-center gap-2 ${searchOpen ? 'max-[760px]:flex-1' : ''}`}
        >
          <WritingSearch
            query={query}
            onChange={setQuery}
            open={searchOpen}
            onOpenChange={setSearchOpen}
          />
          {!mobile && (
            <Button
              size="icon-sm"
              aria-label="Write a thought"
              onClick={() => setEditor({})}
            >
              <Plus className="size-4" />
            </Button>
          )}
        </div>
      </header>
      {mobile && (
        <Button
          size="icon"
          className="fixed bottom-[calc(72px_+_env(safe-area-inset-bottom))] right-4 z-[34] size-12 rounded-full shadow-capture"
          aria-label="Write a thought"
          onClick={() => setEditor({})}
        >
          <Plus className="size-6" />
        </Button>
      )}
      {editor && (
        <WritingEditor
          key={editor.entry?.id ?? 'new'}
          entry={editor.entry}
          onClose={() => setEditor(null)}
        />
      )}
      {!online && (
        <p className="mt-4 text-sm text-muted-foreground">
          You’re offline. Thoughts save here and sync when you reconnect.
        </p>
      )}
      {error && (
        <div
          role="alert"
          className="mt-4 flex items-center gap-3 text-sm text-destructive-foreground"
        >
          <span>
            Could not sync. Your saved thoughts are kept on this device.
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void useStore.getState().refresh()}
          >
            Retry
          </Button>
        </div>
      )}
      {failures
        .filter((failure) => failure.write.kind === 'writing')
        .map((failure) => (
          <div
            key={failure.id}
            role="alert"
            className="mt-4 border-b border-border py-3 text-sm"
          >
            <p className="text-destructive-foreground">{failure.message}</p>
            {failure.write.kind === 'writing' && failure.write.after && (
              <Collapsible className="mt-2">
                <CollapsibleTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-muted-foreground"
                  >
                    View saved draft
                    <ChevronDown className="size-3.5" />
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <p className="mt-2 whitespace-pre-wrap [overflow-wrap:anywhere]">
                    {failure.write.after.content}
                  </p>
                </CollapsibleContent>
              </Collapsible>
            )}
            <Button
              variant="ghost"
              size="sm"
              className="mt-2"
              onClick={() => void getLocalWorkspace().retry(failure)}
            >
              Retry sync
            </Button>
          </div>
        ))}
      {searching ? (
        <section aria-label="Writing search results">
          <output
            aria-live="polite"
            className="mb-2 block text-xs text-muted-foreground [overflow-wrap:anywhere]"
          >
            {results.length} matching{' '}
            {results.length === 1 ? 'entry' : 'entries'} for “{query.trim()}”
          </output>
          <ol aria-label="Search results" className="divide-y divide-border">
            {results.map((match) => renderRow(match.entry, match))}
          </ol>
          {!results.length && (
            <p className="py-6 text-sm text-muted-foreground">
              {!ready && online
                ? 'Loading your writing…'
                : 'No matching entries. Try a different word.'}
            </p>
          )}
        </section>
      ) : (
        <div className="space-y-6">
          {groupWriting(entries).map((group) => (
            <section key={group.label} aria-label={group.label}>
              <h2 className="mb-1 text-xs font-medium text-muted-foreground">
                {group.label}
              </h2>
              <ol>{group.entries.map((entry) => renderRow(entry))}</ol>
            </section>
          ))}
          {!entries.length && (
            <output className="block py-6 text-sm text-muted-foreground">
              {emptyMessage}
            </output>
          )}
        </div>
      )}
      {deleteError && (
        <p role="alert" className="mt-3 text-sm text-destructive-foreground">
          {deleteError}
        </p>
      )}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(open) => {
          if (!open && !busy) setDeleting(null);
        }}
        title="Delete this thought?"
        description={
          deleteError ||
          'This entry will be permanently removed from your writing.'
        }
        cancelLabel="Keep thought"
        confirmLabel="Delete thought"
        busy={busy}
        onConfirm={() => void remove()}
      />
    </>
  );
}

function WritingRow({
  entry,
  onEdit,
  onDelete,
  match,
}: {
  entry: WritingEntry;
  onEdit: () => void;
  onDelete: () => void;
  match?: WritingSearchResult;
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <Collapsible asChild open={expanded} onOpenChange={setExpanded}>
      <li className={match ? 'py-2' : undefined}>
        <CollapsibleTrigger asChild>
          <Button
            variant="ghost"
            type="button"
            className={`h-auto min-h-10 w-full justify-start rounded-sm px-0 py-2 text-left text-sm font-medium hover:bg-transparent hover:text-primary-text max-[760px]:min-h-11 dark:hover:bg-transparent ${match ? 'flex-col items-start gap-2 whitespace-normal' : ''}`}
            aria-label={`${writingDate(entry.date, entry.time)}. ${entry.content.split('\n').find((line) => line.trim())}`}
          >
            <time
              dateTime={`${entry.date}T${entry.time}`}
              className={
                match ? 'text-xs font-normal text-muted-foreground' : undefined
              }
            >
              <SearchHighlight
                text={writingDate(entry.date, entry.time)}
                words={match?.matchedWords ?? []}
              />
            </time>
            {match && !expanded && (
              <span className="line-clamp-3 text-sm font-normal leading-6 text-foreground [overflow-wrap:anywhere]">
                <SearchHighlight
                  text={match.excerpt}
                  words={match.matchedWords}
                />
              </span>
            )}
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent className="pb-4">
          <div className="overflow-x-auto text-sm leading-6 [overflow-wrap:anywhere] [&_p]:whitespace-pre-wrap [&_p:first-child]:mt-0">
            <MarkdownPreview
              text={entry.content}
              disabled
              highlightWords={match?.matchedWords}
              onToggleTask={() => {}}
            />
          </div>
          <div className="mt-2 flex items-center justify-end gap-1">
            {entry.updatedAt !== entry.createdAt && (
              <span
                className="mr-auto text-xs text-muted-foreground"
                title={writingDate(entry.updatedAt)}
              >
                Edited
              </span>
            )}
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Edit thought"
              className="text-muted-foreground"
              onClick={onEdit}
            >
              <Pencil className="size-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Delete thought"
              className="text-muted-foreground hover:text-destructive-foreground"
              onClick={onDelete}
            >
              <Trash2 className="size-3.5" />
            </Button>
          </div>
        </CollapsibleContent>
      </li>
    </Collapsible>
  );
}
