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
  X,
} from '@/src/components/ui/icons';
import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from './ConfirmDialog';
import { useStore } from '@/src/store';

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

function fileKind(attachment: Attachment) {
  const extension = attachment.fileName.split('.').at(-1)?.toLowerCase();
  if (extension) return extension.toUpperCase();
  return attachment.contentType.split('/').at(-1) || 'File';
}

function downloadUrl(attachmentId: string) {
  return '/api/attachments/' + encodeURIComponent(attachmentId) + '/download';
}

function contentType(file: File) {
  if (file.type) return file.type;
  const extension = file.name.split('.').at(-1)?.toLowerCase() ?? '';
  return extensionTypes[extension] ?? 'application/octet-stream';
}

type ImageTransform = { scale: number; x: number; y: number };

const MIN_IMAGE_SCALE = 1;
const MAX_IMAGE_SCALE = 5;

function ZoomableAttachmentImage({
  attachment,
  onClose,
}: {
  attachment: Attachment;
  onClose: () => void;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const [transform, setTransform] = useState<ImageTransform>({
    scale: MIN_IMAGE_SCALE,
    x: 0,
    y: 0,
  });
  const transformRef = useRef(transform);
  const drag = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    offsetX: number;
    offsetY: number;
    moved: boolean;
    startedOnBackdrop: boolean;
  } | null>(null);
  const touchPoints = useRef(new Map<number, { x: number; y: number }>());
  const touchPan = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    offsetX: number;
    offsetY: number;
    moved: boolean;
    startedOnBackdrop: boolean;
  } | null>(null);
  const pinch = useRef<{
    pointerIds: [number, number];
    distance: number;
    scale: number;
    imageX: number;
    imageY: number;
  } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  function updateTransform(next: ImageTransform) {
    transformRef.current = next;
    setTransform(next);
  }

  function clampTransform(next: ImageTransform): ImageTransform {
    const stageNode = stage.current;
    const imageNode = image.current;
    if (!stageNode || !imageNode) return next;

    const maxX = Math.max(
      0,
      (imageNode.offsetWidth * next.scale - stageNode.clientWidth) / 2,
    );
    const maxY = Math.max(
      0,
      (imageNode.offsetHeight * next.scale - stageNode.clientHeight) / 2,
    );
    return {
      ...next,
      x: Math.min(maxX, Math.max(-maxX, next.x)),
      y: Math.min(maxY, Math.max(-maxY, next.y)),
    };
  }

  function handleWheel(event: ReactWheelEvent<HTMLDivElement>) {
    event.preventDefault();
    const stageNode = stage.current;
    if (!stageNode) return;

    const current = transformRef.current;
    const deltaUnit =
      event.deltaMode === 1
        ? 16
        : event.deltaMode === 2
          ? stageNode.clientHeight
          : 1;
    const scale = Math.min(
      MAX_IMAGE_SCALE,
      Math.max(
        MIN_IMAGE_SCALE,
        current.scale * Math.exp(-event.deltaY * deltaUnit * 0.0015),
      ),
    );
    if (scale === current.scale) return;
    if (scale === MIN_IMAGE_SCALE) {
      updateTransform({ scale, x: 0, y: 0 });
      return;
    }

    const bounds = stageNode.getBoundingClientRect();
    const pointerX = event.clientX - bounds.left - bounds.width / 2;
    const pointerY = event.clientY - bounds.top - bounds.height / 2;
    const ratio = scale / current.scale;
    updateTransform(
      clampTransform({
        scale,
        x: pointerX - (pointerX - current.x) * ratio,
        y: pointerY - (pointerY - current.y) * ratio,
      }),
    );
  }

  function stagePoint(clientX: number, clientY: number) {
    const bounds = stage.current?.getBoundingClientRect();
    if (!bounds) return null;
    return {
      x: clientX - bounds.left - bounds.width / 2,
      y: clientY - bounds.top - bounds.height / 2,
    };
  }

  function startTouchPan(
    pointerId: number,
    point: { x: number; y: number },
    startedOnBackdrop = false,
  ) {
    const current = transformRef.current;
    touchPan.current = {
      pointerId,
      startX: point.x,
      startY: point.y,
      offsetX: current.x,
      offsetY: current.y,
      moved: false,
      startedOnBackdrop,
    };
    setIsDragging(current.scale > MIN_IMAGE_SCALE);
  }

  function startPinch() {
    const points = Array.from(touchPoints.current.entries()).slice(0, 2);
    if (points.length < 2) return;
    const [[firstId, first], [secondId, second]] = points;
    const firstPoint = stagePoint(first.x, first.y);
    const secondPoint = stagePoint(second.x, second.y);
    if (!firstPoint || !secondPoint) return;

    const midpoint = {
      x: (firstPoint.x + secondPoint.x) / 2,
      y: (firstPoint.y + secondPoint.y) / 2,
    };
    const current = transformRef.current;
    pinch.current = {
      pointerIds: [firstId, secondId],
      distance: Math.max(1, Math.hypot(first.x - second.x, first.y - second.y)),
      scale: current.scale,
      imageX: (midpoint.x - current.x) / current.scale,
      imageY: (midpoint.y - current.y) / current.scale,
    };
    touchPan.current = null;
    setIsDragging(true);
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'touch') {
      event.currentTarget.setPointerCapture(event.pointerId);
      touchPoints.current.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
      });

      if (touchPoints.current.size >= 2) {
        pinch.current = null;
        startPinch();
      } else {
        const startedOnBackdrop = event.target === event.currentTarget;
        if (transformRef.current.scale > MIN_IMAGE_SCALE || startedOnBackdrop) {
          startTouchPan(
            event.pointerId,
            { x: event.clientX, y: event.clientY },
            startedOnBackdrop,
          );
        }
      }
      return;
    }

    if (event.button !== 0) return;
    if (
      event.target === event.currentTarget &&
      transformRef.current.scale === MIN_IMAGE_SCALE
    ) {
      onClose();
      return;
    }
    if (transformRef.current.scale <= MIN_IMAGE_SCALE) return;

    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      offsetX: transformRef.current.x,
      offsetY: transformRef.current.y,
      moved: false,
      startedOnBackdrop: event.target === event.currentTarget,
    };
    setIsDragging(true);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'touch') {
      if (!touchPoints.current.has(event.pointerId)) return;
      touchPoints.current.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
      });

      const activePinch = pinch.current;
      if (activePinch) {
        const first = touchPoints.current.get(activePinch.pointerIds[0]);
        const second = touchPoints.current.get(activePinch.pointerIds[1]);
        if (!first || !second) return;
        const midpoint = stagePoint(
          (first.x + second.x) / 2,
          (first.y + second.y) / 2,
        );
        if (!midpoint) return;

        const scale = Math.min(
          MAX_IMAGE_SCALE,
          Math.max(
            MIN_IMAGE_SCALE,
            activePinch.scale *
              (Math.hypot(first.x - second.x, first.y - second.y) /
                activePinch.distance),
          ),
        );
        if (scale === MIN_IMAGE_SCALE) {
          updateTransform({ scale, x: 0, y: 0 });
        } else {
          updateTransform(
            clampTransform({
              scale,
              x: midpoint.x - activePinch.imageX * scale,
              y: midpoint.y - activePinch.imageY * scale,
            }),
          );
        }
        return;
      }

      const activePan = touchPan.current;
      if (!activePan || activePan.pointerId !== event.pointerId) return;
      const x = event.clientX - activePan.startX;
      const y = event.clientY - activePan.startY;
      if (Math.abs(x) + Math.abs(y) > 3) activePan.moved = true;
      if (activePan.moved && transformRef.current.scale > MIN_IMAGE_SCALE) {
        updateTransform(
          clampTransform({
            ...transformRef.current,
            x: activePan.offsetX + x,
            y: activePan.offsetY + y,
          }),
        );
      }
      return;
    }

    const activeDrag = drag.current;
    if (!activeDrag || activeDrag.pointerId !== event.pointerId) return;

    const x = event.clientX - activeDrag.startX;
    const y = event.clientY - activeDrag.startY;
    if (Math.abs(x) + Math.abs(y) > 3) activeDrag.moved = true;
    if (activeDrag.moved) {
      updateTransform(
        clampTransform({
          ...transformRef.current,
          x: activeDrag.offsetX + x,
          y: activeDrag.offsetY + y,
        }),
      );
    }
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'touch') {
      const activePan = touchPan.current;
      touchPoints.current.delete(event.pointerId);
      pinch.current = null;

      const remaining = Array.from(touchPoints.current.entries());
      if (remaining.length >= 2) {
        startPinch();
      } else if (remaining.length === 1) {
        const [pointerId, point] = remaining[0];
        if (transformRef.current.scale > MIN_IMAGE_SCALE) {
          startTouchPan(pointerId, point);
        } else {
          touchPan.current = null;
          setIsDragging(false);
        }
      } else {
        touchPan.current = null;
        setIsDragging(false);
        if (
          activePan?.pointerId === event.pointerId &&
          activePan.startedOnBackdrop &&
          !activePan.moved
        ) {
          onClose();
        }
      }
      return;
    }

    const activeDrag = drag.current;
    if (activeDrag?.pointerId !== event.pointerId) return;
    drag.current = null;
    setIsDragging(false);
    if (activeDrag.startedOnBackdrop && !activeDrag.moved) onClose();
  }

  function handlePointerCancel(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'touch') {
      touchPoints.current.delete(event.pointerId);
      pinch.current = null;
      const remaining = Array.from(touchPoints.current.entries());
      if (remaining.length >= 2) {
        startPinch();
      } else if (remaining.length === 1) {
        const [pointerId, point] = remaining[0];
        if (transformRef.current.scale > MIN_IMAGE_SCALE) {
          startTouchPan(pointerId, point);
        } else {
          touchPan.current = null;
          setIsDragging(false);
        }
      } else {
        touchPan.current = null;
        setIsDragging(false);
      }
      return;
    }

    if (drag.current?.pointerId !== event.pointerId) return;
    drag.current = null;
    setIsDragging(false);
  }

  return (
    <div
      ref={stage}
      className={
        'absolute inset-0 flex touch-none items-center justify-center overflow-hidden ' +
        (isDragging ? 'cursor-grabbing' : 'cursor-default')
      }
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
    >
      <img
        ref={image}
        src={previewUrl(attachment.id)}
        alt={attachment.fileName}
        draggable={false}
        decoding="async"
        className={
          'max-h-full max-w-full select-none object-contain ' +
          (isDragging
            ? 'cursor-grabbing transition-none'
            : transform.scale > MIN_IMAGE_SCALE
              ? 'cursor-grab transition-transform duration-100'
              : 'cursor-zoom-in transition-transform duration-100')
        }
        style={{
          transform: `translate3d(${transform.x}px, ${transform.y}px, 0) scale(${transform.scale})`,
        }}
        onError={() => {
          toast.error('Could not load this image.');
          onClose();
        }}
      />
    </div>
  );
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
  const [loaded, setLoaded] = useState(false);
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
    let active = true;
    void request<{ attachments: Attachment[] }>(
      '/tasks/' + encodeURIComponent(taskId) + '/attachments',
    )
      .then((data) => {
        if (active) {
          setAttachments(data.attachments);
          setLoaded(true);
        }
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

  useEffect(() => {
    if (!loaded) return;
    useStore.setState((state) => ({
      attachmentCounts: {
        ...state.attachmentCounts,
        [taskId]: attachments.length,
      },
    }));
  }, [attachments.length, loaded, taskId]);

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

  return (
    <>
      <section className="space-y-3" aria-labelledby="task-attachments-title">
        <div className="flex items-center justify-between gap-3">
          <h3
            id="task-attachments-title"
            className="flex items-center gap-2 text-xs font-medium text-muted-foreground"
          >
            <Paperclip size={15} aria-hidden="true" />
            Attachments
            {attachments.length > 0 && (
              <span className="text-xs font-normal tabular-nums text-muted-foreground">
                {attachments.length}
              </span>
            )}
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
            variant="ghost"
            className="h-8 text-xs text-muted-foreground hover:text-foreground"
            disabled={disabled || uploading}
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

        {loading && (
          <p className="text-xs text-muted-foreground">Loading files…</p>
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
                  ref={viewer?.id === attachment.id ? viewerTrigger : undefined}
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
            Use the mouse wheel or pinch with two fingers to zoom. Drag with the
            mouse or one finger to move the zoomed image. Press Escape or tap
            outside the image to close.
          </DialogDescription>
          {viewer && (
            <>
              <div className="absolute inset-x-0 top-0 z-10 flex items-center gap-2 bg-black/70 px-4 pb-3 pt-[max(12px,env(safe-area-inset-top))] backdrop-blur-sm">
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
