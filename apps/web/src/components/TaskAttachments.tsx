/* oxlint-disable next/no-img-element -- Private attachment previews require the authenticated image route. */
import { Button } from '@/src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/src/components/ui/dialog';
import {
  Download,
  FileText,
  LoaderCircle,
  Paperclip,
  Trash2,
  TriangleAlertIcon,
  X,
} from '@/src/components/ui/icons';
import {
  isPreviewableImageType,
  MAX_ATTACHMENT_SIZE,
} from '@myactivity/shared/domain/constants';
import { request } from '@/src/lib/query';
import { getLocalWorkspace, useStore } from '@/src/store';
import type { Attachment } from '@myactivity/shared/domain';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from './ConfirmDialog';

import {
  contentType,
  downloadUrl,
  fileKind,
  fileSize,
  previewUrl,
} from '@/src/features/attachments/files';
import { ZoomableAttachmentImage } from '@/src/features/attachments/ZoomableAttachmentImage';
function setAttachmentPresence(taskId: string, present: boolean) {
  void getLocalWorkspace()
    .setAttachmentFlag(taskId, present)
    .catch(() => {});
}

export function TaskAttachments(props: { taskId: string; disabled?: boolean }) {
  return <TaskAttachmentPanel key={props.taskId} {...props} />;
}

