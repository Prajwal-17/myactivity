/* oxlint-disable next/no-img-element -- Private attachment previews require the authenticated image route. */
import { Button } from '@/src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/src/components/ui/dialog';
import { request } from '@/src/lib/query';
import {
  isPreviewableImageType,
  MAX_ATTACHMENT_SIZE,
} from '@/src/lib/constants';
import type { Attachment } from '@/src/types';
import {
  Download,
  FileText,
  LoaderCircle,
  Paperclip,
  Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

const extensionTypes: Record<string, string> = {
  avif: 'image/avif',
  csv: 'text/csv',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  gif: 'image/gif',
  jpeg: 'image/jpeg',
  jpg: 'image/jpeg',
  pdf: 'application/pdf',
  png: 'image/png',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  txt: 'text/plain',
  webp: 'image/webp',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  zip: 'application/zip',
};

function previewUrl(attachmentId: string) {
  return (
    '/api/attachments/' +
    encodeURIComponent(attachmentId) +
    '/download?inline=1'
  );
}

function fileSize(size: number) {
  if (size < 1024 * 1024) return Math.max(1, Math.round(size / 1024)) + ' KB';
  return (size / (1024 * 1024)).toFixed(1) + ' MB';
}

function contentType(file: File) {
  if (file.type) return file.type;
  const extension = file.name.split('.').at(-1)?.toLowerCase() ?? '';
  return extensionTypes[extension] ?? 'application/octet-stream';
}

export function TaskAttachments({
  taskId,
  disabled = false,
}: {
  taskId: string;
  disabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const viewerTrigger = useRef<HTMLButtonElement>(null);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [viewer, setViewer] = useState<Attachment | null>(null);

  useEffect(() => {
    let active = true;
    void request<{ attachments: Attachment[] }>(
      '/tasks/' + encodeURIComponent(taskId) + '/attachments',
    )
      .then((data) => {
        if (active) setAttachments(data.attachments);
      })
      .catch((error: unknown) => {
        if (active)
          toast.error(
            error instanceof Error
              ? error.message
              : 'Could not load attachments.',
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [taskId]);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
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
    setDeleting(attachment.id);
    try {
      await request('/attachments/' + encodeURIComponent(attachment.id), {
        method: 'DELETE',
      });
      setAttachments((current) =>
        current.filter((item) => item.id !== attachment.id),
      );
      toast.success('Attachment deleted');
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Could not delete attachment.',
      );
    } finally {
      setDeleting(null);
    }
  }

  return (
    <>
      <section className="space-y-3" aria-labelledby="task-attachments-title">
        <div className="flex items-center justify-between gap-3">
          <h3
            id="task-attachments-title"
            className="flex items-center gap-2 text-sm font-medium"
          >
            <Paperclip size={15} aria-hidden="true" />
            Attachments
            <span className="text-xs font-normal text-muted-foreground">
              {attachments.length}
            </span>
          </h3>
          <input
            ref={input}
            className="sr-only"
            type="file"
            multiple
            accept=".avif,.csv,.docx,.gif,.jpeg,.jpg,.pdf,.png,.pptx,.txt,.webp,.xls,.xlsx,.zip,image/avif,image/gif,image/jpeg,image/png,image/webp,application/pdf,text/csv,text/plain"
            aria-label="Choose task attachments"
            onChange={(event) => void upload(event.currentTarget.files)}
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={disabled || uploading}
            onClick={() => input.current?.click()}
          >
            {uploading ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <Paperclip size={15} />
            )}
            Add files
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Images, PDFs, spreadsheets, and documents up to 30 MB each.
        </p>
        {loading ? (
          <p className="text-xs text-muted-foreground">Loading attachments…</p>
        ) : attachments.length ? (
          <ul className="divide-y divide-border rounded-md border border-border">
            {attachments.map((attachment) => (
              <li
                key={attachment.id}
                className="flex min-w-0 items-center gap-3 px-3 py-2"
              >
                {isPreviewableImageType(attachment.contentType) ? (
                  <button
                    type="button"
                    className="group/image size-12 shrink-0 overflow-hidden rounded-md bg-secondary ring-1 ring-border transition-transform duration-150 hover:scale-[1.03] hover:ring-[var(--control-border)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    aria-label={'View ' + attachment.fileName}
                    onClick={(event) => {
                      viewerTrigger.current = event.currentTarget;
                      setViewer(attachment);
                    }}
                  >
                    <img
                      src={previewUrl(attachment.id)}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="size-full object-cover transition-transform duration-200 group-hover/image:scale-105"
                    />
                  </button>
                ) : (
                  <FileText
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm">
                    {attachment.fileName}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {fileSize(attachment.size)}
                  </span>
                </span>
                <a
                  className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground"
                  href={
                    '/api/attachments/' +
                    encodeURIComponent(attachment.id) +
                    '/download'
                  }
                  aria-label={'Download ' + attachment.fileName}
                  title="Download file"
                >
                  <Download size={15} />
                </a>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
                  disabled={disabled || deleting === attachment.id}
                  aria-label={'Delete ' + attachment.fileName}
                  title="Delete file"
                  onClick={() => void remove(attachment)}
                >
                  {deleting === attachment.id ? (
                    <LoaderCircle className="size-4 animate-spin" />
                  ) : (
                    <Trash2 size={15} />
                  )}
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-md border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground">
            No files attached yet.
          </p>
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
            Press Escape or tap outside the image to close.
          </DialogDescription>
          {viewer && (
            <img
              key={viewer.id}
              src={previewUrl(viewer.id)}
              alt={viewer.fileName}
              draggable={false}
              decoding="async"
              className="max-h-[100dvh] max-w-[100vw] select-none object-contain"
              onError={() => {
                toast.error('Could not load this image.');
                setViewer(null);
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
