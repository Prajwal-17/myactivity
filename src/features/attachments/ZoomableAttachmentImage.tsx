/* oxlint-disable next/no-img-element -- Private attachment previews require the authenticated image route. */
import type { Attachment } from '@/src/types';
import {
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react';
import { toast } from 'sonner';

import { previewUrl } from '@/src/features/attachments/files';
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
