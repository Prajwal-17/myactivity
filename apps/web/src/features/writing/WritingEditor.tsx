import {
  WRITING_MAX_LENGTH,
  writingDate,
  type WritingEntry,
} from '@myactivity/shared/domain';
import { MarkdownPreview } from '@/src/components/MarkdownPreview';
import { Button } from '@/src/components/ui/button';
import { DatePicker } from '@/src/components/DatePicker';
import { TimePicker } from '@/src/components/TimePicker';
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from '@/src/components/ui/tabs';
import { Label } from '@/src/components/ui/label';
import { Textarea } from '@/src/components/ui/textarea';
import { Eye, Pencil } from '@/src/components/ui/icons';
import { useWritingEditor } from './use-writing-editor';
import { AppDialog } from '@/src/components/AppDialog';

export function WritingEditor({
  entry,
  onClose,
}: {
  entry?: WritingEntry;
  onClose: () => void;
}) {
  const editor = useWritingEditor(entry, onClose);
  const id = entry ? `writing-${entry.id}` : 'writing-new';
  const form = (
    <form
      className="writing-composer min-h-0 overflow-y-auto"
      onSubmit={(event) => {
        event.preventDefault();
        void editor.save();
      }}
    >
      <Tabs
        value={editor.preview ? 'preview' : 'write'}
        onValueChange={(value) => editor.setPreview(value === 'preview')}
        className="gap-0"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <Label htmlFor={id} className="text-sm font-medium">
            {entry ? 'Edit thought' : 'What’s on your mind?'}
          </Label>
          <TabsList
            aria-label="Thought view"
            className="flex items-center gap-0.5 rounded-md bg-secondary p-0.5"
          >
            {(['write', 'preview'] as const).map((mode) => {
              const Icon = mode === 'preview' ? Eye : Pencil;
              return (
                <TabsTrigger key={mode} value={mode} disabled={editor.busy}>
                  <Icon className="size-3.5" />
                  {mode === 'preview' ? 'Preview' : 'Write'}
                </TabsTrigger>
              );
            })}
          </TabsList>
        </div>
        <div className="overflow-hidden rounded-lg border border-border bg-card focus-within:border-ring">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border px-4 py-2.5">
            <Label htmlFor={`${id}-date`} className="sr-only">
              Entry date
            </Label>
            <DatePicker
              id={`${id}-date`}
              label={entry ? 'Edit thought date' : 'Thought date'}
              value={editor.date}
              onChange={editor.setDate}
              displayValue={editor.date ? writingDate(editor.date) : undefined}
              clearable={false}
              shortcuts={false}
              disabled={editor.busy}
              className="h-9 w-auto min-w-40 border-border bg-transparent text-xs shadow-none max-[760px]:text-sm dark:bg-transparent"
            />
            <TimePicker
              value={editor.time}
              onChange={editor.setTime}
              disabled={editor.busy}
              label="Thought time"
              clearable={false}
              compact
              className="h-9 w-auto border-border bg-transparent text-xs shadow-none max-[760px]:text-sm dark:bg-transparent"
            />
          </div>
          <TabsContent
            value="preview"
            aria-label="Thought preview"
            className="min-h-48 overflow-x-auto px-4 py-3 text-sm leading-7 [overflow-wrap:anywhere] [&_p]:whitespace-pre-wrap"
          >
            {editor.draft.trim() ? (
              <MarkdownPreview
                text={editor.draft}
                disabled
                onToggleTask={() => {}}
              />
            ) : (
              <p className="py-1 text-muted-foreground">
                Your words will appear here.
              </p>
            )}
          </TabsContent>
          <TabsContent value="write">
            <Textarea
              id={id}
              aria-label={entry ? 'Edit thought' : 'New thought'}
              value={editor.draft}
              maxLength={WRITING_MAX_LENGTH}
              disabled={editor.busy}
              placeholder="A thought, something you noticed, anything you want to remember…"
              className="min-h-48 resize-y rounded-none border-0 bg-transparent px-4 py-3 text-sm leading-7 shadow-none focus-visible:ring-0 max-[760px]:text-base dark:bg-transparent"
              onChange={(event) => editor.setDraft(event.target.value)}
              onKeyDown={(event) => {
                if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
                  event.preventDefault();
                  if (editor.dirty) void editor.save();
                }
              }}
            />
          </TabsContent>
          {editor.error && (
            <p
              role="alert"
              className="px-4 pb-3 text-sm text-destructive-foreground"
            >
              {editor.error}
            </p>
          )}
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3">
            <span className="text-xs text-muted-foreground">
              Markdown supported
            </span>
            <div className="ml-auto flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={editor.busy}
                onClick={onClose}
              >
                Close
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={
                  editor.busy ||
                  !editor.dirty ||
                  !editor.draft.trim() ||
                  !editor.date ||
                  !editor.time
                }
              >
                {editor.busy
                  ? 'Saving…'
                  : entry
                    ? 'Save changes'
                    : 'Save thought'}
              </Button>
            </div>
          </footer>
        </div>
      </Tabs>
      {editor.dirty && (
        <p className="mt-2 text-xs text-muted-foreground">
          Your draft stays on this device until you save it.
        </p>
      )}
    </form>
  );
  return (
    <AppDialog
      open
      onOpenChange={(open) => {
        if (!open && !editor.busy) onClose();
      }}
      title={entry ? 'Edit thought' : 'Write a thought'}
      mobileFullscreen
      className="sm:max-w-2xl"
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        document.getElementById(id)?.focus();
      }}
    >
      {form}
    </AppDialog>
  );
}
