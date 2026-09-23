/* eslint-disable nextjs/no-img-element -- Private compressed images are loaded from local Blob URLs, never an image optimization service. */
'use client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useEffect, useRef, useState } from 'react';
import { Paperclip, LoaderCircle, X, ZoomIn, ZoomOut } from 'lucide-react';
import {
  TransformWrapper,
  TransformComponent,
  useControls,
} from 'react-zoom-pan-pinch';
import { compressImage } from '@/lib/compress-image';
import { imageBlob, uploadImage } from '@/lib/data';
import { taskImages } from '@/lib/core/images';
import { base, type Snapshot, type TaskImage } from '@/lib/core/types';
import type { Dispatch } from './organization';
import { Modal } from './primitives';
import { iconButtonClass } from './styles';
function ZoomButtons() {
  const { zoomIn, zoomOut, resetTransform } = useControls();
  return (
    <div className="mb-3.5 flex items-center gap-3.5">
      <Button variant="ghost" aria-label="Zoom in" onClick={() => zoomIn()}>
        <ZoomIn size={18} />
      </Button>
      <Button variant="ghost" aria-label="Zoom out" onClick={() => zoomOut()}>
        <ZoomOut size={18} />
      </Button>
      <Button variant="ghost" onClick={() => resetTransform()}>
        Reset
      </Button>
    </div>
  );
}
function Thumbnail({
  image,
  onOpen,
  onDelete,
}: {
  image: TaskImage;
  onOpen: (src: string) => void;
  onDelete: () => void;
}) {
  const [url, setUrl] = useState(''),
    [error, setError] = useState(false);
  useEffect(() => {
    let active = true,
      objectUrl = '';
    void imageBlob(image.id)
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob);
        if (active) setUrl(objectUrl);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [image.id, image.objectKey]);
  return (
    <div className="group/thumbnail relative h-14 w-16 overflow-hidden rounded bg-foreground/[0.02]">
      <Button
        variant="ghost"
        className="grid size-full place-items-center p-0 text-[13px] text-muted-foreground"
        aria-label={`Open image ${image.name}`}
        onClick={() => url && onOpen(url)}
      >
        {url ? (
          <img className="size-full object-cover" src={url} alt={image.name} />
        ) : error ? (
          <span>Unavailable</span>
        ) : (
          <LoaderCircle size={18} className="animate-spin" />
        )}
      </Button>
      <Button
        variant="ghost"
        className={`${iconButtonClass} absolute top-0.5 right-0.5 grid size-[18px] place-items-center rounded-full bg-black/60 p-0 opacity-0 group-hover/thumbnail:opacity-100 group-focus-within/thumbnail:opacity-100 max-[767px]:opacity-100`}
        aria-label={`Remove image ${image.name}`}
        onClick={onDelete}
      >
        <X size={12} />
      </Button>
    </div>
  );
}
export function Images({
  taskId,
  snapshot,
  dispatch,
}: {
  taskId: string;
  snapshot: Snapshot;
  dispatch: Dispatch;
}) {
  const input = useRef<HTMLInputElement>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [viewer, setViewer] = useState<string | null>(null);
  return (
    <section className="border-b border-border py-4">
      <div className="mb-2 flex items-center justify-between text-xs font-semibold text-muted-foreground">
        <span>Attachments</span>
      </div>
      <Button
        variant="ghost"
        className="min-h-8 gap-2 p-0 text-xs text-muted-foreground"
        disabled={busy}
        onClick={() => input.current?.click()}
      >
        <Paperclip size={15} />
        {busy ? 'Preparing image…' : 'Add attachment…'}
      </Button>
      <Input
        ref={input}
        className="hidden"
        tabIndex={-1}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        aria-label="Attach images"
        onChange={async (e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = '';
          setBusy(true);
          setError('');
          try {
            for (const file of files) {
              const blob = await compressImage(file),
                id = crypto.randomUUID();
              const image = {
                ...base(id),
                taskId,
                name: file.name,
                mime: blob.type,
                size: blob.size,
                objectKey: `v2/${id}`,
              };
              await dispatch({ type: 'image.put', image });
              await uploadImage(image, blob);
            }
          } catch (e) {
            setError(
              e instanceof Error ? e.message : 'Could not attach image.',
            );
          } finally {
            setBusy(false);
          }
        }}
      />
      <div className="flex flex-wrap gap-2">
        {taskImages(snapshot, taskId).map((i) => (
          <Thumbnail
            key={i.id}
            image={i}
            onOpen={setViewer}
            onDelete={() =>
              void dispatch({ type: 'image.delete', id: i.id }, 'Image removed')
            }
          />
        ))}
      </div>
      {error && (
        <p role="alert" className="text-[13px] text-destructive">
          {error}
        </p>
      )}
      <Modal
        open={!!viewer}
        onClose={() => setViewer(null)}
        title="Image"
        className="w-[min(90vw,1000px)] max-w-[90vw] max-[767px]:w-full max-[767px]:max-w-none [&_[data-modal-body]]:grid [&_[data-modal-body]]:justify-items-center"
      >
        {viewer && (
          <TransformWrapper>
            <ZoomButtons />
            <TransformComponent>
              <img
                className="max-h-[75dvh] max-w-[80vw] object-contain max-[767px]:max-h-[70dvh] max-[767px]:max-w-[90vw]"
                src={viewer}
                alt="Task attachment"
              />
            </TransformComponent>
          </TransformWrapper>
        )}
      </Modal>
    </section>
  );
}