function TaskAttachmentPanel({
  taskId,
  disabled = false,
}: {
  taskId: string;
  disabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const synced = useStore((state) => state.remoteTaskIds.includes(taskId));
  const online = useStore((state) => state.online);
  const viewerTrigger = useRef<HTMLButtonElement>(null);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState<Set<string>>(() => new Set());
  const [viewer, setViewer] = useState<Attachment | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Attachment | null>(null);
  const imageAttachments = attachments.filter((attachment) =>
    isPreviewableImageType(attachment.contentType),
  );
  const fileAttachments = attachments.filter(
    (attachment) => !isPreviewableImageType(attachment.contentType),
  );

  useEffect(() => {
    if (!synced || !online) return;
    let active = true;
    const controller = new AbortController();
    void request<{ attachments: Attachment[] }>(
      '/tasks/' + encodeURIComponent(taskId) + '/attachments',
      { signal: controller.signal },
    )
      .then((data) => {
        if (active) {
          setAttachments(data.attachments);
          setLoaded(true);
        }
      })
      .catch((error: unknown) => {
        if (active)
          setLoadError(
            error instanceof Error
              ? error.message
              : 'Check your connection and try again.',
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [taskId, loadAttempt, synced, online]);

  useEffect(() => {
    if (!loaded) return;
    setAttachmentPresence(taskId, attachments.length > 0);
  }, [attachments.length, loaded, taskId]);

  async function upload(files: FileList | null) {
    if (!files?.length || !synced || !online) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        if (!file.size) {
          toast.error(file.name + ' is empty.');
          continue;
        }
        if (file.size > MAX_ATTACHMENT_SIZE) {
          toast.error(file.name + ' exceeds the 30 MB limit.');
          continue;
        }
        const url =
          '/tasks/' +
          encodeURIComponent(taskId) +
          '/attachments?filename=' +
          encodeURIComponent(file.name);
        try {
          const result = await request<{ attachment: Attachment }>(url, {
            method: 'POST',
            headers: { 'Content-Type': contentType(file) },
            body: file,
          });
          setAttachments((current) => [...current, result.attachment]);
          setAttachmentPresence(taskId, true);
        } catch (error) {
          toast.error(
            file.name +
              ': ' +
              (error instanceof Error
                ? error.message
                : 'Upload failed. Please try again.'),
          );
        }
      }
    } finally {
      setUploading(false);
      if (input.current) input.current.value = '';
    }
  }

  async function remove(attachment: Attachment) {
    if (deleting.has(attachment.id)) return;
    setDeleting((current) => new Set(current).add(attachment.id));
    const index = attachments.findIndex((item) => item.id === attachment.id);
    setAttachments((current) =>
      current.filter((item) => item.id !== attachment.id),
    );
    if (viewer?.id === attachment.id) setViewer(null);
    setPendingDelete(null);
    try {
      await request('/attachments/' + encodeURIComponent(attachment.id), {
        method: 'DELETE',
      });
      toast.success('Attachment deleted');
    } catch (error) {
      setAttachments((current) => {
        if (current.some((item) => item.id === attachment.id)) return current;
        const next = [...current];
        next.splice(Math.min(index, next.length), 0, attachment);
        return next;
      });
      toast.error(
        error instanceof Error ? error.message : 'Could not delete attachment.',
      );
    } finally {
      setDeleting((current) => {
        const next = new Set(current);
        next.delete(attachment.id);
        return next;
      });
    }
  }

  if (!synced)
    return (
      <p className="text-xs text-muted-foreground">
        Files can be added after this task syncs.
      </p>
    );
  return (
    <>
      <section
        className="space-y-3"
        aria-labelledby="task-attachments-title"
        aria-busy={loading}
      >
        <div className="flex items-center justify-between gap-3">
          <h3
            id="task-attachments-title"
            className="flex items-center gap-2 text-xs font-medium text-muted-foreground"
          >
            <Paperclip size={15} aria-hidden="true" />
            Attachments
          </h3>
          <input
            ref={input}
            className="sr-only"
            type="file"
            multiple
            disabled={disabled || uploading || loading || !online}
            accept=".avif,.csv,.docx,.gif,.jpeg,.jpg,.pdf,.png,.pptx,.txt,.webp,.xls,.xlsx,.zip,image/avif,image/gif,image/jpeg,image/png,image/webp,application/pdf,text/csv,text/plain"
            aria-label="Choose task attachments"
            onChange={(event) => void upload(event.currentTarget.files)}
          />
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-8 text-xs text-muted-foreground hover:text-foreground"
            disabled={disabled || uploading || loading || !online}
            onClick={() => input.current?.click()}
          >
            {uploading ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <Paperclip size={15} />
            )}
            {uploading ? 'Adding…' : 'Add files'}
          </Button>
        </div>

        {loading && online && (
          <output className="block text-xs text-muted-foreground">
            Loading files…
          </output>
        )}
        {!online && (
          <p className="text-xs text-muted-foreground">
            Reconnect to add or download files.
          </p>
        )}

        {loadError && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-md border border-border bg-secondary/30 p-3"
          >
            <TriangleAlertIcon
              className="mt-0.5 size-4 shrink-0 text-destructive-foreground"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">Couldn’t load attachments.</p>
              <p className="mt-1 break-words text-xs text-muted-foreground">
                {loadError}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3"
                disabled={disabled || uploading}
                onClick={() => {
                  setLoading(true);
                  setLoaded(false);
                  setLoadError(null);
                  setLoadAttempt((attempt) => attempt + 1);
                }}
              >
                Retry
              </Button>
            </div>
          </div>
        )}
        {!loading && loaded && attachments.length === 0 && (
          <p className="text-xs text-muted-foreground">
            No files attached yet.
          </p>
        )}

        {imageAttachments.length > 0 && (
          <ul
            className={
              'grid grid-cols-[repeat(auto-fill,minmax(140px,180px))] gap-3'
            }
            aria-label="Attached images"
          >
            {imageAttachments.map((attachment) => (
              <li key={attachment.id} className="min-w-0">
                <button
                  type="button"
                  className="group/image relative block aspect-[16/10] w-full overflow-hidden rounded-lg bg-secondary ring-1 ring-border/80 hover:ring-control-border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  aria-label={'View ' + attachment.fileName}
                  onClick={(event) => {
                    viewerTrigger.current = event.currentTarget;
                    setViewer(attachment);
                  }}
                >
                  <img
                    src={previewUrl(attachment.id)}
                    alt={attachment.fileName}
                    loading="lazy"
                    decoding="async"
                    className="size-full object-cover transition-transform duration-200 group-hover/image:scale-[1.015]"
                  />
                </button>
                <div className="mt-2 flex min-w-0 items-start gap-1">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] text-secondary-foreground">
                      {attachment.fileName}
                    </p>
                    <p className="mt-0.5 flex gap-2 text-[11px] text-muted-foreground">
                      <span>{fileKind(attachment)}</span>
                      <span>{fileSize(attachment.size)}</span>
                    </p>
                  </div>
                  <a
                    className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground"
                    href={downloadUrl(attachment.id)}
                    download={attachment.fileName}
                    aria-label={'Download ' + attachment.fileName}
                    title="Download image"
                  >
                    <Download size={15} />
                  </a>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-8 shrink-0 text-muted-foreground hover:text-destructive-foreground"
                    disabled={disabled || deleting.has(attachment.id)}
                    aria-label={'Delete ' + attachment.fileName}
                    title="Delete image"
                    onClick={() => setPendingDelete(attachment)}
                  >
                    {deleting.has(attachment.id) ? (
                      <LoaderCircle className="size-4 animate-spin" />
                    ) : (
                      <Trash2 size={15} />
                    )}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {fileAttachments.length > 0 && (
          <ul
            className="divide-y divide-border/70 border-y border-border/70"
            aria-label="Attached documents"
          >
            {fileAttachments.map((attachment) => (
              <li
                key={attachment.id}
                className="flex min-w-0 items-center gap-3 py-2.5"
              >
                <FileText
                  className="size-4 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px]">{attachment.fileName}</p>
                  <p className="mt-0.5 flex gap-2 text-[11px] text-muted-foreground">
                    <span>{fileKind(attachment)}</span>
                    <span>{fileSize(attachment.size)}</span>
                  </p>
                </div>
                <a
                  className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground"
                  href={downloadUrl(attachment.id)}
                  download={attachment.fileName}
                  aria-label={'Download ' + attachment.fileName}
                  title="Download file"
                >
                  <Download size={15} />
                </a>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-8 shrink-0 text-muted-foreground hover:text-destructive-foreground"
                  disabled={disabled || deleting.has(attachment.id)}
                  aria-label={'Delete ' + attachment.fileName}
                  title="Delete file"
                  onClick={() => setPendingDelete(attachment)}
                >
                  {deleting.has(attachment.id) ? (
                    <LoaderCircle className="size-4 animate-spin" />
                  ) : (
                    <Trash2 size={15} />
                  )}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <Dialog
        open={viewer !== null}
        onOpenChange={(open) => {
          if (!open) setViewer(null);
        }}
      >
        <DialogContent
          showCloseButton={false}
          className="!fixed !inset-0 !top-0 !left-0 !z-[100] !m-0 !flex !h-dvh !w-screen !max-h-none !max-w-none !translate-x-0 !translate-y-0 !flex-col !items-center !justify-center !overflow-hidden !rounded-none !border-0 !bg-black !p-0 !shadow-none sm:!max-w-none"
          onClick={(event) => {
            if (event.target === event.currentTarget) setViewer(null);
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            viewerTrigger.current?.focus();
          }}
        >
          <DialogTitle className="sr-only">
            {viewer ? 'Viewing ' + viewer.fileName : 'Image viewer'}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Use the image controls to zoom, reset, and pan. Press plus or minus
            to zoom, arrow keys to pan, or 0 to reset. Mouse wheel, pinch, and
            drag also work. Press Escape to close.
          </DialogDescription>
          {viewer && (
            <>
              <div
                data-image-toolbar
                className="absolute inset-x-0 top-0 z-10 flex items-center gap-2 bg-black/70 px-4 pb-3 pt-[max(12px,env(safe-area-inset-top))] backdrop-blur-sm"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-white">
                    {viewer.fileName}
                  </p>
                  <p className="mt-0.5 flex gap-2 text-[11px] text-white/60">
                    <span>{fileKind(viewer)}</span>
                    <span>{fileSize(viewer.size)}</span>
                  </p>
                </div>
                <a
                  className="inline-flex h-9 items-center justify-center gap-2 rounded-md px-3 text-xs text-white/75 hover:bg-white/10 hover:text-white"
                  href={downloadUrl(viewer.id)}
                  download={viewer.fileName}
                >
                  <Download size={16} />
                  <span className="max-[520px]:sr-only">Download</span>
                </a>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-white/75 hover:bg-white/10 hover:text-white"
                  onClick={() => {
                    setViewer(null);
                    setPendingDelete(viewer);
                  }}
                >
                  <Trash2 size={16} />
                  <span className="max-[520px]:sr-only">Delete</span>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-9 text-white/75 hover:bg-white/10 hover:text-white"
                  aria-label="Close image"
                  onClick={() => setViewer(null)}
                >
                  <X size={17} />
                </Button>
              </div>
              <ZoomableAttachmentImage
                key={viewer.id}
                attachment={viewer}
                onClose={() => setViewer(null)}
              />
            </>
          )}
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title="Delete this attachment?"
        description={
          pendingDelete
            ? pendingDelete.fileName + ' will be permanently deleted.'
            : 'This file will be permanently deleted.'
        }
        cancelLabel="Keep file"
        confirmLabel="Delete attachment"
        busy={false}
        onConfirm={() => {
          if (pendingDelete) void remove(pendingDelete);
        }}
      />
    </>
  );
}
