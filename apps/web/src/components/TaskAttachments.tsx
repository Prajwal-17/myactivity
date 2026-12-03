import { viewerToolbarAction } from '@/src/features/attachments/viewer-styles';
import { Button } from '@/src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/src/components/ui/dialog';
import {
  Download,
  File,
  Trash2,
  TriangleAlertIcon,
  X,
} from '@/src/components/ui/icons';
import {
  isPreviewableImageType,
  MAX_ATTACHMENT_SIZE,
} from '@myactivity/shared/domain/constants';
import { onWorkspaceReady, request } from '@/src/lib/query';
import { getLocalWorkspace, useStore } from '@/src/store';
import type { Attachment } from '@myactivity/shared/domain';
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from './ConfirmDialog';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';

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

export function TaskAttachments(props: {
  taskId: string;
  disabled?: boolean;
  inputRef?: RefObject<HTMLInputElement | null>;
  onFilesSelected?: () => void;
}) {
  return <TaskAttachmentPanel key={props.taskId} {...props} />;
}

function TaskAttachmentPanel({
  taskId,
  disabled = false,
  inputRef,
  onFilesSelected,
}: {
  taskId: string;
  disabled?: boolean;
  inputRef?: RefObject<HTMLInputElement | null>;
  onFilesSelected?: () => void;
}) {
  const localInput = useRef<HTMLInputElement>(null);
  const input = inputRef ?? localInput;
  const synced = useStore((state) => state.remoteTaskIds.includes(taskId));
  const online = useStore((state) => state.online);
  const viewerTrigger = useRef<HTMLButtonElement>(null);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const loadRequest = useMemo(
    () => ({ taskId, loadAttempt, synced, online }),
    [taskId, loadAttempt, synced, online],
  );
  const [loadResult, setLoadResult] = useState<{
    request: typeof loadRequest;
    error: string | null;
  } | null>(null);
  const loading = loadResult?.request !== loadRequest;
  const loadError = loading ? null : loadResult?.error;
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState<Set<string>>(() => new Set());
  const [viewer, setViewer] = useState<Attachment | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Attachment | null>(null);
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
          setAttachments((current) => [
            ...data.attachments,
            ...current.filter(
              (item) => !data.attachments.some((saved) => saved.id === item.id),
            ),
          ]);
          setLoaded(true);
          setLoadResult({ request: loadRequest, error: null });
        }
      })
      .catch((error: unknown) => {
        if (active)
          setLoadResult({
            request: loadRequest,
            error:
              error instanceof Error
                ? error.message
                : 'Check your connection and try again.',
          });
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [taskId, synced, online, loadRequest]);

  useEffect(() => {
    if (!loadError) return;
    return onWorkspaceReady(() => setLoadAttempt((attempt) => attempt + 1));
  }, [loadError]);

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
        className="min-w-0"
        aria-labelledby="task-attachments-title"
        aria-busy={loading}
      >
        <h3 id="task-attachments-title" className="sr-only">
          Attachments
        </h3>
        <input
          ref={input}
          className="sr-only"
          type="file"
          tabIndex={-1}
          multiple
          disabled={disabled || uploading || !online}
          accept=".avif,.csv,.docx,.gif,.jpeg,.jpg,.pdf,.png,.pptx,.txt,.webp,.xls,.xlsx,.zip,image/avif,image/gif,image/jpeg,image/png,image/webp,application/pdf,text/csv,text/plain"
          aria-label="Choose task attachments"
          onChange={(event) => {
            if (event.currentTarget.files?.length) onFilesSelected?.();
            void upload(event.currentTarget.files);
          }}
        />
        <div className="min-w-0 space-y-2">
          {uploading && (
            <output className="block py-2 text-xs text-muted-foreground">
              Adding files…
            </output>
          )}
          {loading && online && attachments.length === 0 && (
            <output aria-label="Loading attachments" className="block">
              <span
                aria-hidden="true"
                className="flex min-h-11 w-52 max-w-full items-center gap-2 rounded-lg border border-border/85 px-1.5 py-1 motion-safe:animate-pulse max-sm:w-full"
              >
                <span className="size-8 shrink-0 rounded-md bg-muted" />
                <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <span className="h-2 w-20 max-w-full rounded-full bg-muted" />
                  <span className="h-1.5 w-11 rounded-full bg-muted/70" />
                </span>
                <span className="mx-2 size-3 rounded bg-muted/70" />
              </span>
            </output>
          )}
          {!online && (
            <p className="text-xs text-muted-foreground">
              Reconnect to add or download files.
            </p>
          )}

          {loadError && (
            <div role="alert" className="flex min-w-0 items-start gap-2 py-1">
              <TriangleAlertIcon
                className="mt-2 size-4 shrink-0 text-destructive-foreground"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-3">
                  <p className="text-xs font-medium">
                    Couldn’t load attachments.
                  </p>
                  <Button
                    type="button"
                    variant="plain"
                    size="sm"
                    className="h-8 px-0 text-xs underline underline-offset-4 hover:text-muted-foreground"
                    disabled={disabled || uploading}
                    onClick={() => {
                      setLoaded(false);
                      setLoadAttempt((attempt) => attempt + 1);
                    }}
                  >
                    Retry
                  </Button>
                </div>
                <p className="break-words text-xs text-muted-foreground">
                  {loadError}
                </p>
              </div>
            </div>
          )}
          {!loading && loaded && attachments.length === 0 && (
            <p className="block py-2 text-xs text-muted-foreground">
              No files attached yet.
            </p>
          )}

          {attachments.length > 0 && (
            <ul
              className="flex min-w-0 flex-wrap gap-2"
              aria-label="Attached files"
            >
              {attachments.map((attachment) => {
                const image = isPreviewableImageType(attachment.contentType);
                const name = attachment.fileName || 'Attachment';
                const linkClass =
                  'flex min-w-0 flex-1 items-center gap-2 rounded-md text-start text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring';
                const label = (
                  <>
                    <span className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-md bg-muted text-muted-foreground">
                      {image ? (
                        <img
                          src={previewUrl(attachment.id)}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          className="size-full object-cover"
                        />
                      ) : (
                        <File aria-hidden="true" className="size-4" />
                      )}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-medium">
                        {name}
                      </span>
                      <span className="mt-0.5 block text-xs tabular-nums text-muted-foreground">
                        {fileSize(attachment.size)}
                      </span>
                    </span>
                  </>
                );
                return (
                  <li
                    key={attachment.id}
                    className="flex min-h-11 w-52 min-w-0 max-w-full items-center gap-1 rounded-lg border border-border/85 px-1.5 py-1 text-foreground transition-colors duration-feedback hover:border-control-border/60 hover:bg-task-hover focus-within:border-control-border/60 max-sm:w-full"
                  >
                    {image ? (
                      <>
                        <button
                          type="button"
                          className={linkClass}
                          aria-label={`View ${name}`}
                          title={name}
                          onClick={(event) => {
                            viewerTrigger.current = event.currentTarget;
                            setViewer(attachment);
                          }}
                        >
                          {label}
                        </button>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <a
                              className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors duration-feedback hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring max-mobile:size-8"
                              href={downloadUrl(attachment.id)}
                              download={name}
                              aria-label={`Download ${name}`}
                            >
                              <Download
                                aria-hidden="true"
                                className="size-3.5"
                              />
                            </a>
                          </TooltipTrigger>
                          <TooltipContent>Download image</TooltipContent>
                        </Tooltip>
                      </>
                    ) : (
                      <a
                        className={linkClass}
                        href={downloadUrl(attachment.id)}
                        download={name}
                        aria-label={`Download ${name}`}
                        title={name}
                      >
                        {label}
                      </a>
                    )}
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          type="button"
                          variant="plain"
                          size="icon-xs"
                          className="size-7 text-muted-foreground hover:bg-accent hover:text-destructive-foreground max-mobile:size-8"
                          disabled={disabled || deleting.has(attachment.id)}
                          aria-label={`Delete ${name}`}
                          onClick={() => setPendingDelete(attachment)}
                        >
                          <X aria-hidden="true" className="size-3.5" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Delete attachment</TooltipContent>
                    </Tooltip>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
      <Dialog
        open={viewer !== null}
        onOpenChange={(open) => {
          if (!open) setViewer(null);
        }}
      >
        <DialogContent
          showCloseButton={false}
          className="!fixed !inset-0 !top-0 !left-0 !z-[100] !m-0 !flex !h-dvh !w-screen !max-h-none !max-w-none !translate-x-0 !translate-y-0 !flex-col !items-center !justify-center !overflow-hidden !rounded-none !border-0 !bg-(--image-viewer-background) !p-0 !shadow-none sm:!max-w-none"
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
                className="absolute inset-x-0 top-0 z-10 flex items-center gap-2 bg-(--image-viewer-toolbar) px-4 pb-3 pt-[max(12px,env(safe-area-inset-top))] backdrop-blur-sm"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-(--image-viewer-ink)">
                    {viewer.fileName}
                  </p>
                  <p className="mt-0.5 flex gap-2 text-[11px] text-(--image-viewer-secondary)">
                    <span>{fileKind(viewer)}</span>
                    <span>{fileSize(viewer.size)}</span>
                  </p>
                </div>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <a
                      className={`inline-flex h-9 items-center justify-center gap-2 rounded-md px-3 text-xs ${viewerToolbarAction}`}
                      href={downloadUrl(viewer.id)}
                      download={viewer.fileName}
                    >
                      <Download size={16} />
                      <span className="max-[520px]:sr-only">Download</span>
                    </a>
                  </TooltipTrigger>
                  <TooltipContent className="z-[110]">
                    Download image
                  </TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className={viewerToolbarAction}
                      onClick={() => {
                        setViewer(null);
                        setPendingDelete(viewer);
                      }}
                    >
                      <Trash2 size={16} />
                      <span className="max-[520px]:sr-only">Delete</span>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent className="z-[110]">
                    Delete attachment
                  </TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className={`size-9 ${viewerToolbarAction}`}
                      aria-label="Close image"
                      onClick={() => setViewer(null)}
                    >
                      <X size={17} />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent className="z-[110]">
                    Close image
                  </TooltipContent>
                </Tooltip>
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
