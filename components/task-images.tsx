'use client';
/* oxlint-disable next/no-img-element -- Private image endpoints require the owner session cookie. */
import { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, LoaderCircle, X } from 'lucide-react';
import {
  TransformWrapper,
  TransformComponent,
  type ReactZoomPanPinchRef,
} from 'react-zoom-pan-pinch';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from './ui/dialog';
import { Kbd } from './ui/kbd';
import { compressImage } from '@/lib/compress-image';
import { offlineFetch as fetch, imageBlob, watchOffline } from '@/lib/offline';
import { toast } from 'sonner';
type TaskImage = { id: string; name: string; mime: string; size: number };
export function TaskImages({ taskId }: { taskId: string }) {
  const [sources, setSources] = useState<Record<string, string>>({});
  const [images, setImages] = useState<TaskImage[]>([]);
  const [viewerVersion, setViewerVersion] = useState(0);
  const [active, setActive] = useState<TaskImage | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const file = useRef<HTMLInputElement>(null),
    camera = useRef<HTMLInputElement>(null);
  const uploading = useRef(false),
    alive = useRef(true);
  const zoom = useRef<ReactZoomPanPinchRef>(null);
  useEffect(() => {
    if (!active) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        zoom.current?.zoomIn();
      }
      if (e.key === '-') {
        e.preventDefault();
        zoom.current?.zoomOut();
      }
      if (e.key === '0') {
        e.preventDefault();
        setViewerVersion((version) => version + 1);
      }
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [active]);
  const endpoint = `/api/tasks/${taskId}/images`;
  const url = (image: TaskImage) => sources[image.id];
  useEffect(() => {
    let alive = true;
    const urls = new Set<string>();
    const loaded = new Map<string, string>();
    const load = async () => {
      const entries = await Promise.all(
        images.map(async (image) => {
          if (loaded.has(image.id))
            return [image.id, loaded.get(image.id)!] as const;
          const blob = await imageBlob(image.id);
          if (loaded.has(image.id))
            return [image.id, loaded.get(image.id)!] as const;
          const url = blob ? URL.createObjectURL(blob) : '';
          if (url) {
            urls.add(url);
            loaded.set(image.id, url);
          }
          return [image.id, url] as const;
        }),
      );
      if (alive)
        setSources((current) =>
          entries.every(([id, url]) => current[id] === url) &&
          Object.keys(current).length === entries.length
            ? current
            : Object.fromEntries(entries),
        );
      else for (const url of urls) URL.revokeObjectURL(url);
    };
    void load();
    const unwatch = watchOffline(() => void load());
    return () => {
      alive = false;
      unwatch();
      for (const url of urls) URL.revokeObjectURL(url);
    };
  }, [images]);
  useEffect(() => {
    alive.current = true;
    const controller = new AbortController();
    const load = () =>
      fetch(endpoint, { signal: controller.signal })
        .then(async (r) => {
          if (!r.ok) throw new Error('Could not load images.');
          return r.json() as Promise<{ images: TaskImage[] }>;
        })
        .then((data) => {
          if (!controller.signal.aborted)
            setImages((current) =>
              JSON.stringify(current) === JSON.stringify(data.images)
                ? current
                : data.images,
            );
        })
        .catch((e) => {
          if (!controller.signal.aborted) setError(e.message);
        });
    void load();
    const unwatch = watchOffline(() => void load());
    return () => {
      alive.current = false;
      controller.abort();
      unwatch();
    };
  }, [endpoint]);
  async function upload(files: FileList | null) {
    if (!files?.length || uploading.current) return;
    const selected = Array.from(files);
    uploading.current = true;
    setBusy(true);
    setError('');
    try {
      if (images.length + selected.length > 12)
        throw new Error('Keep up to 12 images per task.');
      for (const f of selected) {
        const blob = await compressImage(f);
        const response = await fetch(
          `${endpoint}?name=${encodeURIComponent(f.name)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': blob.type },
            body: blob,
          },
        );
        const data = (await response.json()) as {
          image: TaskImage;
          error?: string;
        };
        if (!response.ok)
          throw new Error(data.error || 'Could not upload image.');
        if (alive.current)
          setImages((items) =>
            items.some((i) => i.id === data.image.id)
              ? items
              : [...items, data.image],
          );
      }
    } catch (e) {
      const message =
        e instanceof Error ? e.message : 'Could not upload image.';
      if (alive.current) setError(message);
      else toast.error(message);
    } finally {
      uploading.current = false;
      if (alive.current) setBusy(false);
      if (file.current) file.current.value = '';
      if (camera.current) camera.current.value = '';
    }
  }
  return (
    <div className="mt-1">
      {images.length > 0 && (
        <div
          className="flex gap-2 overflow-x-auto py-2"
          aria-label="Task images"
        >
          {images.map((image) => (
            <div key={image.id} className="group relative shrink-0">
              <button
                className="block rounded-lg overflow-hidden focus-visible:ring-2 focus-visible:ring-primary"
                disabled={!url(image)}
                onClick={() => setActive(image)}
                aria-label={`View ${image.name}`}
              >
                {url(image) ? (
                  <img
                    src={url(image)}
                    alt={image.name}
                    className="h-20 w-24 object-cover transition-opacity hover:opacity-80 sm:h-22 sm:w-28"
                    loading="lazy"
                  />
                ) : (
                  <span className="grid h-20 w-24 place-items-center bg-white/5 px-2 text-xs text-muted-foreground sm:h-22 sm:w-28">
                    Connect to download
                  </span>
                )}
              </button>
              <button
                aria-label={`Remove ${image.name}`}
                className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-black/75 text-white opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100"
                onClick={async () => {
                  try {
                    const r = await fetch(`${endpoint}/${image.id}`, {
                      method: 'DELETE',
                    });
                    if (!r.ok) throw new Error();
                    setImages((items) =>
                      items.filter((i) => i.id !== image.id),
                    );
                  } catch {
                    setError('Could not remove image. Try again.');
                  }
                }}
              >
                <X size={12} />
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="flex items-center gap-3 text-xs text-[#a7a7b2]">
        <button
          disabled={busy}
          className="inline-flex min-h-8 items-center gap-1.5 hover:text-white disabled:opacity-50"
          onClick={() => file.current?.click()}
        >
          {busy ? (
            <LoaderCircle size={15} className="animate-spin" />
          ) : (
            <ImagePlus size={15} />
          )}
          Image
        </button>
        <button
          disabled={busy}
          className="inline-flex min-h-8 items-center gap-1.5 hover:text-white disabled:opacity-50 sm:hidden"
          onClick={() => camera.current?.click()}
        >
          <Camera size={15} />
          Camera
        </button>
      </div>
      <input
        ref={file}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="hidden"
        aria-label="Upload images"
        onChange={(e) => void upload(e.target.files)}
      />
      <input
        ref={camera}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        aria-label="Take a photo"
        onChange={(e) => void upload(e.target.files)}
      />
      {error && (
        <p role="alert" className="mt-1 text-xs text-[#f0a3a3]">
          {error}
        </p>
      )}
      <Dialog
        open={!!active}
        onOpenChange={(open) => {
          if (!open) setActive(null);
        }}
      >
        <DialogContent
          showCloseButton={false}
          className="!fixed !inset-0 !top-0 !left-0 !m-0 !h-dvh !w-screen !max-w-none !translate-x-0 !translate-y-0 !rounded-none !border-0 !bg-black/95 !p-0 !ring-0 !gap-0 !transform-none !z-[70]"
        >
          <DialogTitle className="sr-only">
            {active?.name || 'Image viewer'}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Scroll or pinch to zoom. Drag to pan. Press Escape or tap the
            backdrop to close.
          </DialogDescription>
          {active && (
            <TransformWrapper
              ref={zoom}
              key={`${active.id}-${viewerVersion}`}
              minScale={1}
              maxScale={6}
              centerOnInit
              doubleClick={{ mode: 'toggle' }}
            >
              <div className="grid h-dvh w-screen place-items-center">
                <TransformComponent
                  wrapperStyle={{ width: '100vw', height: '100dvh' }}
                  contentStyle={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <div className="relative flex h-full w-full items-center justify-center">
                    <button
                      className="absolute inset-0 cursor-default"
                      aria-label="Close image viewer"
                      onClick={() => setActive(null)}
                    />
                    <img
                      src={url(active) || undefined}
                      alt={active.name}
                      draggable={false}
                      className="relative max-h-[82dvh] max-w-[94vw] select-none object-contain"
                    />
                  </div>
                </TransformComponent>
                <div className="pointer-events-none absolute bottom-[max(24px,env(safe-area-inset-bottom))] left-0 right-0 flex justify-center gap-4 text-xs text-zinc-400">
                  <span className="hidden sm:inline-flex items-center gap-1">
                    <Kbd>Esc</Kbd> close
                  </span>
                  <span className="hidden sm:inline-flex items-center gap-1">
                    <Kbd>+</Kbd>
                    <Kbd>−</Kbd> zoom <Kbd>0</Kbd> reset
                  </span>
                  <span className="sm:hidden">
                    Pinch to zoom · Tap outside to close
                  </span>
                </div>
              </div>
            </TransformWrapper>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
