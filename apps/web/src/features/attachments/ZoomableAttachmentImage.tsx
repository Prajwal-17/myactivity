/* oxlint-disable next/no-img-element -- Private attachment previews require the authenticated image route. */
import type { Attachment } from '@myactivity/shared/domain';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react';
import { toast } from 'sonner';

import { previewUrl } from '@/src/features/attachments/files';
import { Button } from '@/src/components/ui/button';
import {
  ArrowCounterClockwise,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUpIcon,
  ZoomIn,
  ZoomOut,
} from '@/src/components/ui/icons';
type ImageTransform = { scale: number; x: number; y: number };

const MIN_IMAGE_SCALE = 1;
const MAX_IMAGE_SCALE = 5;

export function ZoomableAttachmentImage({
  attachment,
  onClose,
}: {
  attachment: Attachment;
  onClose: () => void;
}) {
  const instructionsId = useId();
  const stage = useRef<HTMLDivElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const controls = useRef<HTMLDivElement>(null);
  const [insets, setInsets] = useState({ top: 64, bottom: 80 });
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

  function reset() {
    updateTransform({ scale: MIN_IMAGE_SCALE, x: 0, y: 0 });
  }

  function zoom(direction: number) {
    const current = transformRef.current;
    const scale = Math.min(
      MAX_IMAGE_SCALE,
      Math.max(MIN_IMAGE_SCALE, current.scale + direction * 0.5),
    );
    if (scale === MIN_IMAGE_SCALE) return reset();
    updateTransform(
      clampTransform({
        scale,
        x: (current.x * scale) / current.scale,
        y: (current.y * scale) / current.scale,
      }),
    );
  }

  function pan(x: number, y: number) {
    const current = transformRef.current;
    updateTransform(
      clampTransform({ ...current, x: current.x + x, y: current.y + y }),
    );
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const distance = event.shiftKey ? 160 : 80;
    switch (event.key) {
      case '+':
      case '=':
        zoom(1);
        break;
      case '-':
      case '_':
        zoom(-1);
        break;
      case '0':
      case 'Home':
        reset();
        break;
      case 'ArrowLeft':
        pan(-distance, 0);
        break;
      case 'ArrowRight':
        pan(distance, 0);
        break;
      case 'ArrowUp':
        pan(0, -distance);
        break;
      case 'ArrowDown':
        pan(0, distance);
        break;
      default:
        return;
    }
    event.preventDefault();
    event.stopPropagation();
  }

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

  // Keep the image clear of the controls and within bounds after resizing.
  useEffect(() => {
    const dialog = stage.current?.closest('[role="dialog"]');
    const toolbar = dialog?.querySelector<HTMLElement>('[data-image-toolbar]');
    const observer = new ResizeObserver(() => {
      const top = toolbar?.offsetHeight ?? 64;
      const bottom = controls.current?.offsetHeight ?? 80;
      setInsets((current) =>
        current.top === top && current.bottom === bottom
          ? current
          : { top, bottom },
      );
      const next = clampTransform(transformRef.current);
      if (
        next.x !== transformRef.current.x ||
        next.y !== transformRef.current.y
      )
        updateTransform(next);
    });
    if (stage.current) observer.observe(stage.current);
    if (image.current) observer.observe(image.current);
    if (toolbar) observer.observe(toolbar);
    if (controls.current) observer.observe(controls.current);
    dialog?.addEventListener('keydown', handleKeyDown as EventListener);
    return () => {
      observer.disconnect();
      dialog?.removeEventListener('keydown', handleKeyDown as EventListener);
    };
  }, []);

  return (
    <div className="absolute inset-0">
      <div
        ref={stage}
        style={{ top: insets.top, bottom: insets.bottom }}
        className={
          'absolute inset-x-0 flex touch-none items-center justify-center overflow-hidden ' +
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
          aria-describedby={instructionsId}
          draggable={false}
          decoding="async"
          className={
            'max-h-full max-w-full select-none object-contain ' +
            (isDragging
              ? 'cursor-grabbing transition-none'
              : transform.scale > MIN_IMAGE_SCALE
                ? 'cursor-grab transition-transform duration-100 motion-reduce:transition-none'
                : 'cursor-default transition-transform duration-100 motion-reduce:transition-none')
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
      <div
        ref={controls}
        className="absolute inset-x-0 bottom-0 z-10 flex flex-col items-center gap-1 bg-black/80 px-3 pt-2 pb-[max(12px,env(safe-area-inset-bottom))] text-white"
      >
        <p id={instructionsId} className="sr-only">
          Plus or minus zooms. Arrow keys pan the image; hold Shift for a larger
          step. Press 0 or Home to reset.
        </p>
        <fieldset
          aria-label="Image controls"
          className="m-0 flex flex-wrap items-center justify-center gap-1 border-0 p-0"
        >
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-10 text-white hover:bg-white/15 hover:text-white"
            aria-label="Zoom out"
            title="Zoom out (−)"
            disabled={transform.scale <= MIN_IMAGE_SCALE}
            onClick={() => zoom(-1)}
          >
            <ZoomOut className="size-4" aria-hidden="true" />
          </Button>
          <output
            aria-live="polite"
            aria-atomic="true"
            aria-label="Zoom level"
            className="min-w-12 text-center text-xs tabular-nums"
          >
            {Math.round(transform.scale * 100)}%
          </output>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-10 text-white hover:bg-white/15 hover:text-white"
            aria-label="Zoom in"
            title="Zoom in (+)"
            disabled={transform.scale >= MAX_IMAGE_SCALE}
            onClick={() => zoom(1)}
          >
            <ZoomIn className="size-4" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-10 text-white hover:bg-white/15 hover:text-white"
            aria-label="Reset image"
            title="Reset image (0)"
            onClick={reset}
          >
            <ArrowCounterClockwise className="size-4" aria-hidden="true" />
          </Button>
          <fieldset
            aria-label="Pan image"
            className="m-0 flex items-center gap-1 border-0 p-0"
          >
            {[
              { label: 'Pan left', icon: ChevronLeft, x: -80, y: 0 },
              { label: 'Pan right', icon: ChevronRight, x: 80, y: 0 },
              { label: 'Pan up', icon: ChevronUpIcon, x: 0, y: -80 },
              { label: 'Pan down', icon: ChevronDown, x: 0, y: 80 },
            ].map(({ label, icon: Icon, x, y }) => (
              <Button
                key={label}
                type="button"
                variant="ghost"
                size="icon"
                className="size-10 text-white hover:bg-white/15 hover:text-white"
                aria-label={label}
                title={label}
                disabled={transform.scale <= MIN_IMAGE_SCALE}
                onClick={() => pan(x, y)}
              >
                <Icon className="size-4" aria-hidden="true" />
              </Button>
            ))}
          </fieldset>
        </fieldset>
        <p
          aria-hidden="true"
          className="text-[11px] text-white/70 max-[760px]:hidden"
        >
          + / − zoom · Arrow keys pan · 0 reset
        </p>
      </div>
    </div>
  );
}
