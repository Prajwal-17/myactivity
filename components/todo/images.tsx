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
import { imageBlob, enqueueImage } from '@/lib/offline';
import { taskImages } from '@/lib/core/images';
import { base, type Snapshot, type TaskImage } from '@/lib/core/types';
import type { Dispatch } from './organization';
import { Modal } from './primitives';
function ZoomButtons() {
  const { zoomIn, zoomOut, resetTransform } = useControls();
  return (
    <div className="image-controls">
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
    void imageBlob(image.id, image.objectKey)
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
    <div className="thumbnail">
      <Button
        variant="ghost"
        aria-label={`Open image ${image.name}`}
        onClick={() => url && onOpen(url)}
      >
        {url ? (
          <img src={url} alt={image.name} />
        ) : error ? (
          <span>Available after sync</span>
        ) : (
          <LoaderCircle size={18} className="spin" />
        )}
      </Button>
      <Button
        variant="ghost"
        className="remove-image"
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
    <section className="task-images">
      <div className="attachment-heading">
        <Button
          variant="ghost"
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          <Paperclip size={15} />
          {busy ? 'Preparing image…' : 'Attach image'}
        </Button>
      </div>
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
              await enqueueImage(
                {
                  ...base(id),
                  taskId,
                  name: file.name,
                  mime: blob.type,
                  size: blob.size,
                  objectKey: `v2/${id}`,
                },
                blob,
              );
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
      <div className="thumbnails">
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
        <p role="alert" className="error-text">
          {error}
        </p>
      )}
      <Modal
        open={!!viewer}
        onClose={() => setViewer(null)}
        title="Image"
        className="image-viewer"
      >
        {viewer && (
          <TransformWrapper>
            <ZoomButtons />
            <TransformComponent>
              <img src={viewer} alt="Task attachment" />
            </TransformComponent>
          </TransformWrapper>
        )}
      </Modal>
    </section>
  );
}
